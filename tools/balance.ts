/**
 * 平衡实验：让不同玩法倾向的机器人在多个种子上各跑 60 天，输出存活、心情、得分分布。
 * 用法：npm run balance -- [每组局数=20] [难度=normal] [profile,profile...]
 */
import { fork } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Game } from '../src/core/game.ts'
import { PROFILES, runBot } from '../src/core/bot.ts'
import { evaluate } from '../src/core/ending.ts'
import { PEOPLE_IDS, DEFAULT_TEAM } from '../src/core/data/people.ts'
import type { Difficulty } from '../src/core/types.ts'

const N = Number(process.argv[2] ?? 20), diff = (process.argv[3] ?? 'normal') as Difficulty
const keys = process.argv[4]?.split(',') ?? Object.keys(PROFILES)
const pct = (a: number[], q: number) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))]
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
interface Row { score: number; alive: number; mor: number; tech: number; reg: number; bea: number; win: boolean; all: boolean; day: number; causes: string[] }

function play(k: string, i: number): Row {
  const team = i % 3 === 0 ? DEFAULT_TEAM : [...PEOPLE_IDS].sort((a, b) => ((a.charCodeAt(0) * (i + 3) * 31) % 17) - ((b.charCodeAt(0) * (i + 3) * 31) % 17)).slice(0, 5)
  const g = Game.create({ seedText: `bal-${i}`, difficulty: diff, team })
  runBot(g, PROFILES[k])
  const e = evaluate(g), live = g.alive()
  return { score: e.score, alive: live.length, mor: live.length ? mean(live.map(p => p.mor)) : 0, tech: g.s.tech.length, reg: Object.keys(g.s.explored).length - 1, bea: g.beaconLevel(), win: e.win, all: g.s.people.every(p => p.alive), day: g.day, causes: g.s.people.filter(p => !p.alive).map(p => p.cause) }
}

if (process.send) {
  // 子进程：逐个领任务
  process.on('message', (m: { k: string; i: number }) => process.send!({ k: m.k, row: play(m.k, m.i) }))
} else {
  const jobs = keys.flatMap(k => Array.from({ length: N }, (_, i) => ({ k, i })))
  const rows: Record<string, Row[]> = Object.fromEntries(keys.map(k => [k, []]))
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () => new Promise<void>(done => {
    const w = fork(fileURLToPath(import.meta.url), process.argv.slice(2))
    const next = () => { const j = jobs.shift(); if (j) w.send(j); else { w.kill(); done() } }
    w.on('message', (m: { k: string; row: Row }) => { rows[m.k].push(m.row); next() })
    next()
  })))
  console.log(`难度 ${diff}，每组 ${N} 局`)
  console.log('| 玩法 | 等到船 | 全员生还 | 平均生还 | 得分 P25/中位/P75 | 终局心情 | 手艺 | 探明 | 信标 | 团灭日中位 | 主要死因 |')
  console.log('|---|---|---|---|---|---|---|---|---|---|---|')
  for (const k of keys) {
    const r = rows[k], sc = r.map(x => x.score), wins = r.filter(x => x.win), lose = r.filter(x => !x.win).map(x => x.day)
    const cause: Record<string, number> = {}
    for (const c of r.flatMap(x => x.causes)) cause[c] = (cause[c] ?? 0) + 1
    const top = Object.entries(cause).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, n]) => `${c}${n}`).join(' ')
    console.log(`| ${PROFILES[k].name} | ${Math.round(wins.length / N * 100)}% | ${Math.round(wins.filter(x => x.all).length / N * 100)}% | ${mean(r.map(x => x.alive)).toFixed(1)} | ${pct(sc, 0.25)}/${pct(sc, 0.5)}/${pct(sc, 0.75)} | ${wins.length ? Math.round(mean(wins.map(x => x.mor))) : '-'} | ${mean(r.map(x => x.tech)).toFixed(1)} | ${mean(r.map(x => x.reg)).toFixed(1)} | ${mean(r.map(x => x.bea)).toFixed(1)} | ${lose.length ? pct(lose, 0.5) : '-'} | ${top || '-'} |`)
  }
}
