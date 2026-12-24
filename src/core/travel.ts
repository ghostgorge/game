import type { Game } from './game.ts'
import type { Person, RegionId, ResId, Road } from './types.ts'
import { chance, pick, range } from './rng.ts'
import { REGIONS, ROUTES, ITEMS } from './data/regions.ts'
import { PEOPLE } from './data/people.ts'
import { T } from './config.ts'
import { G as GRID } from './island.ts'

// ───────── 修路 ─────────
/** 从营地到某处的路线：沿着大家平时走的最近路。已经铺过的格子不重复收费 */
export function planRoad(g: Game, to: RegionId): { cells: number[]; fresh: number; stone: number; wood: number; hours: number } {
  const I = g.isl, f = g.firePos(), goal = I.nearestWalk(f.x, f.z), c = g.regionSpot(to)
  const cells: number[] = []
  let x = c.x, z = c.z
  for (let i = 0; i < 260; i++) {
    const cur = I.nearestWalk(x, z); cells.push(cur)
    if (cur === goal) break
    const n = I.next(x, z, goal); if (!n) break
    if (I.cellOf(n.x, n.z) === cur) break
    x = n.x; z = n.z
  }
  cells.reverse() // 从营地往外铺
  while (cells.length > 4 && Math.hypot(I.cellPos(cells[0]).x - f.x, I.cellPos(cells[0]).z - f.z) < 2.6) cells.shift()
  const fresh = cells.filter(k => !I.road.has(k)).length
  return { cells, fresh, stone: Math.ceil(fresh * T.roadStone * g.m('cost')), wood: Math.ceil(fresh * 0.12), hours: fresh * T.roadHour }
}
export function buildRoad(g: Game, to: RegionId): string | null {
  if (!g.has('roads')) return '还没学会铺路'
  if (!g.regionOpen(to) || to === 'camp') return '先把那里探明'
  if (g.s.roads.some(r => r.to === to)) return '已经有路了'
  const p = planRoad(g, to), cost = { stone: p.stone, wood: p.wood }
  if (!g.canPay(cost)) return '材料不够'
  g.pay(cost)
  g.s.roads.push({ id: g.s.nextId++, to, cells: p.cells, n: 0 })
  g.say(`开始往${REGIONS[to].name}修路，要铺 ${p.fresh} 段。`, 'plain')
  return null
}
export const roadTo = (g: Game, to: RegionId): Road | undefined => g.s.roads.find(r => r.to === to)
export const connected = (g: Game, to: RegionId) => { const r = roadTo(g, to); return !!r && r.n >= r.cells.length }

// ───────── 据点 ─────────
export const POST_COST = [{ wood: 14, fiber: 6 }, { wood: 14, stone: 22 }] as const
export const postMax = (g: Game) => 2 + g.era * 2
export function postYield(g: Game, id: RegionId, lvl = g.s.outposts[id] ?? 0): [ResId | 'insight', number][] {
  const p = REGIONS[id].post; if (!p || !lvl) return []
  const k = (lvl > 1 ? 1.9 : 1) * (connected(g, id) ? 1.6 : 1) * g.m('outpost') * (g.s.rival.claim === id ? 0.3 : 1)
  return (Object.entries(p.daily) as [ResId | 'insight', number][]).map(([r, n]) => [r, n * k])
}
export function buildPost(g: Game, id: RegionId): string | null {
  const s = g.s, lv = s.outposts[id] ?? 0
  if (!REGIONS[id].post || !g.regionOpen(id)) return '那里设不了据点'
  if (lv >= 2) return '已经是最好的了'
  if (!lv && Object.keys(s.outposts).length >= postMax(g)) return `现在最多照看 ${postMax(g)} 处据点，升格以后能再加`
  const c = g.adj(POST_COST[lv])
  if (!g.canPay(c)) return '材料不够'
  g.pay(c); s.outposts[id] = lv + 1; g.count('posts')
  g.say(lv ? `${REGIONS[id].name}的${REGIONS[id].post!.name}扩建了` : `在${REGIONS[id].name}设了${REGIONS[id].post!.name}，往后每天都有东西送回来`, 'good', true)
  g.fx.push({ k: 'sound', id: 'built' })
  return null
}
export function dailyPosts(g: Game) {
  for (const id of Object.keys(g.s.outposts) as RegionId[]) for (const [r, n] of postYield(g, id)) if (r === 'insight') g.addInsight(n); else g.gain(r, n)
}

// ───────── 出海 ─────────
export const boatLevel = (g: Game) => g.best('dock')
export function routeInfo(g: Game, id: string) {
  const r = ROUTES[id], lv = boatLevel(g)
  const hours = r.hours * (lv >= 3 ? 0.42 : lv === 2 ? 0.66 : 1)
  const risk = r.risk * g.diff.harm * (lv >= 3 ? 0.5 : lv === 2 ? 0.75 : 1) * g.m('risk')
  return { r, hours, risk, ready: lv >= r.boat, lv, yield: (n: number) => Math.round(n * g.m('loot') ** 0.5 * (lv > r.boat ? 1.25 : 1) * (g.s.sailed[id] ? 0.85 : 1)) }
}
export function startVoyage(g: Game, id: string, crew: string[]): string | null {
  const s = g.s, info = routeInfo(g, id), dock = g.built('dock')[0]
  if (!dock) return '要先有码头'
  if (!info.ready) return `要${['', '独木舟', '帆船', '汽船'][info.r.boat]}才去得了`
  if (s.voyage) return '船已经出去了'
  if (crew.length < info.r.crew) return `至少要 ${info.r.crew} 个人`
  if (g.stormy) return '这种天气不能出海'
  const ps = crew.map(c => g.person(c)!)
  if (ps.some(p => !p?.alive || g.bedridden(p))) return '有人现在走不了'
  const food = crew.length * 3
  if (s.stock.water < food + 2 || g.foodTotal() < food + 2) return '水和干粮不够带'
  g.use('water', food); let need = food; for (const f of ['ration', 'meal', 'fruit', 'fish'] as ResId[]) { need -= g.use(f, need); if (need <= 0) break }
  s.voyage = { id, crew, stage: 'board', t0: s.t, t1: 0, lvl: info.lv, dock: dock.id }
  for (const p of ps) { p.expedition = null; p.task = { k: 'idle' } }
  g.think(ps[0], '船底刷过一遍了，走。', 'good', 4)
  return null
}
/** 登船的人往码头走；船出去以后他们就不在岛上 */
export function sailStep(g: Game, p: Person, dt: number): boolean {
  const v = g.s.voyage
  if (!v?.crew.includes(p.id)) return false
  if (v.stage === 'sea') { p.task = { k: 'voyage' }; p.sat = Math.max(30, p.sat); p.hyd = Math.max(30, p.hyd); p.eng = Math.max(20, p.eng); return true }
  const d = g.s.buildings.find(b => b.id === v.dock)
  if (!d) { g.s.voyage = null; return false }
  if (p.carry) { g.walkHome(p, dt); return true }
  const at = g.isl.cellPos(g.isl.nearestWalk(d.x, d.z))
  if (g.walkTo(p, at.x, at.z, dt, 1.6)) p.task = { k: 'voyage' }
  else if (p.task.k !== 'goto') p.task = { k: 'goto', x: at.x, z: at.z, then: { k: 'voyage' } }
  return true
}
export function hourlyVoyage(g: Game) {
  const s = g.s, v = s.voyage; if (!v) return
  const crew = v.crew.map(c => g.person(c)).filter((p): p is Person => !!p?.alive)
  if (!crew.length) { s.voyage = null; return }
  if (v.stage === 'board') {
    if (!crew.every(p => p.task.k === 'voyage') || g.stormy) return
    const info = routeInfo(g, v.id)
    v.stage = 'sea'; v.t0 = s.t; v.t1 = s.t + info.hours
    g.say(`${crew.map(p => PEOPLE[p.id].name).join('、')}出海了，去${info.r.name}，大约 ${Math.round(info.hours)} 小时回来。`, 'plain', true)
    g.fx.push({ k: 'sail', out: true })
    return
  }
  if (s.t < v.t1) return
  if (g.stormy && s.t < v.t1 + 30) return // 在避风的地方等风停
  const info = routeInfo(g, v.id), r = info.r, dock = s.buildings.find(b => b.id === v.dock)
  const first = !s.sailed[v.id]
  const at = dock ? g.isl.cellPos(g.isl.nearestWalk(dock.x, dock.z)) : g.isl.center('camp')
  crew.forEach((p, i) => { p.x = p.px = at.x + i * 0.6; p.z = p.pz = at.z; p.task = { k: 'idle' }; p.eng = Math.max(15, p.eng - 20); p.hours.explore += info.hours; p.xp.explore += info.hours * 0.5 })
  const got: string[] = []
  for (const [res, n] of Object.entries(r.loot) as [ResId, number][]) { const x = info.yield(n * g.diff.yield * range(s, 0.8, 1.2)); g.gain(res, x, at.x, at.z); got.push(`${x} 份${({ fish: '鱼', fiber: '纤维', meat: '蛋肉', herb: '草药', ration: '干粮', stone: '石料', scrap: '废铁', ingot: '铁锭', parts: '机件' } as Record<string, string>)[res]}`) }
  g.addInsight(r.insight * (first ? 1.5 : 0.6))
  if (v.id === 'birdisle') s.flags.ashsoil = Math.max(s.flags.ashsoil ?? 0, s.t + 24 * 8)
  s.sailed[v.id] = (s.sailed[v.id] ?? 0) + 1
  s.voyage = null
  g.count('voyages')
  if (first && r.once?.item && !g.item(r.once.item)) { g.addItem(r.once.item); g.say(r.once.text, 'story') }
  if (chance(s, info.risk)) { const p = pick(s, crew); g.ail(p, chance(s, 0.6) ? 'injury' : 'cold', range(s, 26, 52)) }
  g.say(`船回来了。${first ? r.text : ''}带回 ${got.join('、')}。`, 'good', true)
  g.mood(null, '船上带回来的东西', first ? 8 : 4, 3)
  // 远航偶尔会捎回来一个人
  if (chance(s, 0.12 + (r.boat - 1) * 0.05) && g.alive().length < g.room()) s.queue.push({ id: 'rescued', day: g.day + (g.hour < 8 ? 0 : 1) })
  g.fx.push({ k: 'sail', out: false }, { k: 'sound', id: 'horn1' })
}
export const itemName = (i: keyof typeof ITEMS) => ITEMS[i].name
export { GRID }
