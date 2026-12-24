/**
 * 平衡实验：让不同玩法倾向的机器人在同一批种子上各跑 60 天。
 * 用法：npm run balance -- [每组局数=20] [难度=normal] [打法,打法...|all] [无尽模式跑到第几天]
 */
import { PROFILES } from '../src/core/bot.ts'
import type { Difficulty } from '../src/core/types.ts'
import { mean, pct, run } from './lab.ts'

const N = Number(process.argv[2] ?? 20), diff = (process.argv[3] ?? 'normal') as Difficulty
const keys = process.argv[4] && process.argv[4] !== 'all' ? process.argv[4].split(',') : Object.keys(PROFILES), days = Number(process.argv[5] ?? 0)
const rows = await run(keys.flatMap(k => Array.from({ length: N }, (_, i) => ({ group: k, profile: k, i, diff, ...(days ? { mode: 'endless' as const, days } : {}) }))))
console.log(`难度 ${diff}，每组 ${N} 局${days ? `，无尽模式跑到第 ${days} 天` : ''}`)
console.log('| 玩法 | 等到船 | 全员生还 | 平均生还 | 得分 P25/中位/P75 | 终局心情 | 手艺 | 探明 | 信标 | 团灭日中位 | 时代 | 升级 | 路/据点/出海 | 灾害/垮塌 | 主要死因 |')
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
for (const k of keys) {
  const r = rows[k], sc = r.map(x => x.score), wins = r.filter(x => x.win || (days && x.alive)), lose = r.filter(x => !wins.includes(x)).map(x => x.day), cause: Record<string, number> = {}
  for (const c of r.flatMap(x => x.causes)) cause[c] = (cause[c] ?? 0) + 1
  const top = Object.entries(cause).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, n]) => `${c}${n}`).join(' ')
  console.log(`| ${PROFILES[k].name} | ${Math.round(wins.length / N * 100)}% | ${Math.round(wins.filter(x => x.all).length / N * 100)}% | ${mean(r.map(x => x.alive)).toFixed(1)} | ${pct(sc, 0.25)}/${pct(sc, 0.5)}/${pct(sc, 0.75)} | ${wins.length ? Math.round(mean(wins.map(x => x.mor))) : '-'} | ${mean(r.map(x => x.tech)).toFixed(1)} | ${mean(r.map(x => x.reg)).toFixed(1)} | ${mean(r.map(x => x.bea)).toFixed(1)} | ${lose.length ? pct(lose, 0.5) : '-'} | ${mean(r.map(x => x.era)).toFixed(1)}（${[0, 1, 2].map(e => { const d = r.map(x => x.eraDay[e]).filter(Boolean); return d.length ? `${d.length}局@${Math.round(mean(d))}` : '-' }).join(' ')}） | ${mean(r.map(x => x.up)).toFixed(1)} | ${mean(r.map(x => x.roads)).toFixed(1)}/${mean(r.map(x => x.posts)).toFixed(1)}/${mean(r.map(x => x.sail)).toFixed(1)} | ${mean(r.map(x => x.strikes)).toFixed(1)}/${mean(r.map(x => x.ruined)).toFixed(1)} | ${top || '-'} |`)
}
