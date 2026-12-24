/** 实验台：把一批（打法 × 种子 × 改动）分给多个子进程跑完整的 60 天，收集结果。 */
import { fork } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { PROFILES, runBot } from '../src/core/bot.ts'
import type { Profile } from '../src/core/bot.ts'
import { T } from '../src/core/config.ts'
import { DIFFS } from '../src/core/data/defs.ts'
import { DEFAULT_TEAM, PEOPLE_IDS } from '../src/core/data/people.ts'
import { evaluate } from '../src/core/ending.ts'
import { Game } from '../src/core/game.ts'
import type { Difficulty, Mode } from '../src/core/types.ts'

export interface Job { group: string; profile: string; i: number; diff: Difficulty; set?: [string, number][]; mode?: Mode; days?: number }
export interface Row { score: number; alive: number; mor: number; tech: number; reg: number; bea: number; win: boolean; all: boolean; day: number; causes: string[]; era: number; pop: number; up: number; roads: number; posts: number; sail: number; strikes: number; ruined: number; eraDay: number[] }

export const pct = (a: number[], q: number) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))]
export const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)

/** 第 i 局用固定的种子和队伍，所以不同打法、不同参数之间是配对比较 */
function play({ profile, i, diff, set, mode, days }: Job): Row {
  let pf: Profile = PROFILES[profile]
  const undo: (() => void)[] = []
  for (const [name, v] of set ?? []) {
    if (name.startsWith('policy.')) pf = { ...pf, lock: { ...pf.lock, [name.slice(7)]: v } }
    else if (name.startsWith('bot.')) pf = { ...pf, [name.slice(4)]: v }
    else if (name.startsWith('diff.')) { const t = DIFFS[diff] as unknown as Record<string, number>, k = name.slice(5), old = t[k]; t[k] = v; undo.push(() => { t[k] = old }) }
    else { const t = T as unknown as Record<string, number>, old = t[name]; t[name] = v; undo.push(() => { t[name] = old }) }
  }
  const team = i % 3 === 0 ? DEFAULT_TEAM : [...PEOPLE_IDS].sort((a, b) => ((a.charCodeAt(0) * (i + 3) * 31) % 17) - ((b.charCodeAt(0) * (i + 3) * 31) % 17)).slice(0, 5)
  const g = Game.create({ seedText: `bal-${i}`, difficulty: diff, team, mode })
  runBot(g, pf, days ?? 99); for (const f of undo) f()
  const e = evaluate(g), live = g.alive()
  return { score: e.score, alive: live.length, mor: mean(live.map(p => p.mor)), tech: g.s.tech.length, reg: Object.keys(g.s.explored).length - 1, bea: g.beaconLevel(), win: e.win, all: g.s.people.every(p => p.alive), day: g.day, causes: g.s.people.filter(p => !p.alive).map(p => p.cause),
    era: g.era, pop: live.length, up: g.s.buildings.filter(b => b.type !== 'fire' && b.type !== 'beacon' && g.lv(b) >= 2).length, roads: g.s.counters.roads ?? 0, posts: Object.keys(g.s.outposts).length, sail: g.s.counters.voyages ?? 0, strikes: g.s.counters.strikes ?? 0, ruined: g.s.counters.ruined ?? 0, eraDay: [1, 2, 3].map(e => g.s.flags['era_' + e] ?? 0) }
}

if (process.send) process.on('message', (j: Job) => process.send!({ group: j.group, row: play(j) }))

export async function run(jobs: Job[]): Promise<Record<string, Row[]>> {
  const rows: Record<string, Row[]> = {}, queue = [...jobs]
  for (const j of jobs) rows[j.group] ??= []
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () => new Promise<void>((done, fail) => {
    const w = fork(fileURLToPath(import.meta.url))
    const next = () => { const j = queue.shift(); if (j) w.send(j); else { w.kill(); done() } }
    w.on('message', (m: { group: string; row: Row }) => { rows[m.group].push(m.row); next() })
    w.on('exit', code => { if (code) fail(new Error(`子进程退出 ${code}`)) })
    next()
  })))
  return rows
}
