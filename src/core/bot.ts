import type { Game } from './game.ts'
import type { BuildingId, JobId, RegionId, TechId } from './types.ts'
import { suggestJobs } from './advisor.ts'
import { EVENTS } from './events.ts'
import { BUILDINGS, TECHS, TECH_IDS } from './data/defs.ts'
import { REGION_IDS, REGIONS, ROUTE_IDS, ROUTES } from './data/regions.ts'
import { chainTo } from './data/techs.ts'
import { ally, dealGet, gift, takeDeal, WORTH } from './rival.ts'
import { buildPost, buildRoad, planRoad, postMax, roadTo, routeInfo, startVoyage } from './travel.ts'

/** 平衡测试用的机器人玩家。不同 profile 代表不同的玩法倾向。 */
export interface Profile {
  name: string
  bias?: Partial<Record<JobId, number>>
  build: BuildingId[] // 建造优先级（可重复）
  tech: TechId[]
  explore: number // 0..1 探索积极性
  manage: 'daily' | 'casual' | 'once' | 'random'
  policy?: boolean // 是否会调整口粮/工时
  lock?: Partial<Record<keyof Game['s']['policies'], number>> // 控制变量实验用：锁死某根全局控制杆
  messy?: boolean // 能盖什么就盖什么、能学什么就学什么
  grow?: boolean // 会不会升级、修路、设据点、出海
  social?: 'ally' | 'neutral' | 'foe'
}
const BUILD_STD: BuildingId[] = ['leanto', 'collector', 'leanto', 'bench', 'leanto', 'collector', 'rack', 'hut', 'garden', 'trap', 'fence', 'hall', 'hut', 'garden', 'depot', 'infirmary', 'mine', 'smelter', 'well', 'garage', 'watch', 'beacon', 'trap', 'dock', 'factory', 'hut', 'garden', 'seawall', 'market', 'depot', 'hut', 'garden', 'seawall', 'hut', 'smelter', 'mine']
const TECH_STD: TechId[] = ['axe', 'farming', 'carpentry', 'net', 'smoking', 'spear', 'community', 'baskets', 'herbal', 'reinforce', 'mining', 'masonry', 'weatherlore', 'cart', 'smelting', 'roads', 'iron', 'seismology', 'traps', 'raincoat', 'council', 'beaconry', 'industry', 'medicine', 'quakeproof', 'levee', 'irrigation', 'school', 'raft', 'walls', 'steel', 'aqua', 'wagon', 'highrise', 'steam', 'sail', 'drainage', 'greenhouse', 'surgery', 'electric', 'truck', 'steamer']
export const PROFILES: Record<string, Profile> = {
  neglect: { name: '放任不管', build: [], tech: [], explore: 0, manage: 'once' },
  random: { name: '随机乱点', build: BUILD_STD, tech: TECH_STD, explore: 0.3, manage: 'random' },
  casual: { name: '新手（每天看一眼）', build: BUILD_STD, tech: TECH_STD, explore: 0.35, manage: 'casual', grow: true },
  newbie: { name: '真·新手（乱盖乱学）', build: [], tech: [], explore: 0.3, manage: 'casual', messy: true, grow: true },
  steady: { name: '稳扎稳打', build: BUILD_STD, tech: TECH_STD, explore: 0.6, manage: 'daily', policy: true, grow: true },
  fisher: { name: '靠海吃海', bias: { fish: 2.6, gather: 0.5, hunt: 0.2 }, build: ['leanto', 'rack', ...BUILD_STD.filter(b => b !== 'garden')], tech: ['net', 'traps', 'smoking', 'carpentry', 'axe', ...TECH_STD], explore: 0.4, manage: 'daily', policy: true, grow: true },
  hunter: { name: '狩猎为生', bias: { hunt: 3, fish: 0.7, gather: 0.8 }, build: BUILD_STD.filter(b => b !== 'garden' && b !== 'trap'), tech: ['spear', 'smoking', 'herbal', 'axe', 'carpentry', ...TECH_STD], explore: 0.5, manage: 'daily', policy: true, grow: true },
  farmer: { name: '种田派', bias: { fish: 0.5, hunt: 0.3, cook: 1.4 }, build: ['leanto', 'collector', 'leanto', 'garden', 'garden', 'leanto', 'garden', 'bench', 'hut', 'garden', 'hall', 'hut', 'well', 'fence', 'depot', 'watch', 'beacon'], tech: ['farming', 'axe', 'carpentry', 'pots', 'community', ...TECH_STD], explore: 0.45, manage: 'daily', policy: true, grow: true },
  keeper: { name: '点灯的人', build: ['leanto', 'collector', 'leanto', 'bench', 'leanto', 'beacon', 'hut', ...BUILD_STD], tech: ['axe', 'carpentry', 'beaconry', 'pots', ...TECH_STD], explore: 0.8, manage: 'daily', policy: true, grow: true },
  explorer: { name: '探险优先', build: BUILD_STD, tech: ['baskets', 'axe', 'carpentry', 'spear', 'raft', 'beaconry', ...TECH_STD], explore: 1, manage: 'daily', policy: true, grow: true },
  smith: { name: '大炼钢铁', build: ['leanto', 'collector', 'leanto', 'bench', 'leanto', 'mine', 'smelter', 'factory', ...BUILD_STD], tech: ['axe', 'mining', 'smelting', 'carpentry', 'industry', 'cart', ...TECH_STD], explore: 0.7, manage: 'daily', policy: true, grow: true },
  warlord: { name: '与石湾为敌', build: ['leanto', 'collector', 'leanto', 'bench', 'leanto', 'fence', ...BUILD_STD], tech: ['axe', 'spear', ...TECH_STD], explore: 0.6, manage: 'daily', policy: true, grow: true, social: 'foe' },
  classic: { name: '只用老办法（不升级不修路）', build: BUILD_STD, tech: TECH_STD, explore: 0.6, manage: 'daily', policy: true },
}

export function placeSomewhere(g: Game, type: BuildingId): string | null {
  const f = g.firePos(), I = g.isl
  let best: { x: number; z: number; v: number } | null = null
  const far = ['garden', 'trap', 'depot', 'beacon', 'watch', 'dock', 'seawall'].includes(type), rock = type === 'mine'
  const o = rock ? (['mountain', 'cave', 'ruins'] as RegionId[]).filter(r => g.regionOpen(r)).map(r => g.regionSpot(r))[0] : f
  if (!o) return '没地方'
  for (let r = rock ? 0 : 3; r < (far ? 60 : 24); r += far ? 2.2 : 1.6) for (let a = 0; a < 14; a++) {
    const x = o.x + Math.cos(a * 0.449 + r) * r, z = o.z + Math.sin(a * 0.449 + r) * r
    const st = g.site(type, x, z)
    if (!st.ok) continue
    const expo = g.exposure(x, z)
    const v = st.mult * (type === 'garden' ? 1.6 : 1) - expo * 0.25 - r * (type === 'garden' ? 0.011 : type === 'depot' ? 0 : 0.012) + (type === 'depot' ? st.notes.filter(n => n.good).length : 0) - (I.height(x, z) < 1.4 && !['trap', 'dock', 'seawall'].includes(type) ? 0.3 : 0) - (st.notes.some(n => n.label.includes('熔岩')) ? 0.4 : 0)
    if (!best || v > best.v) best = { x, z, v }
  }
  if (!best) return '没地方'
  return g.place(type, best.x, best.z, Math.atan2(f.x - best.x, f.z - best.z))
}

export function runBot(g: Game, pf: Profile, untilDay = 99): void {
  const s = g.s
  let lastDay = 0
  const jobs: JobId[] = ['gather', 'water', 'wood', 'fish', 'cook', 'craft', 'care', 'rest', 'stone']
  while (!s.over && g.day < untilDay) {
    if (s.strike) { g.resolveStrike(); continue }
    if (s.event) {
      const ev = s.event
      const cs = EVENTS[ev.id].choices({ g, who: ev.who.map(w => g.person(w)!).filter(Boolean), data: ev.data })
      const ok = cs.map((c, i) => ({ c, i })).filter(({ c }) => !c.need || c.need())
      const like = (w: string) => ok.find(o => o.c.label.includes(w))
      const wise = pf.manage === 'daily' || pf.manage === 'casual'
      let pickI = wise ? ok[0] : ok[Math.floor(((s.t * 7919) % 97) / 97 * ok.length)]
      if (wise) {
        if (ev.id === 'eve' && s.items.includes('refuge') && g.sturdyBeds() < g.alive().length) pickI = like('回声洞') ?? pickI
        if (ev.id.startsWith('cove_') && ev.id.match(/meet|visit/)) pickI = pf.social === 'foe' ? ok[2] : pf.social === 'neutral' ? ok[1] : ok[0]
        if (ev.id === 'cove_truce' && pf.social === 'foe') pickI = ok[1]
        if (ev.id === 'omen_quake') pickI = like('撑好房梁') ?? ok[0]
        if (ev.id === 'omen_eruption') pickI = like('引流沟') ?? ok[0]
        if (ev.id === 'omen_beasts') pickI = like('长矛') ?? ok[0]
        if (['cove_join', 'rescued', 'drifters', 'stranger'].includes(ev.id) && (g.alive().length >= g.room() || g.foodDays() < 1.2)) pickI = ok[ok.length - 1]
        if (ev.id === 'cove_merge' && g.alive().length + 5 > g.room()) pickI = ok[1]
        if (ev.id === 'ship') pickI = ok[1]
      }
      g.choose(pickI.i)
      continue
    }
    if (pf.manage === 'once') {
      if (!lastDay) g.alive().forEach((p, i) => g.assign(p.id, (['gather', 'water', 'wood', 'fish', 'cook'] as JobId[])[i % 5]))
    } else if (pf.manage === 'random') {
      if (g.day !== lastDay) for (const p of g.alive()) if ((s.t * 13 + p.eng) % 3 < 1) g.assign(p.id, jobs[Math.floor((s.t * 31 + p.x * 17 + 1e4) % jobs.length)])
    } else if (pf.manage === 'daily' || g.day !== lastDay) for (const [id, j] of suggestJobs(g, pf.bias)) if (g.person(id)!.job !== j) g.assign(id, j)
    if (pf.manage !== 'once') {
      const live = g.alive(), wd = g.waterDays(), fd = g.foodDays()
      if (pf.policy) {
        const mor = live.reduce((a, p) => a + p.mor, 0) / live.length, eng = live.reduce((a, p) => a + p.eng, 0) / live.length
        s.policies.ration = fd < 1.6 ? 0 : fd > 6 ? 2 : 1
        if (pf.lock?.hours !== 3) s.policies.hours = mor < 40 || eng < 38 ? 0 : 1
        s.policies.fire = s.stock.wood > 45 ? 1 : 0
        s.policies.watch = g.day > 6 && !g.built('fence').length && g.foodTotal() > 30
      }
      if (pf.lock) {
        const h = s.policies.hours
        Object.assign(s.policies, pf.lock)
        if (pf.lock.watch !== undefined) s.policies.watch = !!pf.lock.watch
        if (pf.lock.hours === 3) s.policies.hours = g.strain < 1 ? 2 : g.strain >= 3 ? 1 : h // 3 = 张弛交替：冲三天、缓几天
      }
      const roll = (g.day * 7 + s.seed) % 97, techs = pf.messy ? TECH_IDS.slice(roll % TECH_IDS.length).concat(TECH_IDS) : pf.tech
      if (!s.research) { const goal = techs.find(t => !g.has(t)), t = pf.messy ? techs.find(t => !g.has(t) && g.techOpen(t) && g.canPay(TECHS[t].cost)) : [goal && chainTo(goal, t => g.has(t))[0], ...techs].find(t => t && !g.has(t) && g.techOpen(t) && g.canPay(TECHS[t].cost)); if (t) g.startResearch(t) }
      // 建造
      const site = s.buildings.some(b => b.progress < 1)
      const first = !!pf.grow && !site && g.day > 9 && g.day % 2 === 0 && g.beds() >= live.length
      if (first) grow(g)
      if (!site && !(first && s.buildings.some(b => b.progress < 1))) {
        const have = new Map<string, number>()
        for (const b of s.buildings) have.set(b.type, (have.get(b.type) ?? 0) + 1)
        const need = new Map<string, number>()
        const opts = (Object.keys(BUILDINGS) as BuildingId[]).filter(b => b !== 'fire')
        for (const t of pf.messy ? opts.slice(roll % opts.length).concat(opts) : pf.build) {
          if (pf.messy && (!g.canPay(BUILDINGS[t].cost) || (have.get(t) ?? 0) > 2)) continue
          need.set(t, (need.get(t) ?? 0) + 1)
          if ((have.get(t) ?? 0) >= need.get(t)! || !g.unlocked(t) || (pf.grow && (BUILDINGS[t].cost.stone ?? 0) > 5 && saving(g))) continue
          if (t === 'leanto' && g.sturdyBeds() >= live.length) continue
          const reserve = Object.fromEntries(Object.entries(g.adj(BUILDINGS[t].cost)).map(([r, n]) => [r, r === 'wood' ? n + 5 : n]))
          if (!g.canPay(reserve)) { if (pf.grow && g.day % 2) continue; break }
          if (placeSomewhere(g, t)) continue
          break
        }
        if (pf.grow && !s.buildings.some(b => b.progress < 1)) grow(g)
      }
      // 探索
      if (g.hour < 9 && pf.explore > 0 && wd > 1 && fd > 1 && !live.some(p => p.expedition) && !g.stormy && !(s.weather[g.day]?.seen && ['storm', 'typhoon'].includes(s.weather[g.day].id))) {
        const go = (g.day * 0.618) % 1 < pf.explore || !g.regionOpen('spring')
        const order: RegionId[] = ['spring', 'wreck', 'cocos', 'jungle', 'cave', 'mountain', 'lighthouse', 'mangrove', 'ruins', 'haven']
        const list = [...order.filter(r => g.canExplore(r) === 1), ...REGION_IDS.filter(r => g.canExplore(r) === 2)]
        const r = list[0], fit = live.filter(p => p.eng > 58 && p.hp > 60 && !g.sick(p) && !s.voyage?.crew.includes(p.id)).sort((a, b) => b.xp.explore - a.xp.explore)
        if (go && r && fit[0]) { g.sendExplore(fit[0].id, r); if (fit[1] && live.length > 5) g.sendExplore(fit[1].id, r) }
      }
    }
    lastDay = g.day
    g.advance(4)
    g.fx.length = 0
  }
}

/** 升格条件齐了、只差材料：把石头省下来 */
const saving = (g: Game) => g.era < 3 && g.eraNeeds().every(n => n.ok) && g.s.buildings.some(b => b.type === 'fire' && b.progress >= 1)
/** 发展型打法：先升格，再升级最管用的，然后修路、设据点、出海、和石湾往来 */
function grow(g: Game) {
  const s = g.s, st = s.stock
  const fire = s.buildings.find(b => b.type === 'fire')
  if (fire && g.upgrade(fire.id) === null) return
  if (g.has('roads') && !saving(g) && !s.roads.some(r => r.n < r.cells.length) && s.roads.length < 1 + g.era * 2) {
    const c = (['spring', 'jungle', 'cocos', 'wreck', 'mountain', 'mangrove', 'cave'] as RegionId[]).filter(r => g.regionOpen(r) && !roadTo(g, r)).map(r => ({ r, n: planRoad(g, r).stone })).sort((a, b) => a.n - b.n)[0]
    if (c && c.n + 4 < st.stone) { buildRoad(g, c.r); return }
  }
  if (saving(g)) return
  {
    const rank: BuildingId[] = ['bench', 'fence', 'hut', 'leanto', 'collector', 'depot', 'garden', 'watch', 'infirmary', 'mine', 'smelter', 'factory', 'garage', 'hall', 'trap', 'well', 'dock', 'rack', 'seawall', 'beacon', 'market']
    for (const t of rank) for (const b of s.buildings) if (b.type === t && b.lvl < 3 && st.wood > 26 && g.upgradeWhy(b) === null) { g.upgrade(b.id); return }
  }
  if (g.alive().length >= 5 && st.wood > 34) for (const r of ['jungle', 'mountain', 'lighthouse', 'ruins', 'mangrove', 'cocos', 'cave', 'wreck', 'spring'] as RegionId[]) if (g.regionOpen(r) && REGIONS[r].post && !s.outposts[r] && Object.keys(s.outposts).length < postMax(g)) { buildPost(g, r); break }
  if (!s.voyage && g.built('dock').length && g.hour < 10 && g.foodDays() > 2 && g.waterDays() > 2) {
    const id = [...ROUTE_IDS].reverse().find(r => routeInfo(g, r).ready && (s.sailed[r] ?? 0) < 6), fit = g.home().filter(p => p.eng > 55 && !g.sick(p) && !p.expedition && p.id !== 'man').sort((a, b) => b.xp.explore - a.xp.explore)
    if (id && fit.length > ROUTES[id].crew + 2) startVoyage(g, id, fit.slice(0, ROUTES[id].crew).map(p => p.id))
  }
  if (s.rival.met && !s.rival.merged && s.rival.stance !== 'foe') {
    s.rival.deals.forEach((d, i) => { if (!d.done && st[d.give] > d.gn + 14 && dealGet(g, d) * WORTH[d.get] > d.gn * WORTH[d.give] * 0.8 && st[d.get] < 18) takeDeal(g, i) })
    if (s.rival.rel < 72 && g.foodDays() > 3) gift(g)
    if (s.rival.stance === 'neutral') ally(g)
  }
}
