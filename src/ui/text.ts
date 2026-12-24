import type { Game } from '../core/game.ts'
import type { HazardId, JobId, Person, Task } from '../core/types.ts'
import { AILMENTS, BUILDINGS, JOBS, NODES } from '../core/data/defs.ts'
import { ATTRS, LEVELS } from '../core/data/levels.ts'
import type { AttrId } from '../core/data/levels.ts'
import { REGIONS, ROUTES } from '../core/data/regions.ts'
import { PEOPLE } from '../core/data/people.ts'

export const HAZ_ICON: Record<HazardId, string> = { quake: 'quake', tsunami: 'wave', eruption: 'volcano', beasts: 'beast' }
export const jobIcon = (j: JobId) => (j === 'wood' ? 'axe' : j)
const act = (g: Game, t: Task): string => {
  switch (t.k) {
    case 'goto': return act(g, t.then) === '闲着' ? '在路上' : `去${act(g, t.then).replace(/^在/, '')}的路上`
    case 'work': { const n = g.nodeById(t.node); return n ? `在${JOBS[t.job].name}（${NODES[n.type].name}，${REGIONS[n.region].name}）` : JOBS[t.job].name }
    case 'build': { const b = g.s.buildings.find(b => b.id === t.b); return b ? (b.lvl > 1 ? `在把${LEVELS[b.type][b.lvl - 2].name}升成${LEVELS[b.type][b.lvl - 1].name}` : `在盖${BUILDINGS[b.type].name}`) : '在施工' }
    case 'repair': { const b = g.s.buildings.find(b => b.id === t.b); return `在修${b ? g.nameOf(b) : '房子'}` }
    case 'make': { const b = g.s.buildings.find(b => b.id === t.b); return b?.type === 'smelter' ? '在炼铁' : '在造机件' }
    case 'pave': return '在铺路'
    case 'voyage': return '在码头等着出发'
    case 'cook': return '在做饭'
    case 'smoke': return '在熏干粮'
    case 'tend': return '在照料芋田'
    case 'study': return '在琢磨手艺'
    case 'heal': return `在照顾${PEOPLE[t.who]?.name ?? '病人'}`
    case 'comfort': return '在陪大家说话'
    case 'explore': return `在探索${REGIONS[t.region].name}`
    case 'camp': return '在火堆边坐着'
    case 'sleep': return t.b >= 0 ? '在铺位上睡觉' : '睡在露天'
    case 'refuge': return '在回声洞里避风'
    default: return '闲着'
  }
}
export function doing(g: Game, p: Person): string {
  if (g.s.voyage?.crew.includes(p.id)) return g.atSea(p) ? `出海去了${ROUTES[g.s.voyage.id].name}` : '去码头登船'
  if (p.coma > 0) return `昏迷，还能撑 ${Math.ceil(p.coma)} 小时`
  if (p.watching && (g.hour > 21 || g.hour < 6)) return '在守夜'
  if (p.expedition && p.task.k !== 'explore') return `准备去${REGIONS[p.expedition].name}`
  return act(g, p.task)
}
export const ailText = (p: Person) => p.ail.map(a => `${AILMENTS[a.id].name}${a.sev > 60 ? '（重）' : a.sev > 28 ? '' : '（轻）'}`).join('、')
export const clock = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`
export const num = (n: number) => (n >= 10 || Math.abs(n % 1) < 0.05 ? Math.round(n).toString() : n.toFixed(1))
export const days = (n: number) => (n > 30 ? '30+' : n.toFixed(1))
export const tone = (v: number) => (v < 25 ? 'bad' : v < 48 ? 'warn' : 'ok')
/** 属性数值按各自的写法显示 */
export const attrText = (k: AttrId, v: number) => { const a = ATTRS[k]; return a.fmt === 'pct' ? `${Math.round(v * 100)}%` : a.fmt === 'x' ? `×${+v.toFixed(2)}` : `${Math.round(v)}${a.unit ? ' ' + a.unit : ''}` }
