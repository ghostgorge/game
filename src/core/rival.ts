import type { Game } from './game.ts'
import type { Deal, Person, RegionId, ResId, Rival, State } from './types.ts'
import { chance, irange, pick, range, shuffle } from './rng.ts'
import { PEOPLE } from './data/people.ts'
import { REGIONS } from './data/regions.ts'
import { fireEvent } from './events.ts'

export const RIVAL_NAME = '石湾'
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
/** 每份东西大致值多少，交换和较量都按它算 */
export const WORTH: Record<ResId, number> = { water: 0.5, fruit: 0.8, fish: 0.9, meat: 1.1, veg: 0.9, meal: 1.3, ration: 1.5, wood: 1, fiber: 1, stone: 1.1, scrap: 2, herb: 1.8, ore: 1.6, ingot: 3.6, parts: 6.5 }

export function newRival(folk: string[]): Rival {
  return { met: false, stance: 'unknown', merged: false, rel: 42, pop: 7, food: 40, might: 15, wealth: 22, tech: 3, folk, claim: null, deals: [], dealDay: 0, won: 0, lost: 0, giftDay: -9, raidDay: -9 }
}
export function relWord(r: Rival) { return r.stance === 'ally' ? (r.rel >= 70 ? '亲如一家' : r.rel >= 40 ? '盟友' : '貌合神离') : r.stance === 'foe' ? (r.rel < 12 ? '死对头' : '对立') : r.rel >= 60 ? '热络' : r.rel >= 35 ? '客气' : '戒备' }
export function shiftRel(g: Game, n: number) { const r = g.s.rival; r.rel = clamp(r.rel + n, 0, 100) }

/** 两边放在一起比：人口、守备、家底、手艺 */
export function compare(g: Game) {
  const r = g.s.rival, st = g.s.stock
  const mine = { pop: g.alive().length, might: Math.round(g.guard().reduce((a, x) => a + x.val, 0)), wealth: Math.round(g.s.buildings.reduce((a, b) => a + g.lv(b) * 4, 0) + st.ingot * 0.6 + st.parts + st.stone * 0.15 + st.wood * 0.1), tech: g.s.tech.length }
  return [
    { k: '人口', a: mine.pop, b: Math.round(r.pop) }, { k: '守备', a: mine.might, b: Math.round(r.might) },
    { k: '家底', a: mine.wealth, b: Math.round(r.wealth) }, { k: '手艺', a: mine.tech, b: Math.round(r.tech) },
  ]
}

export function dailyRival(g: Game) {
  const s = g.s, r = s.rival
  if (r.merged) return
  const pace = 1 + g.cycle * 0.3
  r.wealth += range(s, 0.8, 1.9) * pace; r.might += range(s, 0.25, 0.75) * pace; r.tech = Math.min(38, r.tech + range(s, 0.15, 0.4)); r.food = clamp(r.food + range(s, -5, 6), 8, 160)
  if (g.day % 9 === 0 && r.pop < 16 + g.cycle * 4) r.pop++
  if (!r.met) return
  if (r.stance === 'ally') { r.rel = clamp(r.rel - 0.5, 0, 100); g.addInsight(0.8 + r.tech * 0.05) }
  else if (r.stance === 'foe') r.rel = clamp(r.rel - 0.3, 0, 100)
  if (r.dealDay + 3 <= g.day) refreshDeals(g)
}
export function refreshDeals(g: Game) {
  const s = g.s, r = s.rival
  r.dealDay = g.day
  if (r.stance === 'foe' || r.stance === 'unknown') { r.deals = []; return }
  const era = g.era, low: ResId[] = ['fruit', 'fish', 'ration', 'wood', 'fiber', 'stone', 'herb', 'scrap'], hi: ResId[] = era >= 1 ? ['ore', 'ingot', 'scrap', 'herb', ...(era >= 2 ? ['parts' as ResId] : [])] : ['scrap', 'herb', 'ration']
  const out: Deal[] = []
  for (let i = 0; i < 3; i++) {
    const get = pick(s, i === 0 ? low : hi), give = pick(s, shuffle(s, low.concat(era >= 2 ? ['ingot'] : [])).filter(x => x !== get && !out.some(d => d.give === x)))
    const size = range(s, 9, 16) * (1 + era * 0.5)
    const gn = Math.max(2, Math.round(size / WORTH[give])), rate = (0.78 + r.rel * 0.004) * (r.stance === 'ally' ? 1.12 : 1)
    out.push({ give, gn, get, tn: Math.max(1, Math.round((size * rate) / WORTH[get])), done: false })
  }
  r.deals = out
}
export const dealGet = (g: Game, d: Deal) => Math.max(1, Math.round(d.tn * g.tradeK()))
export function takeDeal(g: Game, i: number): string | null {
  const d = g.s.rival.deals[i]
  if (!d || d.done) return '这笔已经换过了'
  if (g.s.stock[d.give] < d.gn) return '东西不够'
  g.use(d.give, d.gn); g.gain(d.get, dealGet(g, d)); d.done = true
  shiftRel(g, 3); g.count('trades')
  return null
}
export function gift(g: Game): string | null {
  const s = g.s, r = s.rival
  if (r.giftDay + 2 > g.day) return '前天刚送过，过两天再说'
  if (g.foodTotal() < 14) return '自己都不够吃'
  let n = 10; for (const f of ['fruit', 'fish', 'veg', 'meal', 'meat', 'ration'] as ResId[]) { n -= g.use(f, n); if (n <= 0) break }
  r.giftDay = g.day; shiftRel(g, r.stance === 'foe' ? 7 : 11)
  g.say(`给${RIVAL_NAME}送去了 10 份吃的。${r.stance === 'foe' ? '那边的人没说话，但收下了。' : '回来的人带了一句谢谢。'}`, 'good')
  return null
}
export function ally(g: Game): string | null {
  const r = g.s.rival
  if (r.stance === 'ally') return '已经结盟了'
  if (r.rel < (r.stance === 'foe' ? 45 : 50)) return `关系到 ${r.stance === 'foe' ? 45 : 50} 才谈得成`
  r.stance = 'ally'; r.claim = null; refreshDeals(g)
  g.say(`跟${RIVAL_NAME}结了盟：互通消息，一起守夜，有难互相搭把手。`, 'good', true); g.mood(null, '岛上不止我们', 8, 6)
  return null
}
export function breakOff(g: Game): string | null {
  const s = g.s, r = s.rival
  if (r.stance === 'foe') return '已经撕破脸了'
  r.stance = 'foe'; r.rel = Math.min(r.rel, 22); r.deals = []
  claimSome(g)
  g.say(`跟${RIVAL_NAME}划了界。从今天起，各凭本事。`, 'bad', true); g.mood(null, '憋着一口气', 5, 6)
  return null
}
/** 对立时他们会占住一处你们用着的地方：那里的产量大减，直到把人赶走 */
export function claimSome(g: Game) {
  const s = g.s, c = (['mangrove', 'cocos', 'ruins', 'jungle', 'mountain'] as RegionId[]).filter(x => g.regionOpen(x))
  if (c.length && !s.rival.claim) { s.rival.claim = pick(s, c); g.say(`${RIVAL_NAME}的人占住了${REGIONS[s.rival.claim].name}，在那里干活只剩一半收成。`, 'bad', true) }
}
/** 出手的实力：人数、体力、武器 */
export function strikeForce(g: Game) {
  const p = g.home().filter(p => p.id !== 'man' && !g.bedridden(p) && p.eng > 35)
  return p.length * 3.2 * (g.has('spear') ? 1.35 : 1) * (g.has('iron') ? 1.12 : 1) * (g.has('steel') ? 1.15 : 1) + g.a('addGuard') * 0.5
}
export function raidOdds(g: Game) { const a = strikeForce(g), b = g.s.rival.might * 0.85; return clamp(0.5 + (a - b) / (a + b + 1) * 1.1, 0.06, 0.94) }
export function strikeRival(g: Game): string | null {
  const s = g.s, r = s.rival
  if (r.stance !== 'foe') return '还没到这一步'
  if (r.raidDay + 4 > g.day) return '人还没歇过来'
  if (!g.has('spear')) return '手里连长矛都没有'
  const odds = raidOdds(g), won = chance(s, odds)
  r.raidDay = g.day
  for (const p of g.home()) p.eng = Math.max(8, p.eng - 26)
  if (won) {
    r.won++; r.might = Math.max(4, r.might * 0.74); r.rel = clamp(r.rel - 4, 0, 100)
    const take = Math.min(26, 8 + r.wealth * 0.25); r.wealth *= 0.8
    g.gain('stone', take * 0.5); g.gain('scrap', take * 0.3); g.gain('ration', take * 0.4)
    if (r.claim) { g.say(`把${RIVAL_NAME}的人赶出了${REGIONS[r.claim].name}。`, 'good', true); r.claim = null } else g.say(`这一趟占了上风，带回来不少东西。`, 'good', true)
    g.mood(null, '赢了一回', 8, 4)
  } else {
    r.lost++; const p = g.pickPeople(2, p => p.id !== 'man'); for (const q of p) g.ail(q, 'injury', range(s, 30, 58))
    g.say(`没讨到便宜，带着伤回来了。`, 'bad', true); g.mood(null, '输了一回', -8, 4)
  }
  g.fx.push({ k: 'raid', who: 'folk', n: 5, won })
  if (r.won >= 3 && r.might < 12 && !r.merged) s.queue.push({ id: 'cove_yield', day: g.day + 1 })
  return null
}
/** 夜里来找麻烦：对立时才有 */
export function nightFoes(g: Game): boolean {
  const s = g.s, r = s.rival
  if (r.stance !== 'foe' || g.stormy || !chance(s, 0.13 + (r.rel < 12 ? 0.07 : 0))) return false
  const atk = r.might * range(s, 0.7, 1.15) + 6, def = g.guard().reduce((a, x) => a + x.val, 0)
  const gap = clamp((atk - def) / atk, 0, 1)
  g.count('raids')
  g.fx.push({ k: 'raid', who: 'folk', n: 5, won: gap === 0 }, { k: 'sound', id: 'raid' })
  if (gap === 0) { r.might *= 0.93; g.say(`半夜${RIVAL_NAME}的人摸过来，被守在墙后的人喊住，悻悻地走了。`, 'good', true); return true }
  const st = s.stock; let took = 0
  for (const x of ['ration', 'wood', 'stone', 'scrap', 'ingot', 'herb'] as ResId[]) { const n = st[x] * gap * 0.3; st[x] -= n; took += n }
  r.wealth += took * 0.6
  g.say(`半夜${RIVAL_NAME}的人摸进了营地，拿走了 ${Math.round(took)} 份东西。`, 'bad', true)
  if (chance(s, 0.35 * gap)) { const p = g.pickPeople(1, p => p.id !== 'man')[0]; if (p) g.ail(p, 'injury', range(s, 20, 42)) }
  return true
}
/** 从石湾搬过来的人 */
export function invite(g: Game, n: number): Person[] {
  const r = g.s.rival, out: Person[] = []
  while (n-- > 0 && r.folk.length) { const id = r.folk.shift()!; const p = g.joinPerson(id, false); out.push(p); r.pop = Math.max(0, r.pop - 1) }
  return out
}
export function merge(g: Game): string {
  const r = g.s.rival, names = invite(g, 9).map(p => PEOPLE[p.id].name)
  r.merged = true; r.claim = null; r.deals = []
  g.gain('ration', 14); g.gain('wood', 18); g.gain('stone', 14); g.gain('scrap', 6)
  g.s.flags.tension = clamp((g.s.flags.tension ?? 0) + 22, 0, 100)
  return names.join('、')
}
/** 事件用：他们先找上门 */
export function visitIfLate(g: Game) { const r = g.s.rival; if (!r.met && g.day >= (g.s.flags.cove_day ?? 24) && g.hour >= 8) { r.met = true; g.s.explored.haven = 1; g.refreshMods(); g.fx.push({ k: 'explored', region: 'haven' }); fireEvent(g, 'cove_visit'); return true } return false }
export const rivalSeed = (s: State) => irange(s, 19, 27)
