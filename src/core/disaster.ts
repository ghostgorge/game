import type { Game } from './game.ts'
import type { Building, Doom, HazardId, ResId, State, StrikeReport } from './types.ts'
import { chance, range, shuffle, weighted } from './rng.ts'
import { FOODS, RES, TECHS } from './data/defs.ts'
import { attr } from './data/levels.ts'
import { fireEvent } from './events.ts'

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
/** lead：没有任何仪器时，凭预兆能提前多少小时察觉 */
export const HAZARDS: Record<HazardId, { name: string; lead: number; base: number; omen: string; guard: string[] }> = {
  quake: { name: '地震', lead: 9, base: 3, omen: '井水发浑，狗都在叫', guard: ['「抗震地基」损伤 −55%', '木头房子比砖房经得起晃', '「地听」提前 2 天测准'] },
  tsunami: { name: '海啸', lead: 8, base: 1.7, omen: '海水退出去很远', guard: ['海堤挡浪，两段能叠', '房子盖高一点', '警报一响，全员撤到高处'] },
  eruption: { name: '火山喷发', lead: 34, base: 0.32, omen: '山顶冒烟，地皮发烫', guard: ['「导流渠」损失 −60%', '别把房子盖在熔岩沟里', '撤进回声洞'] },
  beasts: { name: '兽潮', lead: 10, base: 2.4, omen: '林子里的鸟全飞了', guard: ['鹿砦、木墙、石墙', '长矛与守夜', '烧旺篝火'] },
}

/** 每 60 天排一次灾害日程：时间、种类、轻重都由种子决定，并受岛的脾气影响 */
export function scheduleDooms(s: State, cycle: number, m: Record<string, number>) {
  const base = cycle * 60
  const slots = cycle === 0 ? [[17, 25], [28, 38], [41, 50]] : [[3, 9], [14, 22], [27, 34], [38, 45], [47, 53]]
  let last: HazardId | '' = ''
  for (const [a, b] of slots) {
    if (!chance(s, cycle === 0 ? 0.86 : 0.9)) continue
    const id = weighted(s, Object.keys(HAZARDS) as HazardId[], k => HAZARDS[k].base * (m[k] ?? 1) * (k === last ? 0.25 : 1) * (k === 'eruption' && s.dooms.some(d => d.id === k) ? 0 : 1))!
    let day = Math.round(range(s, a, b))
    // 别跟风暴撞在同一天：一次只考一件事
    for (let i = 0; i < 6 && [day - 1, day, day + 1].some(d => ['storm', 'typhoon'].includes(s.weather[base + d - 1]?.id)); i++) day++
    if (day > 55) continue
    const hour = { quake: [5.2, 5.9], tsunami: [10, 15], eruption: [15, 18], beasts: [22, 23] }[id]
    s.dooms.push({ id, t: (base + day - 1) * 24 + range(s, hour[0], hour[1]), sev: +range(s, 0.55, 1).toFixed(2), known: 0, omen: false, prep: {} })
    last = id
  }
  s.dooms.sort((x, y) => x.t - y.t)
}

/** 能提前多少小时测准日子；0 = 测不准 */
export function foresight(g: Game, id: HazardId): number {
  if (id === 'beasts') return g.built('watch').length ? 40 : 0
  return Math.max(g.item('geophone') ? 78 : 0, g.has('seismology') ? 54 : 0, g.best('watch') >= 2 ? 66 : 0)
}
export function hourlyDooms(g: Game) {
  const s = g.s
  for (const d of [...s.dooms]) {
    const H = HAZARDS[d.id], left = d.t - s.t
    const see = foresight(g, d.id)
    if (d.known < 2 && see && left <= see) {
      d.known = 2
      g.say(`${d.id === 'beasts' ? '瞭望台上看见' : '仪器测到'}：${dayWord(g, d.t)}会有${H.name}`, 'bad', true)
      g.fx.push({ k: 'sound', id: 'alarm' }, { k: 'pause', why: 'omen' })
    }
    if (!d.omen && !s.event && !g.stormy && g.hour >= 6 && (left <= H.lead || (d.known === 2 && left <= 26 && g.hour < 12))) {
      d.omen = true; if (!d.known) d.known = 1
      fireEvent(g, 'omen_' + d.id)
    }
  }
}
export function dayWord(g: Game, t: number) { const n = Math.floor(t / 24) + 1 - g.day; return n <= 0 ? '今天' : n === 1 ? '明天' : n === 2 ? '后天' : `${n} 天后` }
export const nextDoom = (g: Game) => g.s.dooms.find(d => d.known > 0)

/** 防灾清单：每样灾害现在有哪些准备、还差什么。界面直接照着念，点一下就能去补 */
export interface Ready { label: string; note: string; ok: boolean; act?: { k: 'tech' | 'build' | 'policy' | 'map' | 'upgrade'; id?: string } }
export function readiness(g: Game, id: HazardId): Ready[] {
  const s = g.s, I = g.isl, o: Ready[] = [], add = (ok: boolean, label: string, note: string, act?: Ready['act']) => o.push({ ok, label, note, act: ok ? undefined : act })
  const tech = (t: 'quakeproof' | 'drainage' | 'reinforce' | 'spear' | 'walls', note: string) => add(g.has(t), TECHS[t].name, note, { k: 'tech', id: t })
  const see = () => add(foresight(g, id) > 0, '测得准日子', id === 'beasts' ? '有瞭望台，提前一天多看见' : g.item('geophone') ? '地震仪提前 3 天测准' : '「地听」提前 2 天测准，来得及做准备', id === 'beasts' ? { k: g.unlocked('watch') ? 'build' : 'tech', id: g.unlocked('watch') ? 'watch' : 'weatherlore' } : { k: 'tech', id: 'seismology' })
  const mine = s.buildings.filter(b => g.lv(b) >= 1 && b.type !== 'fire')
  if (id === 'quake') {
    see(); tech('quakeproof', '建筑损伤 −55%')
    const brick = mine.filter(b => attr(b.type, g.lv(b), 'quake') > 1).length
    add(!brick || g.has('quakeproof'), '砖楼都有地基', brick ? `${brick} 座砖楼比木屋更怕晃` : '还没有怕晃的砖楼', { k: 'tech', id: 'quakeproof' })
  } else if (id === 'tsunami') {
    see()
    let pass = 1; const wall = s.buildings.filter(b => b.type === 'seawall' && g.lv(b)); for (const b of wall) pass *= 1 - g.val(b, 'dam') * (0.5 + 0.5 * b.hp / 100)
    add(wall.length > 0, '海堤', wall.length ? `${wall.length} 段，挡掉 ${Math.round((1 - pass) * 100)}% 的浪` : '营地和海之间没有遮挡', g.unlocked('seawall') ? { k: 'build', id: 'seawall' } : { k: 'tech', id: 'levee' })
    const low = mine.filter(b => b.type !== 'seawall' && b.type !== 'trap' && b.type !== 'dock' && I.height(b.x, b.z) < 2.6).length
    add(low <= mine.length * 0.25, '房子盖在高处', low ? `${low} 座盖得太低，浪一来就进水` : '没有低洼处的房子')
    tech('drainage', '再把浪引走 15%')
  } else if (id === 'eruption') {
    see(); tech('drainage', '熔岩与灰雨的损失 −60%')
    const path = I.lava().flat(), hot = mine.filter(b => path.some(p => Math.hypot(p.x - b.x, p.z - b.z) < 3.4)).length
    add(!hot, '避开熔岩沟', hot ? `${hot} 座房子正好在熔岩会走的沟里` : '没有房子挡在熔岩的路上')
    add(g.item('refuge'), '有山洞可撤', '清理出回声洞，全员撤进去就不会受伤', { k: 'map', id: 'cave' })
  } else {
    see()
    const f = g.built('fence')[0]
    add(!!f, f ? g.nameOf(f) : '围墙', f ? `守备 +${Math.round(g.val(f, 'guard') * (0.4 + 0.6 * f.hp / 100))}` : '没有围墙，野兽直接冲进来', g.unlocked('fence') ? { k: 'build', id: 'fence' } : { k: 'tech', id: 'spear' })
    tech('spear', '守备 +8'); add(s.policies.watch, '有人守夜', '守备 +6', { k: 'policy' }); add(s.policies.fire === 1, '旺火', '守备 +5', { k: 'policy' })
  }
  return o
}

/** 结算。先改世界，再把每一分减免的来历写成清点表 */
export function resolveStrike(g: Game): StrikeReport | null {
  const s = g.s, d = s.strike
  if (!d) return null
  s.strike = null
  const r: StrikeReport = { id: d.id, day: g.day, sev: d.sev, title: '', text: '', factors: [], losses: [] }
  const F = (label: string, val: string, good: boolean) => r.factors.push({ label, val, good })
  const how = { quake: '在地震里倒了', tsunami: '被浪卷走了', eruption: '被熔岩和火山弹砸中', beasts: '被兽群撞塌了' }[d.id], smash = (b: Building, dmg: number) => g.damage(b, dmg, how) === 'gone'
  const before = s.buildings.length, lvls = s.buildings.reduce((a, b) => a + b.lvl, 0), hp = new Map(s.buildings.map(b => [b.id, b.hp]))
  const scale = (1 + g.cycle * 0.22) * (s.difficulty === 'easy' ? 0.7 : s.difficulty === 'hard' ? 1.15 : 1)
  const mercy = g.m('disaster')
  if (mercy !== 1) F(mercy < 1 ? '岛的脾气与立约' : '岛的脾气', pc(mercy), mercy < 1)
  const hit = (d.id === 'quake' ? quake : d.id === 'tsunami' ? tsunami : d.id === 'eruption' ? eruption : beasts)(g, d, scale * mercy, F, r, smash)
  r.title = hit.title; r.text = hit.text
  const gone = before - s.buildings.length, drop = lvls - s.buildings.reduce((a, b) => a + b.lvl, 0)
  const worn = s.buildings.filter(b => b.type !== 'fire' && b.hp < (hp.get(b.id) ?? 0) - 10).length
  if (worn) r.losses.unshift(`${worn} 座建筑受损`)
  if (gone) r.losses.unshift(`${gone} 座建筑没了`)
  else if (drop > 0) r.losses.unshift(`${drop} 座建筑塌掉一层`)
  if (!r.losses.length) r.losses.push('几乎没有损失')
  g.count('strikes'); g.count('hit_' + d.id)
  if (gone + drop <= 2) g.count('shield')
  s.lastStrike = r
  g.say(`${r.title}。${r.losses.join('，')}。`, gone + drop > 2 ? 'bad' : 'story')
  g.mood(null, gone + drop > 2 ? `${HAZARDS[d.id].name}过后` : `一起扛过了${HAZARDS[d.id].name}`, gone + drop > 2 ? -8 : 8, 4)
  if (s.rival.met && !s.rival.merged) { s.rival.might = Math.max(4, s.rival.might * (1 - 0.18 * d.sev)); s.rival.wealth = Math.max(5, s.rival.wealth * (1 - 0.2 * d.sev)) }
  g.syncBuildings()
  return r
}
const pc = (k: number) => `${k <= 1 ? '−' : '+'}${Math.round(Math.abs(1 - k) * 100)}%`

function loseFood(g: Game, k: number, r: StrikeReport) { let n = 0; for (const f of FOODS) { const x = g.s.stock[f] * k; g.s.stock[f] -= x; n += x } if (n >= 1) r.losses.push(`${Math.round(n)} 份食物`) }
function lose(g: Game, res: ResId, k: number, r: StrikeReport) { const x = g.s.stock[res] * k; g.s.stock[res] -= x; if (x >= 2) r.losses.push(`${Math.round(x)} 份${RES[res].name}`) }
type Fac = (label: string, val: string, good: boolean) => void
type Smash = (b: Building, dmg: number) => boolean

function quake(g: Game, d: Doom, k: number, F: Fac, r: StrikeReport, smash: Smash) {
  const s = g.s, proof = g.has('quakeproof') ? 0.45 : 1, brace = d.prep.brace ? 0.62 : 1
  if (proof < 1) F('抗震地基', '−55%', true); else F('没有抗震地基', '房子晃得厉害', false)
  if (brace < 1) F('提前撑好了房梁', '−38%', true)
  const bricks = s.buildings.filter(b => attr(b.type, g.lv(b), 'quake') > 1.1).length
  if (bricks && proof === 1) F(`${bricks} 座砖房没有打地基`, '+25%', false)
  for (const b of [...s.buildings]) if (b.progress > 0) smash(b, d.sev * 86 * k * range(s, 0.45, 1.25) * (g.val(b, 'quake') || 0.6) * proof * brace)
  let hurt = 0
  for (const p of g.home()) if (chance(s, (d.prep.out ? 0.03 : g.roofed(p) ? 0.5 : 0.14) * d.sev * proof)) { g.ail(p, 'injury', range(s, 24, 52)); hurt++ }
  if (d.prep.out) F('所有人都在空地上', '几乎没人受伤', true)
  if (hurt) r.losses.push(`${hurt} 人受伤`)
  loseFood(g, 0.16 * d.sev * k, r)
  for (const n of s.nodes) if (n.type === 'vein' || (n.type === 'rock' && n.region === 'mountain')) n.amt = Math.min(n.max, n.amt + n.max * 0.4)
  // 大震之后，海可能会退
  if (d.sev > 0.72 && !s.dooms.some(x => x.id === 'tsunami') && chance(s, 0.34 * Math.min(2, g.m('tsunami')))) s.dooms.unshift({ id: 'tsunami', t: s.t + 7.5, sev: +(d.sev * 0.9).toFixed(2), known: 0, omen: false, prep: {} })
  return { title: `${d.sev > 0.8 ? '大' : ''}地震过去了`, text: '灰慢慢落下来。先是一声，然后是第二声，有人在挨个喊名字。山上滚下来不少新石头，矿脉也露出来了一截。' }
}

function tsunami(g: Game, d: Doom, k: number, F: Fac, r: StrikeReport, smash: Smash) {
  const s = g.s, I = g.isl, f = g.firePos()
  let pass = 1
  for (const b of s.buildings) if (b.type === 'seawall' && g.lv(b)) { const c = g.val(b, 'dam') * (0.5 + 0.5 * b.hp / 100); pass *= 1 - c; F(g.nameOf(b), `挡掉 ${Math.round(c * 100)}%`, true) }
  if (d.prep.sandbag) { pass *= 0.82; F('连夜垒的沙袋', '−18%', true) }
  if (g.has('drainage')) { pass *= 0.85; F('导流渠把水引走', '−15%', true) }
  if (pass === 1) F('没有海堤', '浪直接冲进来', false)
  const H = (1.5 + 2.7 * d.sev) * (0.55 + 0.45 * k)
  F('浪头', `${H.toFixed(1)} 米`, false)
  let wet = 0
  for (const b of [...s.buildings]) {
    const near = Math.hypot(b.x - f.x, b.z - f.z) < 34, h = H * (near ? pass : 1), y = I.height(b.x, b.z)
    if (y >= h) continue
    wet++
    if (b.type === 'seawall') { smash(b, 24 * d.sev * k); continue }
    if (b.type === 'garden') { b.t = 0; b.store = 0.1 }
    smash(b, ((h - y) / h) * 96 * (g.val(b, 'flood') || 0.6) * (g.has('reinforce') ? 0.82 : 1) * range(s, 0.7, 1.2))
  }
  const campY = I.height(f.x, f.z), flood = clamp((H * pass - campY) / 3, 0, 1)
  if (flood > 0) { s.counters.flooded = 1; s.fireOut = true; loseFood(g, flood * (d.prep.haul ? 0.14 : 0.5), r); lose(g, 'wood', flood * 0.4, r); lose(g, 'fiber', flood * 0.4, r) }
  if (d.prep.haul) F('提前把粮食搬上了坡', '少丢七成', true)
  let hurt = 0
  for (const p of g.home()) if (I.height(p.x, p.z) < H * (Math.hypot(p.x - f.x, p.z - f.z) < 34 ? pass : 1)) { hurt++; g.ail(p, 'injury', range(s, 34, 66)); p.hp = Math.max(3, p.hp - range(s, 14, 34)); p.eng = Math.max(5, p.eng - 25) }
  if (hurt) r.losses.push(`${hurt} 人被浪卷倒`); else if (d.prep.high) F('全员撤到了高处', '无人受伤', true)
  for (const n of s.nodes) {
    if (n.type === 'fish') n.amt = n.max
    if (n.type === 'drift') { n.dead = 0; n.amt = n.max }
    if (n.type === 'scrap' && n.region === 'wreck') n.amt = Math.min(n.max, n.amt + 6)
    if ((n.type === 'bush' || n.type === 'reed') && I.height(n.x, n.z) < H * 0.6) n.amt *= 0.2
    g.fx.push({ k: 'node', id: n.id })
  }
  return { title: wet ? '海水退下去了' : '浪在堤外碎掉了', text: wet ? '沙滩换了一副样子。浪带走了很多东西，也留下了很多：满滩的浮木、铁件，还有搁在浅坑里的鱼。' : '水沫越过堤顶，像下了一场咸的雨。堤后面，火还烧着。' }
}

function eruption(g: Game, d: Doom, k: number, F: Fac, r: StrikeReport, smash: Smash) {
  const s = g.s, drain = (g.has('drainage') ? 0.4 : 1) * (d.prep.ditch ? 0.6 : 1)
  if (g.has('drainage')) F('导流渠', '−60%', true)
  if (d.prep.ditch) F('临时挖的引流沟', '−40%', true)
  if (drain === 1) F('没有导流渠', '熔岩想去哪就去哪', false)
  const reach = clamp(d.sev * k * drain * 1.15, 0.12, 1)
  let burnt = 0
  for (const path of g.isl.lava()) {
    const pts = path.slice(0, Math.ceil(path.length * reach))
    for (const b of [...s.buildings]) if (pts.some(p => Math.hypot(p.x - b.x, p.z - b.z) < 3.4)) { b.hp = 5; if (smash(b, 200)) burnt++ }
    for (const n of s.nodes) if (n.type !== 'fish' && !n.well && n.type !== 'spring' && n.type !== 'vein' && pts.some(p => Math.hypot(p.x - n.x, p.z - n.z) < 2.6)) { n.amt = 0; if (n.type === 'tree') n.dead = 30; g.fx.push({ k: 'node', id: n.id }) }
  }
  if (burnt) F('盖在熔岩沟里的房子', `烧掉 ${burnt} 座`, false)
  const bombs = shuffle(s, s.buildings.filter(b => b.type !== 'fire')).slice(0, Math.round(1 + 3 * d.sev * k))
  for (const b of bombs) smash(b, range(s, 18, 46) * k)
  let crops = 0
  for (const b of s.buildings) if (b.type === 'garden' && g.lv(b) < 3) { if (d.prep.cover) b.t *= 0.7; else { b.t = 0; crops++ } }
  if (crops) r.losses.push(`${crops} 块田被灰埋了`)
  if (d.prep.cover) F('盖住了水和田', '灰雨损失 −70%', true)
  lose(g, 'water', d.prep.cover ? 0.1 : 0.45, r)
  let hurt = 0
  const safe = !!s.flags.refuge
  for (const p of g.home()) if (!safe && chance(s, 0.4 * d.sev * (g.roofed(p) ? 0.4 : 1))) { g.ail(p, chance(s, 0.6) ? 'fever' : 'injury', range(s, 26, 52)); hurt++ }
  if (safe) F('全员撤离', '无人受伤', true)
  if (hurt) r.losses.push(`${hurt} 人呛伤或烫伤`)
  s.flags.ash = s.t + 60; s.flags.ashsoil = s.t + 24 * 26
  for (const n of s.nodes) if (n.type === 'vein') n.amt = n.max
  return { title: '火山安静下来了', text: '天是灰的，雪一样的灰一直往下落。要落上两三天。\n不过老人说得对：火山灰是最好的肥。接下来的二十多天，芋田会长得疯了一样；山上的矿脉也翻出了新的一层。' }
}

function beasts(g: Game, d: Doom, k: number, F: Fac, r: StrikeReport, smash: Smash) {
  const s = g.s, atk = (26 + Math.min(g.day, 90) * 0.68) * (0.7 + 0.5 * d.sev) * k
  let def = 0
  for (const x of g.guard()) { def += x.val; F(x.label, `+${Math.round(x.val)}`, true) }
  if (d.prep.torch) { def += 11; F('一圈火把', '+11', true) }
  if (d.prep.spears) { def += 15; F('全员持矛', '+15', true) }
  F('兽群', `${Math.round(atk)}`, false)
  const gap = clamp((atk - def) / atk, 0, 1)
  g.count('raids', 1); g.count('boar_seen')
  g.fx.push({ k: 'raid', who: 'beast', n: 9, won: gap === 0 })
  if (gap === 0) {
    const m = Math.round(8 + atk * 0.22); g.gain('meat', m)
    return { title: '兽潮被挡在外面', text: `它们一遍遍地撞，墙一遍遍地响。天亮时，外面留下了够吃几天的肉（+${m}）。` }
  }
  loseFood(g, gap * (d.prep.hang ? 0.2 : 0.6), r)
  if (d.prep.hang) F('食物吊在了树上', '少丢七成', true)
  const t = shuffle(s, s.buildings.filter(b => b.type !== 'fire' && b.type !== 'trap' && b.type !== 'dock' && b.type !== 'seawall')).slice(0, Math.ceil(1 + gap * 5))
  for (const b of t) smash(b, gap * 95 * range(s, 0.6, 1.2))
  let hurt = 0
  for (const p of g.home()) if (p.id !== 'man' && chance(s, gap * 0.55)) { g.ail(p, 'injury', range(s, 24, 56)); hurt++ }
  if (hurt) r.losses.push(`${hurt} 人受伤`)
  return { title: '兽群冲进了营地', text: '火堆边全是蹄印。能搬的都被翻过一遍，有人整夜没松开手里的木棍。' }
}
