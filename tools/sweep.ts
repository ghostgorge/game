/**
 * 控制变量实验：只拨动一个数，其余全部不变（种子、队伍、打法都配对），看结果怎么变。
 * 用法：npm run sweep -- <变量> <值,值,...> [打法=steady] [每组局数=12] [难度=normal] [同时固定的其他变量，如 policy.hours=2 ...]
 *   变量可以是 config.ts 里 T 的任意数值，例如 exploreRisk 0.5,1.5,3
 *   bot.explore 改机器人派人探索的积极程度（0 = 从不探索）
 *   diff.need / diff.yield / diff.harm / diff.start 改当前难度的系数
 *   也可以锁定一根全局控制杆：policy.ration / policy.hours / policy.fire / policy.watch
 */
import { T } from '../src/core/config.ts'
import type { Difficulty } from '../src/core/types.ts'
import { mean, pct, run } from './lab.ts'

const [name, list, profile = 'steady', n = '12', diff = 'normal', ...fixed] = process.argv.slice(2)
const base = (T as unknown as Record<string, unknown>)[name ?? '']
if (!name || !list || !(name.startsWith('policy.') || name.startsWith('diff.') || name.startsWith('bot.') || typeof base === 'number')) {
  console.log('用法：npm run sweep -- <变量> <值,值,...> [打法] [局数] [难度]\n可用变量：policy.ration policy.hours policy.fire policy.watch ' + Object.entries(T).filter(([, v]) => typeof v === 'number').map(([k, v]) => `${k}(${v})`).join(' '))
  process.exit(1)
}
const fix = fixed.map(f => { const [k, v] = f.split('='); return [k, Number(v)] as [string, number] })
const N = Number(n), vals = list.split(',').map(Number)
const rows = await run(vals.flatMap(v => Array.from({ length: N }, (_, i) => ({ group: String(v), profile, i, diff: diff as Difficulty, set: [...fix, [name, v]] as [string, number][] }))))
console.log(`变量 ${name}${typeof base === 'number' ? `（现值 ${base}）` : ''}，打法 ${profile}，难度 ${diff}，每组 ${N} 局${fixed.length ? '，固定 ' + fixed.join(' ') : ''}`)
console.log('| 取值 | 等到船 | 全员生还 | 平均生还 | 得分中位 | 终局心情 | 手艺 | 探明 |\n|---|---|---|---|---|---|---|---|')
for (const v of vals) { const r = rows[String(v)], w = r.filter(x => x.win); console.log(`| ${v}${v === base ? '（现值）' : ''} | ${Math.round(w.length / N * 100)}% | ${Math.round(w.filter(x => x.all).length / N * 100)}% | ${mean(r.map(x => x.alive)).toFixed(1)} | ${pct(r.map(x => x.score), 0.5)} | ${w.length ? Math.round(mean(w.map(x => x.mor))) : '-'} | ${mean(r.map(x => x.tech)).toFixed(1)} | ${mean(r.map(x => x.reg)).toFixed(1)} |`) }
