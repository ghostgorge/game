import { Island, G } from './island.ts'
import { chance, hashSeed, irange, pick, rand, range, shuffle, weighted } from './rng.ts'
import { DAYS, PHASE_LEN, SHIP_HOUR, STEP, T, XP_LV } from './config.ts'
import { AILMENTS, BUILDINGS, DIFFS, FIRES, FOODS, GOALS, HOURS, JOBS, JOB_IDS, NODES, PHASES, RATIONS, RES, RES_IDS, SKILL_IDS, TECHS, TECH_IDS, WEATHER } from './data/defs.ts'
import { chainTo } from './data/techs.ts'
import { attr, ERAS, LEVELS, maxLevel } from './data/levels.ts'
import type { AttrId } from './data/levels.ts'
import { bedInside, bedSpot } from './data/beds.ts'
import { DIARY, FINDS, ITEMS, REGIONS, REGION_IDS } from './data/regions.ts'
import { COVE_IDS, makeDrifter, PEOPLE, PEOPLE_IDS } from './data/people.ts'
import type { PersonDef } from './data/people.ts'
import { TRAITS, TRAIT_CLASH } from './data/traits.ts'
import { EVENTS, fireEvent, tryDailyEvent } from './events.ts'
import { calcMods } from './mods.ts'
import { hourlyDooms, resolveStrike, scheduleDooms } from './disaster.ts'
import { dailyRival, newRival, nightFoes, rivalSeed, visitIfLate } from './rival.ts'
import { dailyPosts, hourlyVoyage, sailStep } from './travel.ts'
import { thoughtFor } from './thoughts.ts'
import type { AilmentId, Building, BuildingId, Cost, Difficulty, Discovery, Factor, Fx, ItemId, JobId, LogEntry, Mode, NodeType, Person, PhaseId, RegionId, ResId, ResNode, SkillId, State, Stock, Task, TechId, WeatherId } from './types.ts'

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const hyp = Math.hypot
export interface SiteNote { label: string; good: boolean }
export interface NewGameOpts { seedText: string; difficulty: Difficulty; team: string[]; mode?: Mode; traits?: string[] }
export interface Need { label: string; now: number; need: number; ok: boolean }
/** 围墙：半径、门洞数、半个门洞的宽度（米） */
export const WALL = { r: 13, gates: 6, half: 1.35 }

export class Game {
  s: State
  isl: Island
  fx: Fx[] = []
  private hourMark: number
  private drops: { x: number; z: number }[] = []
  private mc: Record<string, number> = {}
  private ground: { x: number; z: number; a: number }[] = []

  constructor(s: State) {
    this.s = s
    for (const c of s.cast as PersonDef[]) PEOPLE[c.id] = c
    this.isl = new Island(s.seed)
    this.isl.trailRef = s.trail
    this.hourMark = Math.floor(s.t)
    this.refreshMods()
    this.syncBuildings()
  }

  // ───────────────────────── 开局 ─────────────────────────
  static create(o: NewGameOpts): Game {
    const seed = hashSeed(o.seedText)
    const isl = new Island(seed)
    const h = { rng: seed ^ 0x5bd1e995 }
    const nodes = isl.scatter(h)
    const d = DIFFS[o.difficulty]
    const camp = isl.center('camp')
    const team = o.team.slice(0, 5)
    const people = team.map((id, i) => newPerson(id, camp.x + Math.cos(i * 1.3) * 3, camp.z + Math.sin(i * 1.3) * 3 + 1, 1))
    const stock = Object.fromEntries(RES_IDS.map(r => [r, 0])) as Stock
    Object.assign(stock, { water: 26, fruit: 8, ration: 14, wood: 12, fiber: 7, stone: 2, scrap: 2, herb: 2 })
    for (const r of RES_IDS) stock[r] = Math.round(stock[r] * d.start)
    const mode = o.mode ?? 'sixty'
    const phases: PhaseId[] = rand(h) < 0.5 ? ['landing', 'rain', 'dry', 'typhoon'] : ['landing', 'dry', 'rain', 'typhoon']
    const s: State = {
      v: 2, seed, seedText: o.seedText, rng: h.rng, difficulty: o.difficulty, t: 6.2, mode,
      traits: o.traits ?? drawTraits(h), charters: [], dooms: [], strike: null, lastStrike: null, roads: [], outposts: {}, finds: {}, rival: newRival(shuffle(h, COVE_IDS)), voyage: null, sailed: {}, cast: [],
      people, reserve: PEOPLE_IDS.filter(p => !team.includes(p)), stock, nodes, buildings: [], nextId: 1,
      explored: { camp: 1 }, items: [], diary: [0],
      policies: { ration: 1, hours: 1, fire: 0, watch: false }, fireOut: false,
      tech: [], research: null, insight: 4, eureka: [], counters: {},
      weather: [], phases, event: null, eventLog: {}, lastEventDay: 1, queue: [], flags: {},
      goals: GOALS.map(g => ({ id: g.id, done: false, day: 0 })),
      log: [], report: { day: 1, gained: {}, used: {}, spoiled: 0, notes: [] }, lastReport: null, history: [],
      trail: new Array(G * G).fill(0), over: null,
    }
    s.rng = h.rng
    s.weather = makeWeather(s, 0)
    s.finds = drawFinds(s)
    s.flags.cove_day = rivalSeed(s)
    scheduleDooms(s, 0, calcMods(s))
    const g = new Game(s)
    if (mode === 'endless') g.extend()
    const fire = isl.cellPos(isl.nearestWalk(camp.x, camp.z))
    s.buildings.push({ id: s.nextId++, type: 'fire', x: fire.x, z: fire.z, rot: 0, lvl: 1, progress: 1, hp: 100, mult: 1, t: 0, store: 0, born: 1 })
    g.syncBuildings()
    g.revealForecast()
    g.say('救生艇被浪推上了沙滩。所有人都在，这是今天唯一的好消息。', 'story')
    g.say(mode === 'endless' ? '沙子里埋着一块铜牌：补给船每六十日经停一次。上不上船，到时候再说。' : '沙子里埋着一块铜牌：补给船每六十日经停一次——上一班昨天刚走。', 'story')
    for (const t of s.traits) g.say(`这座岛是「${TRAITS[t].name}」：${TRAITS[t].desc}。`, 'story')
    fireEvent(g, 'salvage')
    return g
  }
  static load(json: string): Game { return new Game(migrate(JSON.parse(json) as State)) }
  /** 存档的同时清掉寻路缓存：缓存里可能还是旧路况，不清的话读档后的走向会和没读过档的不一样 */
  save(): string { this.isl.refresh(); return JSON.stringify(this.s) }

  // ───────────────────────── 查询 ─────────────────────────
  get day() { return Math.floor(this.s.t / 24) + 1 }
  get hour() { return this.s.t % 24 }
  get diff() { return DIFFS[this.s.difficulty] }
  /** 第几轮六十天，从 0 数起 */
  get cycle() { return this.s.mode === 'endless' ? Math.floor((this.day - 1) / DAYS) : 0 }
  get dayInCycle() { return this.day - this.cycle * DAYS }
  /** 伤害系数：难度 × 章节 × 岛的脾气。无尽模式每多一轮再加一截 */
  get harm() { return this.diff.harm * (this.cycle ? 2.1 + T.cycleHarm * this.cycle : T.phaseHarm[Math.min(3, this.phaseIdx)]) * this.m('harm') }
  /** 岛被用得越久越薄：无尽模式逐轮减产 */
  get landK() { return this.diff.yield * Math.max(0.65, 1 - T.cycleWear * this.cycle) }
  /** 攒下的劳累，上限 T.strainMax。赶工一天 +1，标准工时每天还 0.7，轻松每天还 2 */
  get strain() { return this.s.flags.strain ?? 0 }
  get phaseIdx() { return clamp(Math.floor((this.day - 1) / PHASE_LEN), 0, this.s.phases.length - 1) }
  get phase(): PhaseId { return this.s.phases[this.phaseIdx] }
  get weatherId(): WeatherId { return this.s.weather[clamp(this.day - 1, 0, this.s.weather.length - 1)].id }
  get wx() { return WEATHER[this.weatherId] }
  get stormy() { return this.weatherId === 'storm' || this.weatherId === 'typhoon' }
  /** 火山灰还没落尽 */
  get ashy() { return (this.s.flags.ash ?? 0) > this.s.t }
  alive() { return this.s.people.filter(p => p.alive) }
  atSea(p: Person) { const v = this.s.voyage; return !!v && v.stage === 'sea' && v.crew.includes(p.id) }
  /** 眼下在岛上的人 */
  home() { return this.s.people.filter(p => p.alive && !this.atSea(p)) }
  person(id: string) { return this.s.people.find(p => p.id === id) }
  here(id: string) { const p = this.person(id); return !!p?.alive && !this.atSea(p) }
  has(t: TechId) { return this.s.tech.includes(t) }
  item(i: ItemId) { return this.s.items.includes(i) }
  /** 乘法加成与加法加成：岛的脾气 × 立约 × 探明的地方 */
  m(k: string) { return this.mc[k] ?? 1 }
  a(k: string) { return this.mc[k] ?? 0 }
  refreshMods() { this.mc = calcMods(this.s) }

  // ───────────────────────── 建筑等级 ─────────────────────────
  /** 眼下真正管用的等级：施工中按旧的算，第一次还没盖完就是 0 */
  lv(b: Building) { return b.progress >= 1 ? b.lvl : b.lvl - 1 }
  val(b: Building, k: AttrId) { const l = this.lv(b); return l > 0 ? attr(b.type, l, k) : 0 }
  built(type: BuildingId) { return this.s.buildings.filter(b => b.type === type && this.lv(b) >= 1) }
  best(type: BuildingId) { let n = 0; for (const b of this.s.buildings) if (b.type === type) n = Math.max(n, this.lv(b)); return n }
  bestVal(type: BuildingId, k: AttrId) { const l = this.best(type); return l ? attr(type, l, k) : 0 }
  sumVal(type: BuildingId, k: AttrId) { let n = 0; for (const b of this.s.buildings) if (b.type === type) n += this.val(b, k); return n }
  nameOf(b: Building) { return LEVELS[b.type][Math.max(0, this.lv(b) - 1)].name }
  hoursOf(b: Building) { return b.lvl > 1 ? LEVELS[b.type][b.lvl - 1].hours : BUILDINGS[b.type].hours }
  /** 立约与船材堆场会让材料省一些 */
  adj(c: Cost): Cost { const k = this.m('cost'); return Object.fromEntries(Object.entries(c).map(([r, n]) => [r, Math.max(1, Math.round((n as number) * k))])) as Cost }
  get era() { return Math.max(0, this.best('fire') - 1) }
  /** 住得下多少人。超过以后心情往下掉，争端也多起来 */
  room() { return this.bestVal('fire', 'room') + this.a('addRoom') + (this.has('council') ? 4 : 0) }
  crowd() { return Math.max(0, this.alive().length - this.room()) }
  get tension() { return this.s.flags.tension ?? 0 }
  tradeK() { return this.m('trade') * (this.bestVal('market', 'trade') || 1) * (this.here('he') ? 1.1 : 1) }
  /** 升格要满足的条件 */
  eraNeeds(to = this.era + 1): Need[] {
    const s = this.s, N = (label: string, now: number, need: number): Need => ({ label, now: Math.min(now, need), need, ok: now >= need })
    const up = (l: number) => s.buildings.filter(b => b.type !== 'fire' && this.lv(b) >= l).length
    const all = up(1), reg = Object.keys(s.explored).length - 1
    if (to === 1) return [N('建筑', all, 6), N('手艺', s.tech.length, 5), N('探明的地方', reg, 3)]
    if (to === 2) return [N('建筑', all, 11), N('手艺', s.tech.length, 13), N('修通的路', s.roads.filter(r => r.n >= r.cells.length).length, 1), N('二级建筑', up(2), 3)]
    if (to === 3) return [N('手艺', s.tech.length, 22), N('工厂', this.best('factory'), 1), N('三级建筑', up(3), 3)]
    return []
  }
  /** 现在能不能升这座建筑；返回缺什么 */
  upgradeWhy(b: Building): string | null {
    if (b.progress < 1) return '正在施工'
    if (b.lvl >= maxLevel(b.type)) return '已经是最高一级'
    const n = LEVELS[b.type][b.lvl]
    if (n.tech && !this.has(n.tech)) return `要先学会「${TECHS[n.tech].name}」`
    if (b.type === 'fire') { const miss = this.eraNeeds(b.lvl).find(x => !x.ok); if (miss) return `${miss.label}还差 ${miss.need - miss.now}` }
    if ((n.era ?? 0) > this.era) return `升格成${ERAS[n.era!].name}以后才行`
    if (n.item && !this.item(n.item)) return `缺「${ITEMS[n.item].name}」（在旧灯塔的灯室里）`
    if (!this.canPay(this.adj(n.cost))) return '材料不够'
    return null
  }
  upgrade(id: number): string | null {
    const b = this.s.buildings.find(b => b.id === id)
    if (!b) return '找不到这座建筑'
    const why = this.upgradeWhy(b)
    if (why) return why
    this.pay(this.adj(LEVELS[b.type][b.lvl].cost))
    b.lvl++; b.progress = 0
    this.fx.push({ k: 'sound', id: 'place' })
    return null
  }
  /** 守备：夜袭、兽潮、来抢东西的人，都拿这一串加起来比 */
  guard(): { label: string; val: number }[] {
    const s = this.s, o: { label: string; val: number }[] = [], add = (label: string, val: number) => { if (Math.abs(val) >= 0.5) o.push({ label, val }) }
    const hands = this.home().filter(p => p.id !== 'man' && !this.bedridden(p)).length
    add(`${hands} 个能站着的人`, hands * 0.9)
    const f = this.built('fence')[0]; if (f) add(this.nameOf(f), this.val(f, 'guard') * (0.4 + 0.6 * f.hp / 100))
    const w = this.built('watch')[0]; if (w) add(this.nameOf(w), this.val(w, 'guard'))
    if (this.has('spear')) add('长矛', 8)
    if (this.has('walls')) add('城防', 8)
    if (s.policies.watch) add('有人守夜', this.here('ya') ? 8 : 6)
    if (s.fireOut) add('火灭着', -7); else if (s.policies.fire) add('旺旺的火', 5)
    if (this.here('qin')) add('秦峥带队', 6)
    if (s.rival.stance === 'ally' && !s.rival.merged) add('石湾的人来帮忙', s.rival.might * 0.22)
    add('立约', this.a('addGuard'))
    if ((s.flags.flare ?? 0) >= this.day) add('信号枪', 9)
    if (s.flags.refuge) add('营地没人看着', -10)
    return o
  }
  guardSum() { return Math.max(0, this.guard().reduce((a, x) => a + x.val, 0)) }

  beds() { let n = 0; for (const b of this.s.buildings) if (this.lv(b) && b.hp > 15) n += this.val(b, 'beds'); return n }
  sturdyBeds() { let n = 0; for (const b of this.s.buildings) if (this.lv(b) && b.hp > 15 && this.val(b, 'beds') && this.val(b, 'storm') < 0.45) n += this.val(b, 'beds'); return n }
  beaconLevel() { return this.best('beacon') }
  foodSat() { let n = 0; for (const f of FOODS) n += this.s.stock[f] * T.food[f]; return n }
  foodTotal() { let n = 0; for (const f of FOODS) n += this.s.stock[f]; return n }
  needOf(p: Person) { return (p.id === 'man' ? 0.7 : 1) * this.diff.need * (1 + T.cycleEat * this.cycle) * this.m('eat') }
  /** 存量还能撑几天：HUD 上最重要的两个数字 */
  foodDays() { const n = this.alive().reduce((a, p) => a + this.needOf(p), 0); return n ? this.foodSat() / (n * 44 * RATIONS[this.s.policies.ration].mult) : 99 }
  waterDays() { const n = this.alive().reduce((a, p) => a + this.needOf(p), 0); return n ? this.s.stock.water / (n * 2.9 * (this.phase === 'dry' ? 1.2 : 1)) : 99 }
  capOf(r: ResId): number {
    const dep = this.sumVal('depot', 'cap') + this.era * 15
    if (r === 'water') return T.cap.water + this.sumVal('collector', 'cap') + this.built('well').length * 15 + (this.has('pots') ? 25 : 0) + dep * 0.4
    if (FOODS.includes(r)) return T.cap.food + dep
    if (r === 'herb' || r === 'parts') return T.cap[r] + dep * 0.4
    return T.cap[r as 'wood'] + dep
  }
  canPay(c: Cost) { return (Object.entries(c) as [ResId, number][]).every(([r, n]) => this.s.stock[r] >= n) }
  techNeed(id: TechId) { return TECHS[id].insight * T.techCost * (this.s.eureka.includes(id) ? 0.5 : 1) }
  level(p: Person, k: SkillId) { let l = 0; while (l < 5 && p.xp[k] >= XP_LV[l + 1]) l++; return l }
  sick(p: Person) { let m = 0; for (const a of p.ail) m = Math.max(m, a.sev); return m }
  bedridden(p: Person) { return p.coma > 0 || p.hp < 26 || this.sick(p) > 58 }
  techOpen(id: TechId) { return TECHS[id].need.every(n => this.has(n)) }
  regionOpen(id: RegionId) { return (this.s.explored[id] ?? 0) > 0 }
  canExplore(id: RegionId): 0 | 1 | 2 {
    const lv = this.s.explored[id] ?? 0
    if (lv === 0) return REGIONS[id].near.some(n => this.regionOpen(n)) ? 1 : 0
    return lv === 1 && REGIONS[id].deep ? 2 : 0
  }
  exploreInfo(id: RegionId, who?: Person) {
    const r = REGIONS[id], lv = this.canExplore(id), d = lv === 2 ? r.deep! : r
    const camp = this.isl.center('camp'), c = this.regionSpot(id)
    const dist = this.isl.distance(c.x, c.z, camp.x, camp.z)
    let risk = d.risk * T.exploreRisk * this.diff.harm * this.m('risk') * (this.built('watch').length ? 0.65 : 1) * (this.weatherId === 'fog' ? 1.4 : 1)
    const crew = this.alive().filter(p => p.expedition === id)
    const n = crew.length + (who && !crew.includes(who) ? 1 : 0)
    const solo = who ?? crew[0]
    if (n >= 2) risk *= 0.5
    if (solo) risk *= 1.25 - 0.13 * this.level(solo, 'explore')
    if (n < 2 && solo && solo.id !== 'chen') risk *= 1.2
    return { lv, dist, risk: clamp(risk, 0.01, 0.9), hours: d.hours * T.exploreTime + (dist / T.walk) * 2, stay: d.hours * T.exploreTime, cost: lv === 2 ? r.deep!.cost : {} as Cost }
  }
  regionSpot(id: RegionId) {
    const c = this.isl.center(id)
    return this.isl.cellPos(this.isl.nearestWalk(id === 'spring' ? c.x + 7 * this.isl.mirror : c.x, c.z))
  }
  dropPoints() { return this.drops }
  nearestDrop(x: number, z: number) {
    let best = this.drops[0], bd = 1e9
    const c = this.isl.nearestWalk(x, z)
    for (const d of this.drops) { const v = this.isl.field(this.isl.nearestWalk(d.x, d.z))[c]; if (v < bd) { bd = v; best = d } }
    return { ...best, d: bd }
  }
  firePos() { const f = this.s.buildings.find(b => b.type === 'fire'); return f ?? { ...this.isl.center('camp') } }

  // ───────────────────────── 日志 ─────────────────────────
  say(text: string, tone: LogEntry['tone'] = 'plain', toast = false) {
    this.s.log.push({ t: this.s.t, text, tone })
    if (this.s.log.length > 160) this.s.log.splice(0, 40)
    if (tone !== 'plain') this.s.report.notes.push({ text, tone })
    if (toast) this.fx.push({ k: 'toast', text, tone })
  }
  count(k: string, n = 1) { this.s.counters[k] = (this.s.counters[k] ?? 0) + n }
  gain(r: ResId, n: number, x?: number, z?: number): number {
    const st = this.s.stock
    const isFood = FOODS.includes(r)
    const room = Math.max(0, this.capOf(r) - (isFood ? this.foodTotal() : st[r]))
    const got = Math.min(n, room)
    st[r] += got
    this.s.report.gained[r] = (this.s.report.gained[r] ?? 0) + got
    this.count('got_' + r, n)
    if (x !== undefined && got > 0.4) this.fx.push({ k: 'gain', res: r, n: got, x, z: z! })
    if (got < n - 0.5 && (this.s.flags['full_' + r] ?? -99) < this.s.t - 12) {
      this.s.flags['full_' + r] = this.s.t
      this.fx.push({ k: 'toast', text: `${isFood ? '食物' : RES[r].name}放不下了，多出来的只能丢掉`, tone: 'bad' })
    }
    return got
  }
  use(r: ResId, n: number): number {
    const u = Math.min(n, this.s.stock[r])
    this.s.stock[r] -= u
    this.s.report.used[r] = (this.s.report.used[r] ?? 0) + u
    return u
  }
  pay(c: Cost) { for (const [r, n] of Object.entries(c) as [ResId, number][]) this.use(r, n) }
  addItem(i: ItemId) { if (!this.item(i)) { this.s.items.push(i); this.say(`得到「${ITEMS[i].name}」：${ITEMS[i].desc}`, 'good', true); this.revealForecast() } }
  addDiary(n: number) { if (!this.s.diary.includes(n)) { this.s.diary.push(n); this.say(`找到沈渡的日记：${DIARY[n].title}`, 'story') } }
  mood(p: Person | null, label: string, val: number, days: number) {
    for (const q of p ? [p] : this.alive()) {
      q.mods = q.mods.filter(m => m.label !== label)
      q.mods.push({ label, val, until: this.s.t + days * 24 })
    }
  }
  ail(p: Person, id: AilmentId, sev: number) {
    sev *= this.s.difficulty === 'easy' ? 0.8 : 1
    const a = p.ail.find(a => a.id === id)
    if (a) { a.sev = clamp(Math.max(a.sev, sev) + 6, 0, 100); return }
    p.ail.push({ id, sev })
    this.count('ail_' + id)
    const n = PEOPLE[p.id].name
    const t = { injury: `${n}受了伤`, fever: `${n}发起了高烧`, poison: `${n}吃坏了肚子`, cold: `${n}淋雨着了凉`, heatstroke: `${n}中暑了` }[id]
    this.say(t + (sev > 55 ? '，情况不太好' : ''), 'bad', true)
    this.think(p, { injury: '嘶……好疼。', fever: '头好沉，天在转。', poison: '那条鱼不对劲……', cold: '阿嚏！衣服就没干过。', heatstroke: '眼前发黑……' }[id], 'bad', 5)
    this.fx.push({ k: 'sound', id: 'hurt' })
  }
  think(p: Person, text: string, tone: Person['thoughtTone'] = 'plain', hrs = 2.4) { p.thought = text; p.thoughtTone = tone; p.thoughtUntil = this.s.t + hrs }

  // ───────────────────────── 玩家指令 ─────────────────────────
  assign(id: string, job: JobId, pin = -1) {
    const p = this.person(id)
    if (!p?.alive) return
    if (this.atSea(p)) return
    const v = this.s.voyage
    if (v?.crew.includes(id)) { this.s.voyage = null; this.say('出海的事先搁下了。') }
    if (p.expedition) { p.expedition = null }
    if (p.job !== job || pin >= 0) { p.job = job; p.nodePin = pin; p.task = { k: 'idle' }; p.idleH = 0 }
  }
  sendExplore(id: string, region: RegionId): string | null {
    const p = this.person(id), lv = this.canExplore(region)
    if (!p?.alive || this.s.voyage?.crew.includes(id)) return '这个人去不了'
    if (!lv) return '还没有路通到那里'
    if (this.bedridden(p)) return `${PEOPLE[id].name}现在下不了床`
    const paid = this.s.flags['exppaid_' + region + lv]
    if (lv === 2 && !paid) {
      const c = REGIONS[region].deep!.cost
      if (!this.canPay(c)) return '物资不够'
      this.pay(c); this.s.flags['exppaid_' + region + lv] = 1
    }
    p.expedition = region; p.task = { k: 'idle' }
    this.think(p, this.hour < 13 ? '我去看看。' : '明早天一亮就走。', 'plain')
    return null
  }
  startResearch(id: TechId): string | null {
    const t = TECHS[id]
    if (this.has(id)) return '已经会了'
    const miss = t.need.find(n => !this.has(n))
    if (miss) return `要先掌握「${TECHS[miss].name}」`
    if (this.s.research?.id === id) return null
    const kept = this.s.flags['rs_' + id]
    if (kept === undefined) { if (!this.canPay(t.cost)) return '材料不够'; this.pay(t.cost) }
    if (this.s.research) this.s.flags['rs_' + this.s.research.id] = this.s.research.p
    this.s.research = { id, p: kept ?? 0 }
    this.addInsight(0)
    return null
  }
  /** 指定一条学习路线：把还差的前置由浅到深排好，学完一门自动接下一门 */
  planTo(id: TechId): string | null {
    const chain = chainTo(id, t => this.has(t))
    if (!chain.length) return '已经会了'
    this.s.plan = chain
    if (this.s.research && !chain.includes(this.s.research.id)) { const err = this.startResearch(chain[0]); if (err && err !== '材料不够') return err }
    this.stepPlan()
    return null
  }
  /** 路线上的下一门：材料够了就自己开工 */
  stepPlan() {
    const s = this.s
    if (!s.plan?.length) return
    s.plan = s.plan.filter(t => !this.has(t))
    if (s.research) return
    const next = s.plan.find(t => this.techOpen(t))
    if (next && this.startResearch(next) === null) this.say(`接着琢磨「${TECHS[next].name}」`)
  }
  get mastery() { return this.s.flags.mastery ?? 0 }
  masteryNeed() { return 70 + this.mastery * 22 }
  insightK() { return this.m('insight') * (this.has('school') ? 1.35 : 1) * (this.here('fang') ? 1.08 : 1) }
  addInsight(n: number) {
    this.s.insight += n * this.insightK()
    const r = this.s.research
    if (!r) {
      // 树点完了还有路走：多出来的灵感用来精进，每一级全体产量 +2%，越往后越贵
      while (this.s.tech.length >= TECH_IDS.length && this.s.insight >= this.masteryNeed()) {
        this.s.insight -= this.masteryNeed(); this.s.flags.mastery = this.mastery + 1
        this.say(`手艺精进到第 ${this.mastery} 重，所有野外产量共 +${this.mastery * 2}%`, 'good', true)
      }
      if (this.s.tech.length < TECH_IDS.length) this.s.insight = Math.min(this.s.insight, 40)
      return
    }
    const need = this.techNeed(r.id)
    const use = Math.min(this.s.insight, need - r.p)
    r.p += use; this.s.insight -= use
    if (r.p >= need - 1e-6) {
      this.s.research = null
      this.learn(r.id)
    }
  }
  learn(id: TechId) {
    if (this.has(id)) return
    this.s.tech.push(id); this.s.counters.techs = this.s.tech.length
    if (this.s.research?.id === id) this.s.research = null
    this.say(`学会了「${TECHS[id].name}」：${TECHS[id].desc}`, 'good', true)
    this.fx.push({ k: 'tech', id }, { k: 'sound', id: 'tech' })
    this.revealForecast()
  }
  site(type: BuildingId, x: number, z: number): { ok: boolean; why: string; mult: number; notes: SiteNote[] } {
    const d = BUILDINGS[type], I = this.isl, c = I.cellOf(x, z), y = I.height(x, z), notes: SiteNote[] = []
    const no = (why: string) => ({ ok: false, why, mult: 1, notes })
    if (!this.regionOpen(I.regionAt(x, z))) return no('这里还没探明')
    if (!I.walk[c] || I.inPond(x, z, 1)) return no('地势不行')
    if (I.slope(x, z) > (type === 'beacon' || type === 'watch' || type === 'mine' ? 0.85 : 0.55)) return no('坡太陡')
    if (type !== 'trap' && type !== 'dock' && type !== 'seawall' && y < 0.18) return no('太靠近海水')
    for (const b of this.s.buildings) if (hyp(b.x - x, b.z - z) < (BUILDINGS[b.type].size + d.size) * 0.5 + 0.4 && b.type !== 'fence' && type !== 'fence') return no('离别的建筑太近')
    for (const n of this.s.nodes) if (n.type !== 'fish' && n.type !== 'boar' && !(n.dead > 0) && n.type !== 'drift' && hyp(n.x - x, n.z - z) < d.size * 0.5 + 0.5) return no('有东西挡着')
    if (d.site === 'shore') {
      let wet = false
      for (let a = 0; a < 12; a++) if (I.height(x + Math.cos(a * 0.52) * 3.2, z + Math.sin(a * 0.52) * 3.2) < -0.35 && !I.inPond(x, z, 5)) wet = true
      if (!wet) return no('要放在海边浅水处')
    }
    if (d.site === 'rock' && !(['mountain', 'cave', 'ruins'] as RegionId[]).includes(I.regionAt(x, z))) return no('底下没有矿，要建在黑石山、回声洞或石像台地')
    const fire = this.nearestOf('fire', x, z)
    if (type === 'seawall' && fire > 26) return no('离营地太远，挡不住打向营地的浪')
    if (d.site === 'fire' && fire > 9) return no('要围着篝火建')
    if (d.site === 'soil' && I.soil[c] < 0.16) return no('全是沙子，种不活')
    let mult = 1
    const lee = I.lee[c]
    if (d.beds) {
      mult = 0.86 + lee * 0.22 + (fire < 10 ? 0.12 : 0)
      notes.push({ label: fire < 10 ? '挨着篝火，夜里暖和' : '离篝火远，夜里冷', good: fire < 10 })
    }
    if (type === 'garden') { mult = 0.4 + I.soil[c] * 1.15; notes.push({ label: `土壤肥力 ${Math.round(I.soil[c] * 100)}%，每茬约 ${Math.round(this.cropOf(mult))} 份芋头`, good: I.soil[c] > 0.5 }) }
    if (type === 'trap') {
      const near = this.s.nodes.filter(n => n.type === 'fish' && hyp(n.x - x, n.z - z) < 15)
      mult = clamp(0.35 + near.reduce((a, n) => a + (n.amt / n.max) * 0.4, 0), 0.35, 1.35) * (I.regionAt(x, z) === 'mangrove' ? 1.25 : 1)
      notes.push({ label: `附近 ${near.length} 处鱼群，每天约 ${(T.trapDay * mult * Math.sqrt(this.m('fish'))).toFixed(1)} 份鱼`, good: mult > 0.8 })
    }
    if (type === 'depot') {
      const near = this.s.nodes.filter(n => n.type !== 'boar' && hyp(n.x - x, n.z - z) < 18 && this.regionOpen(n.region)).length
      const nd = this.drops.length ? this.nearestDrop(x, z).d : 99
      notes.push({ label: `18 米内有 ${near} 处资源`, good: near > 12 }, { label: `离最近的卸货点 ${Math.round(nd)} 米`, good: nd > 20 })
    }
    if (type === 'watch' || type === 'beacon') { mult = 0.8 + clamp(y, 0, 11) / 11 * 0.6; notes.push({ label: `海拔 ${y.toFixed(1)} 米，视野 ${Math.round(mult * 100)}%`, good: y > 4 }) }
    if (type === 'well') notes.push({ label: `离篝火 ${Math.round(fire)} 米`, good: fire < 14 })
    if (type === 'mine') { mult = I.regionAt(x, z) === 'mountain' ? 1.15 : 1; const nd = this.drops.length ? this.nearestDrop(x, z).d : 99; notes.push({ label: mult > 1 ? '黑石山的矿最厚，每天多出 15%' : '矿层一般厚', good: mult > 1 }, { label: `运到最近的卸货点 ${Math.round(nd)} 米`, good: nd < 18 }) }
    if (type === 'smelter' || type === 'factory') { const nd = this.nearestDrop(x, z).d; notes.push({ label: `离卸货点 ${Math.round(nd)} 米`, good: nd < 12 }) }
    if (type === 'dock') notes.push({ label: `离篝火 ${Math.round(fire)} 米`, good: fire < 24 })
    if (type === 'seawall') notes.push({ label: this.s.buildings.some(b => b.type === 'seawall') ? '第二道堤，和第一道叠着挡浪' : '第一道堤，挡住打向营地的浪', good: true })
    if (type !== 'mine' && type !== 'dock' && type !== 'seawall' && type !== 'trap') for (const path of I.lava()) if (path.some(p => hyp(p.x - x, p.z - z) < 3.4)) { notes.push({ label: '在熔岩会走的沟里', good: false }); break }
    if (d.storm > 0.2 && type !== 'garden') {
      const expo = this.exposure(x, z)
      notes.push({ label: expo > 1.15 ? '风口上，风暴会吃得很重' : expo < 0.85 ? '背风，风暴损伤较小' : '风吹得到，不算太糟', good: expo < 1 })
      if (y < 1.4 && type !== 'dock' && type !== 'seawall') notes.push({ label: `海拔只有 ${y.toFixed(1)} 米，海啸和台风浪会打上来`, good: false })
      else if (y > 4) notes.push({ label: `海拔 ${y.toFixed(1)} 米，多数海啸够不着`, good: true })
    }
    return { ok: true, why: '', mult, notes }
  }
  /** 一茬能收多少（按一级田算） */
  cropOf(mult: number) { return T.gardenYield * mult * (this.item('seeds') ? 1.3 : 1) * this.m('crop') * ((this.s.flags.ashsoil ?? 0) > this.s.t ? 1.5 : 1) }
  exposure(x: number, z: number) { return 1.28 - this.isl.lee[this.isl.cellOf(x, z)] * 0.85 }
  private nearestOf(type: BuildingId, x: number, z: number) { let m = 1e9; for (const b of this.s.buildings) if (b.type === type) m = Math.min(m, hyp(b.x - x, b.z - z)); return m }
  unlocked(type: BuildingId) { const d = BUILDINGS[type]; return (!d.tech || this.has(d.tech)) && (d.era ?? 0) <= this.era }
  place(type: BuildingId, x: number, z: number, rot = this.restRot(type, x, z)): string | null {
    const d = BUILDINGS[type]
    if (!this.unlocked(type)) return d.tech && !this.has(d.tech) ? '还没学会' : `升格成${ERAS[d.era ?? 0].name}以后才能盖`
    if (d.max && this.s.buildings.filter(b => b.type === type).length >= d.max) return `最多 ${d.max} 座`
    const cost = this.adj(d.cost)
    if (!this.canPay(cost)) return '材料不够'
    const st = this.site(type, x, z)
    if (!st.ok) return st.why
    this.pay(cost)
    this.s.buildings.push({ id: this.s.nextId++, type, x, z, rot, lvl: 1, progress: 0, hp: 100, mult: st.mult, t: 0, store: 0, born: this.day })
    this.syncBuildings()
    this.fx.push({ k: 'sound', id: 'place' })
    return null
  }
  demolish(id: number) {
    const b = this.s.buildings.find(b => b.id === id)
    if (!b || b.type === 'fire') return
    const k = b.progress < 0.02 ? 1 : 0.5
    for (const [r, n] of Object.entries(BUILDINGS[b.type].cost) as [ResId, number][]) this.s.stock[r] += Math.floor(n * k)
    this.removeBuilding(b)
  }
  feast(): string | null {
    if (!this.built('hall').length) return '要先有长桌'
    if ((this.s.flags.feast ?? -99) > this.s.t - 24 * 5) return '上一次聚餐才过去没几天'
    const n = this.alive().length
    if (this.foodTotal() < n * 2.2 + 2) return '食物不够办一桌'
    let need = n * 2
    for (const f of ['meal', 'fruit', 'veg', 'fish', 'meat', 'ration'] as ResId[]) { need -= this.use(f, need); if (need <= 0) break }
    this.s.flags.feast = this.s.t
    for (const p of this.alive()) p.sat = clamp(p.sat + 26, 0, 100)
    this.mood(null, '那顿热闹的聚餐', 8 + this.bestVal('hall', 'joy') * 0.85, 3.5 + (this.here('ning') ? 2 : 0))
    this.s.flags.tension = Math.max(0, this.tension - 14)
    this.say('长桌坐满了。有人唱了一首跑调的歌，所有人都笑了。', 'good', true)
    this.fx.push({ k: 'sound', id: 'good' })
    return null
  }
  toggleRefuge(): string | null {
    const on = !this.s.flags.refuge
    this.s.flags.refuge = on ? (this.item('refuge') ? 1 : 2) : 0
    if (!on) this.s.flags.refuge_until = 0
    for (const p of this.home()) if (!p.expedition) p.task = { k: 'idle' }
    this.say(on ? (this.item('refuge') ? '全员撤往回声洞。' : '全员撤往高处的空地。') : '大家回到营地。', 'plain')
    return null
  }
  private refugeCell = -1
  /** 撤到哪里：清理过的回声洞，或者一块够高、离熔岩远的空地 */
  refugeSpot(): { x: number; z: number } {
    if (this.s.flags.refuge === 1 || (!this.s.flags.refuge && this.item('refuge'))) return this.regionSpot('cave')
    const I = this.isl
    if (this.refugeCell < 0) {
      const f = this.firePos(), cr = I.crater(), lava = I.lava().flat(); let bv = -1e9
      for (let c = 0; c < G * G; c++) {
        if (!I.walk[c]) continue
        const p = I.cellPos(c), d = hyp(p.x - f.x, p.z - f.z), y = I.height(p.x, p.z)
        if (d > 46 || y < 3 || !this.regionOpen(I.regionAt(p.x, p.z)) || I.slope(p.x, p.z) > 0.5 || hyp(p.x - cr.x, p.z - cr.z) < 22 || lava.some(q => hyp(q.x - p.x, q.z - p.z) < 7)) continue
        const v = Math.min(y, 6.5) * 4 - d * 0.35
        if (v > bv) { bv = v; this.refugeCell = c }
      }
      if (this.refugeCell < 0) this.refugeCell = I.nearestWalk(f.x, f.z)
    }
    return I.cellPos(this.refugeCell)
  }

  removeBuilding(b: Building) {
    this.s.buildings = this.s.buildings.filter(x => x !== b)
    this.s.nodes = this.s.nodes.filter(n => n.well !== b.id)
    for (const p of this.s.people) { const t = p.task.k === 'goto' ? p.task.then : p.task; if ('b' in t && t.b === b.id) p.task = { k: 'idle' } }
    this.syncBuildings()
  }
  /** 没有特意转过方向时的朝向：码头和海堤对着海，其余的门朝篝火 */
  restRot(type: BuildingId, x: number, z: number) {
    if (type === 'dock' || type === 'seawall' || type === 'trap') return this.isl.seaward(x, z)
    if (type === 'fire' || type === 'fence' || type === 'garden' || !this.s.buildings.some(b => b.type === 'fire')) return 0
    const f = this.firePos()
    return Math.round(Math.atan2(f.x - x, f.z - z) / (Math.PI / 4)) * (Math.PI / 4)
  }
  /** 围墙在这里要不要断开：门洞、道路、水面、房子和树都让开。模型和通行判断共用 */
  wallGap(x: number, z: number): boolean {
    const I = this.isl, c = I.cellOf(x, z)
    if (I.height(x, z) < 0.12 || I.road.has(c)) return true
    if (this.s.buildings.some(b => b.type !== 'fence' && hyp(b.x - x, b.z - z) < BUILDINGS[b.type].size * 0.5 + 0.55)) return true
    return this.s.nodes.some(n => n.type !== 'fish' && n.type !== 'boar' && n.type !== 'drift' && !n.well && hyp(n.x - x, n.z - z) < 0.75)
  }
  /** 建筑挨了一下。升过级的先塌一层，不会一下子回到平地 */
  damage(b: Building, dmg: number, how: string): 'ok' | 'drop' | 'gone' {
    if (b.type === 'fire') return 'ok'
    b.hp -= dmg
    if (b.hp > 0) return 'ok'
    this.count('ruined'); this.fx.push({ k: 'sound', id: 'crash' })
    const l = this.lv(b)
    if (l >= 2) { this.say(`${this.nameOf(b)}${how}，塌掉了一层`, 'bad', true); b.lvl = l - 1; b.progress = 1; b.hp = 40; this.fixWell(b); this.syncBuildings(); return 'drop' }
    this.say(`${LEVELS[b.type][0].name}${how}，没有了`, 'bad', true)
    this.s.stock.wood += Math.floor((BUILDINGS[b.type].cost.wood ?? 0) * 0.3); this.s.stock.stone += Math.floor((BUILDINGS[b.type].cost.stone ?? 0) * 0.3)
    this.removeBuilding(b)
    return 'gone'
  }
  /** 水井和矿场各自带一个取用点，等级变了就跟着变 */
  fixWell(b: Building) {
    if (b.type !== 'well' && b.type !== 'mine') return
    const s = this.s, w = b.type === 'well', day = w ? this.val(b, 'water') * this.m('water') : this.val(b, 'ore') * b.mult
    let n = s.nodes.find(n => n.well === b.id)
    if (!day) return
    if (!n) { const a = w ? 0.8 : 1.1 + b.rot, r = w ? 1.7 : 2.5; const at = this.isl.cellPos(this.isl.nearestWalk(b.x + Math.sin(a) * r, b.z + Math.cos(a) * r)); n = { id: Math.max(...s.nodes.map(n => n.id)) + 1, type: w ? 'spring' : 'vein', x: b.x, z: b.z, wx: w ? b.x + 1.2 : at.x, wz: w ? b.z + 1.2 : at.z, region: this.isl.regionAt(b.x, b.z), max: 0, regen: 0, amt: day * 0.7, dead: 0, well: b.id }; s.nodes.push(n) }
    n.regen = day; n.max = w ? day + 1 : day * 1.7; n.amt = Math.min(n.amt, n.max)
  }
  /** 建筑或道路变动后重算卸货点、寻路障碍、露天能躺的空地 */
  syncBuildings() {
    const s = this.s, I = this.isl
    this.drops = s.buildings.filter(b => (b.type === 'fire' || b.type === 'depot') && this.lv(b) >= 1).map(b => ({ x: b.x, z: b.z }))
    if (!this.drops.length) this.drops = [{ ...I.center('camp') }]
    I.road.clear()
    for (const r of s.roads) for (let i = 0; i < r.n; i++) I.road.add(r.cells[i])
    I.roadCost = 1 / (T.roadK * Math.sqrt(this.bestVal('garage', 'ride') || 1))
    const cells = new Set<number>()
    for (const b of s.buildings) {
      if (b.type === 'fence' || b.type === 'garden' || b.type === 'trap' || b.type === 'dock' || b.type === 'seawall') continue
      const r = BUILDINGS[b.type].size * (b.type === 'fire' ? 0.2 : 0.42)
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) cells.add(I.cellOf(b.x + i * r, b.z + j * r))
    }
    // 木栅墙和石墙真的会挡路，只能从门洞或大路进出
    const wall = s.buildings.find(b => b.type === 'fence' && this.lv(b) >= 2)
    if (wall) for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2, w = Math.PI * 2 / WALL.gates, q = ((a % w) + w) % w, x = wall.x + Math.cos(a) * WALL.r, z = wall.z + Math.sin(a) * WALL.r
      if (Math.min(q, w - q) * WALL.r > WALL.half + 0.9 && !this.wallGap(x, z)) cells.add(I.cellOf(x, z))
    }
    I.setBlocked(cells)
    // 睡空地：脚朝火、头朝外，一人一格，绕开房子、水和圆木
    const f = this.firePos(), R = this.fireR() + 1.75
    this.ground = []
    for (const r of [R, R + 2.1, R + 4.2]) {
      const n = Math.floor(r * 2 * Math.PI / 1.5)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (r === R ? 0.3 : 0.1), x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r
        if (I.height(x, z) < 0.25 || I.slope(x, z) > 0.5 || !I.walk[I.cellOf(x, z)]) continue
        if (s.buildings.some(b => b.type !== 'fire' && b.type !== 'fence' && hyp(b.x - x, b.z - z) < BUILDINGS[b.type].size * 0.5 + 0.95)) continue
        if (s.nodes.some(q => q.type !== 'fish' && q.type !== 'boar' && !(q.dead > 0) && hyp(q.x - x, q.z - z) < 1.1)) continue
        this.ground.push({ x, z, a })
      }
    }
    if (!this.ground.length) this.ground = [{ x: f.x + 3.5, z: f.z, a: Math.PI / 2 }]
  }
  /** 围着火坐的半径：火塘越大坐得越开 */
  fireR() { return [2.5, 2.5, 2.8, 3.7, 3.9][this.best('fire')] ?? 2.5 }

  // ───────────────────────── 主循环 ─────────────────────────
  /** 推进 hours 小时。事件弹出或游戏结束时提前停下，返回实际推进量。 */
  advance(hours: number): number {
    let done = 0
    while (done < hours - 1e-9 && !this.s.over && !this.s.event && !this.s.strike) { this.step(); done += STEP }
    return done
  }
  /** 灾害临头时模拟停住，表现层播完动画再来结算；没有画面的机器人直接调用 */
  resolveStrike() { return resolveStrike(this) }
  step() {
    const s = this.s
    s.t += STEP
    for (const p of s.people) if (p.alive) this.stepPerson(p, STEP)
    const h = Math.floor(s.t)
    if (h !== this.hourMark) { this.hourMark = h; this.onHour(h % 24) }
    if (!s.over) {
      if (!this.alive().length) { s.over = 'lose'; this.say('岛上再也没有人说话了。', 'bad') }
      else if (s.mode === 'sixty' && s.t >= (DAYS - 1) * 24 + SHIP_HOUR) { s.over = 'win'; this.say('汽笛响了。船来了。', 'good') }
      else if (!s.event && s.dooms.length && s.t >= s.dooms[0].t) { s.strike = s.dooms.shift()!; this.fx.push({ k: 'strike', id: s.strike.id, sev: s.strike.sev }) }
    }
  }

  private onHour(h: number) {
    const s = this.s, w = this.wx
    // 篝火
    const burn = FIRES[s.policies.fire].burn * (1 + w.rain * 0.45) * (this.phase === 'rain' ? 1.1 : 1) * this.bestVal('fire', 'burn') * (1 + Math.max(0, this.alive().length - 6) * 0.04)
    const was = s.fireOut
    if (s.stock.wood >= burn) { this.use('wood', burn); s.fireOut = false } else { s.stock.wood = 0; s.fireOut = true }
    if (s.fireOut && !was) this.say('柴烧完了，火灭了。', 'bad', true)
    if (this.weatherId === 'typhoon' && !s.fireOut) s.fireOut = true
    // 食物腐坏：囤得越多坏得越多
    const phaseSpoil = this.phase === 'rain' ? 1.35 : this.phase === 'dry' ? 1.25 : 1
    const keep = Math.min(1, ...this.built('depot').map(b => this.val(b, 'keep'))) * this.m('spoil')
    for (const f of FOODS) {
      const lost = s.stock[f] * (T.spoil[f] / 24) * phaseSpoil * keep * (this.weatherId === 'heat' ? 1.3 : 1)
      s.stock[f] -= lost; s.report.spoiled += lost; this.count('spoiled', lost)
    }
    // 集雨、水井、鱼笼、芋田
    for (const b of s.buildings) {
      if (!this.lv(b)) continue
      if (b.type === 'collector') { const n = (T.collector * w.rain + (w.rain ? 0 : T.dew * (this.phase === 'dry' ? 0.3 : 1))) * this.val(b, 'rain') * this.m('water') * (this.ashy ? 0.4 : 1); s.stock.water = Math.min(this.capOf('water'), s.stock.water + n); s.report.gained.water = (s.report.gained.water ?? 0) + n }
      if (b.type === 'trap') {
        if (!this.stormy) b.store = Math.min(30, b.store + (T.trapDay / 24) * b.mult * this.landK * this.val(b, 'fish') * Math.sqrt(this.m('fish')))
        if (h === 6 && b.store >= 1) { this.gain('fish', Math.floor(b.store), b.x, b.z); b.store %= 1 }
      }
      if (b.type === 'garden' && b.t < 1) {
        b.store = Math.max(0, b.store - 0.35 / 24)
        const glass = this.lv(b) >= 3, season = (this.phase === 'dry' ? (this.has('irrigation') || glass ? 1 : this.built('well').length ? 0.95 : 0.6) : this.phase === 'rain' ? 1.15 : 1) * (this.ashy && !glass ? 0.35 : 1)
        b.t = Math.min(1, b.t + (1 / (T.gardenDays * 24)) * season * (0.4 + 0.6 * Math.min(1, b.store * 1.6)))
      }
    }
    // 风暴损伤
    if (this.stormy) this.stormHour()
    // 灵感：人多总会聊出点什么
    if (h >= 7 && h < 22) this.addInsight(T.insightPassive * Math.sqrt(this.alive().length / 5))
    for (const p of this.alive()) this.hourPerson(p, h)
    this.checkEureka()
    this.checkGoals()
    if (s.voyage) hourlyVoyage(this)
    hourlyDooms(this)
    this.stepPlan()
    if (!s.flags.refuge && s.flags.refuge_at && s.t >= s.flags.refuge_at) { this.toggleRefuge(); s.flags.refuge_at = 0 }
    if (s.flags.refuge && s.flags.refuge_until && s.t > s.flags.refuge_until && !this.stormy) this.toggleRefuge()
    if (h === 2) { if (!nightFoes(this)) this.nightRaid() }
    if (h === 5) this.dawn()
    if (h === 7 && s.mode === 'endless' && this.day % DAYS === 0 && !s.event) fireEvent(this, 'ship')
    if (h === 9 && !s.event && !s.strike) visitIfLate(this)
    if (h === 8 && !s.event && !s.strike) tryDailyEvent(this)
    if (h === 0) { s.nodes.forEach(n => { if (n.type === 'drift' && n.dead > 0) n.dead-- }) }
  }

  private stormHour() {
    const s = this.s, ty = this.weatherId === 'typhoon'
    let sea = 1; for (const b of s.buildings) if (b.type === 'seawall') sea *= 1 - this.val(b, 'dam') * 0.8
    for (const b of [...s.buildings]) {
      if (!BUILDINGS[b.type].storm) continue
      const l = this.lv(b), low = this.isl.height(b.x, b.z) < 0.9 && !['trap', 'dock', 'seawall'].includes(b.type)
      if (low && ty) s.counters.flooded = 1
      const dmg = (ty ? T.typhoonDmg : T.stormDmg) * (l ? attr(b.type, l, 'storm') : 0.8) * this.exposure(b.x, b.z) * (low ? 1 + 0.5 * sea : 1) * this.m('storm') * (1 + this.cycle * 0.12) * (this.has('reinforce') ? 0.55 : 1) * (s.flags['zhou_' + b.id] ? 0.8 : 1) * (0.8 + rand(s) * 0.4) * (s.difficulty === 'easy' ? 0.75 : 1)
      const inside = b.hp <= dmg ? this.home().filter(p => hyp(p.x - b.x, p.z - b.z) < BUILDINGS[b.type].size) : []
      if (this.damage(b, dmg, `被${ty ? '台风' : '风暴'}吹垮了`) !== 'ok') for (const p of inside) if (chance(s, 0.35)) this.ail(p, 'injury', range(s, 25, 50))
    }
    if (chance(s, ty ? 0.7 : 0.35)) this.fx.push({ k: 'thunder' })
  }

  /** 野兽夜袭：来不来看运气和囤了多少吃的，挡不挡得住看守备 */
  private nightRaid() {
    const s = this.s
    if (this.day < T.raidFrom || this.stormy || s.strike) return
    let p = 0.07 + Math.min(0.2, this.foodTotal() / 600)
    p *= (s.fireOut ? 1.8 : s.policies.fire ? 0.6 : 1) * this.m('raid') * Math.sqrt(this.harm)
    if (!chance(s, Math.min(0.55, p))) return
    this.count('boar_seen'); this.count('raids')
    const atk = (range(s, 9, 18) + Math.min(this.day, 90) * T.threat + this.cycle * 7) * Math.sqrt(this.m('raid')) * (s.difficulty === 'easy' ? 0.8 : s.difficulty === 'hard' ? 1.15 : 1)
    const def = this.guardSum(), gap = clamp((atk - def) / atk, 0, 1), watcher = this.alive().find(p => p.watching)
    this.fx.push({ k: 'raid', who: 'beast', n: Math.round(clamp(atk / 9, 2, 6)), won: gap === 0 }, { k: 'sound', id: 'raid' })
    if (gap === 0) {
      const m = this.has('spear') ? 4 : 0; if (m) this.gain('meat', m)
      this.say(`半夜有野兽来撞营地，守住了（守备 ${Math.round(def)}，来势 ${Math.round(atk)}）${m ? `，还留下了 ${m} 份肉` : ''}`, 'good', true)
      return
    }
    const k = 0.1 + gap * 0.4
    let lost = 0
    for (const f of ['fruit', 'fish', 'meat', 'veg', 'meal'] as ResId[]) { const n = s.stock[f] * k; s.stock[f] -= n; lost += n }
    this.say(`半夜有野兽闯进营地，拖走了 ${Math.round(lost)} 份食物（守备 ${Math.round(def)}，来势 ${Math.round(atk)}）${s.fireOut ? '。火灭着，没人看见它们是什么时候来的' : ''}`, 'bad', true)
    if (chance(s, gap * 0.5)) { const v = watcher ?? pick(s, this.home().filter(p => p.id !== 'man')); if (v) this.ail(v, 'injury', range(s, 20, 42)) }
  }

  /** 清晨 5 点：结算昨天、更新生态、翻到新的一天 */
  private dawn() {
    const s = this.s, ph = this.phase
    // 劳累：赶工是借来的时间。短冲划算，连着赶就要还
    s.flags.strain = clamp(this.strain + HOURS[s.policies.hours].strain, 0, T.strainMax)
    const fruitK = (ph === 'rain' ? 1.3 : ph === 'dry' ? 0.55 : 1) * (this.ashy ? 0.2 : 1)
    for (const n of s.nodes) {
      const d = NODES[n.type]
      if (n.type === 'fish') n.amt = clamp(n.amt + T.fishR * (this.has('aqua') ? 1.4 : 1) * n.amt * (1 - n.amt / n.max) + 0.25, 0.5, n.max)
      else if (n.type === 'boar') n.amt = clamp(n.amt + 0.22 * n.amt * (1 - n.amt / n.max) + 0.1, 0.5, n.max)
      else if (n.type === 'spring') n.amt = Math.min(n.max, n.amt + n.regen * (ph === 'dry' ? (n.well ? 0.95 : 0.38) : 1))
      else if (d.respawn) {
        if (n.amt < 0.5 && n.dead <= 0) n.dead = d.respawn
        if (n.type === 'tree' && n.dead > 0) n.dead--
        if (n.dead <= 0 && n.amt < 0.5) { n.amt = n.max; this.fx.push({ k: 'node', id: n.id }) }
      } else if (n.amt < n.max) n.amt = Math.min(n.max, n.amt + n.regen * (n.type === 'palm' || n.type === 'bush' ? fruitK : 1))
    }
    for (const b of s.buildings) if (this.lv(b) && b.type !== 'fire') b.hp = Math.max(b.hp - T.wear * this.val(b, 'storm'), 20)
    dailyPosts(this); dailyRival(this); this.dailyTension()
    if (s.mode === 'endless') this.extend()
    for (let i = 0; i < s.trail.length; i++) if (s.trail[i]) s.trail[i] = Math.floor(s.trail[i] * 0.965)
    if (this.day % 4 === 0) this.isl.refresh()
    // 昨天有风暴，今天没有：算挺过一场
    const y = s.weather[this.day - 2]?.id
    if ((y === 'storm' || y === 'typhoon') && !this.stormy) {
      this.count('storms')
      this.say(y === 'typhoon' ? '台风过去了。天亮得很慢，但是亮了。' : '风暴停了。沙滩上冲来不少木头。', 'good')
      for (const n of s.nodes) if (n.type === 'drift') { n.dead = 0; n.amt = n.max; this.fx.push({ k: 'node', id: n.id }) }
      for (const n of s.nodes) if (n.type === 'scrap' && n.region === 'wreck') n.amt = Math.min(n.max, n.amt + 1.5)
      if (s.flags.refuge && !this.nextStormSoon() && !s.flags.refuge_until) this.toggleRefuge()
    }
    const live = this.alive()
    s.history.push({ d: this.day, food: +this.foodDays().toFixed(1), water: +this.waterDays().toFixed(1), mor: Math.round(avg(live, p => p.mor)), hp: Math.round(avg(live, p => p.hp)), n: live.length })
    s.report.day = this.day - 1
    s.lastReport = s.report
    s.report = { day: this.day, gained: {}, used: {}, spoiled: 0, notes: [] }
    for (const p of live) p.eaten = 0
    if ((this.day - 1) % PHASE_LEN === 0 && this.day > 1) { this.fx.push({ k: 'phase', id: this.phase }); this.say(`${PHASES[this.phase].name}——${PHASES[this.phase].sub}`, 'story') }
    if (this.phase === 'dry') this.count('dry_seen')
    if (s.policies.watch) this.pickWatcher(); else for (const p of live) p.watching = false
    this.revealForecast()
    this.fx.push({ k: 'day', day: this.day })
  }
  private nextStormSoon() { const w = this.s.weather; return [this.day - 1, this.day].some(i => w[i] && (w[i].id === 'storm' || w[i].id === 'typhoon')) }
  private pickWatcher() {
    const live = this.alive()
    for (const p of live) p.watching = false
    const c = live.filter(p => !this.bedridden(p) && !this.s.voyage?.crew.includes(p.id) && !p.expedition && p.id !== 'man').sort((a, b) => (b.id === 'ya' ? 200 : b.eng) - (a.id === 'ya' ? 200 : a.eng))
    if (c[0]) c[0].watching = true
  }
  /** 人挤人就容易起争端。议事会、长桌、立约能压下去 */
  private dailyTension() {
    const s = this.s, live = this.alive(), mor = avg(live, p => p.mor)
    let d = (this.crowd() * 2.6 + Math.max(0, live.length - 6) * 0.45 + (mor < 42 ? 3 : 0) + (this.foodDays() < 1.5 ? 2 : 0)) * this.m('tension') * (this.has('council') ? 0.6 : 1)
    d -= 1.6 + (this.built('hall').length ? 1.2 : 0) + (mor > 65 ? 1.2 : 0) + (this.here('lin') ? 0.4 : 0)
    s.flags.tension = clamp(this.tension + d, 0, 100)
    s.counters.pop = Math.max(s.counters.pop ?? 0, live.length)
  }
  /** 无尽模式：提前把下一轮的季节、天气和灾害接在后面 */
  extend() {
    const s = this.s
    while (s.weather.length < this.day + 45) {
      const c = Math.round(s.weather.length / DAYS)
      const next = shuffle(s, ['rain', 'dry', 'typhoon', 'mild'] as PhaseId[])
      if (next[0] === 'typhoon') next.reverse()
      s.phases.push(...next)
      s.weather.push(...makeWeather(s, c))
      scheduleDooms(s, c, this.mc)
    }
  }
  forecastRange() { return 1 + (this.has('weatherlore') ? 1 : 0) + this.bestVal('watch', 'see') + (this.item('summit') ? 2 : 0) + (this.item('radio') ? 1 : 0) }
  revealForecast() {
    const s = this.s, d = this.day - 1, n = this.forecastRange()
    for (let i = 0; i <= Math.min(s.weather.length - 1, d + n); i++) s.weather[i].seen = true
    if (this.item('chart')) for (const w of s.weather) if (w.id === 'storm' || w.id === 'typhoon') w.seen = true
    if (this.item('chart') && s.mode === 'endless') s.weather.forEach((w, i) => { if (i > d + 60 && i > d + n) w.seen = false })
  }

  private checkEureka() {
    const s = this.s
    for (const id of TECH_IDS) {
      if (s.eureka.includes(id) || this.has(id)) continue
      const [k, n] = TECHS[id].ek
      if ((s.counters[k] ?? 0) >= n) {
        s.eureka.push(id)
        this.say(`顿悟！${TECHS[id].eureka}——「${TECHS[id].name}」所需灵感减半`, 'good', true)
        this.fx.push({ k: 'sound', id: 'eureka' })
        this.addInsight(0)
      }
    }
    if (s.nodes.some(n => n.type === 'fish' && n.amt < n.max * 0.4)) s.counters.fish_low = 1
    if (this.alive().some(p => p.mor < 35)) s.counters.mor_low = 1
    if (s.stock.water < 1) s.counters.dry_seen = 1
    s.counters.built = s.buildings.filter(b => this.lv(b) >= 1).length
    s.counters.roads = s.roads.filter(r => r.n >= r.cells.length).length
    if (s.nodes.some(n => n.type === 'boar' && this.regionOpen(n.region))) s.counters.boar_seen ??= 1
  }
  goalMet(id: string): boolean {
    const n = this.alive().length
    switch (id) {
      case 'g_spring': return this.regionOpen('spring')
      case 'g_beds': return this.beds() >= n
      case 'g_food3': return this.foodDays() >= 3
      case 'g_tech4': return this.s.tech.length >= 5
      case 'g_regions': return Object.keys(this.s.explored).length >= 6
      case 'g_slow': return this.built('trap').length + this.built('garden').length > 0
      case 'g_hut': return this.sturdyBeds() >= n
      case 'g_ration': return this.s.stock.ration >= 20
      case 'g_beacon1': return this.beaconLevel() >= 1
      case 'g_store5': return this.foodDays() >= 5 && this.waterDays() >= 5
      case 'g_repair': return (this.s.counters.typhoon_done ?? 0) > 0 && !(this.s.counters.deaths_typhoon ?? 0)
      case 'g_beacon3': return this.beaconLevel() >= 3
      case 'g_era1': return this.era >= 1
      case 'g_era2': return this.era >= 2
      case 'g_era3': return this.era >= 3
      case 'g_shield': return (this.s.counters.shield ?? 0) > 0
      case 'g_pop12': return n >= 12
      case 'g_tech30': return this.s.tech.length >= 30
    }
    return false
  }
  goalOpen(phase: number) { return phase === 4 ? this.s.mode === 'endless' : phase <= Math.min(3, this.phaseIdx) }
  private checkGoals() {
    const s = this.s
    if (this.day > 45 && s.weather[this.day - 2]?.id === 'typhoon' && this.weatherId !== 'typhoon') s.counters.typhoon_done = 1
    for (const g of s.goals) {
      const d = GOALS.find(x => x.id === g.id)
      if (!d || g.done || !this.goalOpen(d.phase) || !this.goalMet(g.id)) continue
      g.done = true; g.day = this.day
      if (d.insight) this.addInsight(d.insight)
      if (d.mood) this.mood(null, '达成目标', d.mood, 3)
      if (d.res) for (const [r, n] of Object.entries(d.res) as [ResId, number][]) this.gain(r, n)
      this.say(`目标达成：${d.text}（${d.reward}）`, 'good', true)
      this.fx.push({ k: 'goal', id: g.id }, { k: 'sound', id: 'good' })
    }
  }

  // ───────────────────────── 人 ─────────────────────────
  /** 干活效率：技能 × 体力 × 心情 × 伤病 × 特长 */
  eff(p: Person, k: SkillId | null): number {
    let e = k ? 0.76 + 0.13 * this.level(p, k) : 1
    e *= p.eng < 25 ? 0.7 : 1
    e *= p.mor < 35 ? 0.8 : p.mor > 74 ? 1.1 : 1
    let sick = 0
    for (const a of p.ail) sick = Math.max(sick, AILMENTS[a.id].work * a.sev / 100)
    e *= 1 - sick
    if (p.sat < 20 || p.hyd < 20) e *= 0.75
    if (p.id === 'man') e *= 0.85
    if (this.hour > 18.5 && !this.has('electric')) e *= 0.75 // 天黑了，摸着干
    if ((this.s.flags.toolbroke ?? 0) > this.s.t) e *= 0.85
    return e
  }
  /** 心情因素列表。角色面板把它原样摊开，让玩家能从现象推回原因。 */
  moodFactors(p: Person): Factor[] {
    const s = this.s, f: Factor[] = [], add = (label: string, val: number) => { if (Math.abs(val) >= 0.5) f.push({ label, val: Math.round(val) }) }
    add('撑下去的念头', 45)
    add('离家太久', -clamp((this.day - 8) * 0.42, 0, 20))
    add('人太多，住得挤', -Math.min(16, this.crowd() * T.crowdMood))
    if (this.tension > 30) add('营地里的火药味', -(this.tension - 30) * 0.16)
    add('立约与岛的脾气', this.a('addMood'))
    if (this.era) add(['', '村子有了样子', '镇上很热闹', '满街的灯火'][this.era], this.era * 3)
    if (this.has('electric')) add('夜里有电灯', 5)
    if (this.ashy) add('灰一直往下落', -6)
    if (s.flags.spa) add('泡过热泉', 3)
    if (p.sat < 30) add('饿着肚子', -12); else if (p.sat > 65) add('吃得饱', 2)
    if (p.hyd < 30) add('口渴', -12)
    if (p.eng < 25) add('累得抬不起手', -10); else if (p.eng > 70) add('精力充沛', 3)
    add(p.sleptOut ? '昨晚睡在露天' : p.sleepQ > 0.8 ? '睡得很踏实' : '昨晚的铺位', p.sleptOut ? -8 : (p.sleepQ - 0.5) * 24)
    if (s.fireOut) add('没有火的夜晚', -8); else if (s.policies.fire) add('旺旺的火', 5)
    add(`口粮${RATIONS[s.policies.ration].name}`, RATIONS[s.policies.ration].mood)
    add(`${HOURS[s.policies.hours].name}的工时`, HOURS[s.policies.hours].mood)
    if (this.strain > 1.5) add('攒下的劳累', -this.strain * T.strainMood)
    const dom = Math.max(p.diet.fruit, p.diet.fish, p.diet.meat, p.diet.veg)
    if (dom > 0.72) add(`顿顿都是${{ fruit: '野果', fish: '鱼', meat: '肉', veg: '芋头' }[(Object.keys(p.diet) as (keyof Person['diet'])[]).find(k => p.diet[k] === dom)!]}`, -(dom - 0.72) * 45)
    else if (dom < 0.52) add('吃得有花样', 4)
    if (this.built('hall').length && p.id !== 'chen') add(this.best('hall') > 1 ? '会馆里的灯' : '大家围坐的长桌', this.bestVal('hall', 'joy'))
    if ((s.flags.comfort ?? -99) > s.t - 20) add('有人听他说话', 5)
    add('信标的光', this.beaconLevel() * 3)
    if (this.item('honey')) add('野蜂蜜', 4)
    if (this.item('radio')) add('收音机里的人声', 3)
    if (p.id !== 'man' && this.person('man')?.alive) add('小满在', 4)
    const sk = this.sick(p)
    if (sk) add('伤病', -sk * 0.13)
    const w = this.weatherId
    if (w === 'sunny') add('天气好', 1); else if (w === 'storm' || w === 'typhoon') add('外面的风声', -7); else if (w === 'heavy' || w === 'rain') add('下雨', -3); else if (w === 'heat') add('热得发昏', -4)
    if (this.dayInCycle >= 50) add('船就快来了', 6)
    if (this.s.difficulty === 'easy') add('海风很轻', 6)
    for (const m of p.mods) if (m.until > s.t) add(m.label, m.val)
    return f
  }

  private hourPerson(p: Person, h: number) {
    const s = this.s, harm = this.harm * (this.has('medicine') ? 0.65 : 1)
    if (this.atSea(p)) return
    // 心情朝目标值缓慢靠拢（慢变量）
    const target = clamp(this.moodFactors(p).reduce((a, f) => a + f.val, 0), 0, 100)
    const dn = target < p.mor && this.person('lin')?.alive ? 0.8 : 1
    p.mor = clamp(p.mor + (target - p.mor) * T.moraleRate * dn, 0, 100)
    p.mods = p.mods.filter(m => m.until > s.t)
    // 环境致病
    const w = this.wx, out = p.task.k === 'work' || p.task.k === 'explore' || p.task.k === 'goto' || p.task.k === 'build'
    const roof = this.roofed(p)
    if (this.ashy && out && chance(s, 0.006 * harm)) this.ail(p, 'fever', range(s, 20, 38))
    if (w.rain && !roof && (out || p.sleptOut || this.stormy)) if (chance(s, 0.012 * w.rain * harm * (this.has('raincoat') ? 0.35 : 1))) this.ail(p, 'cold', range(s, 22, 45))
    if (this.weatherId === 'heat' && out && h >= 11 && h <= 15 && chance(s, 0.012 * harm * (p.hyd < 35 ? 2.5 : 1))) this.ail(p, 'heatstroke', range(s, 30, 55))
    if (this.stormy && !roof && chance(s, (this.weatherId === 'typhoon' ? 0.05 : 0.016) * harm)) this.ail(p, 'injury', range(s, 25, 55))
    if (out && this.isl.regionAt(p.x, p.z) === 'mangrove' && chance(s, 0.005 * harm)) this.ail(p, 'fever', range(s, 25, 45))
    const cold = p.ail.find(a => a.id === 'cold')
    if (cold && cold.sev > 45 && chance(s, 0.02)) { p.ail = p.ail.filter(a => a !== cold); this.ail(p, 'fever', cold.sev) }
    if (this.phase === 'rain' && p.hp < 65 && chance(s, 0.003 * harm)) this.ail(p, 'fever', range(s, 25, 45))
    // 头顶的想法：把隐藏变量翻译成人话
    if (s.t > p.thoughtUntil && h >= 6 && h < 23 && chance(s, 0.34)) {
      const [t, tone] = thoughtFor(this, p)
      this.think(p, t, tone)
    }
  }
  roofed(p: Person): boolean {
    if (this.s.flags.refuge && p.task.k === 'refuge') return this.s.flags.refuge === 1
    return this.s.buildings.some(b => BUILDINGS[b.type].beds && this.lv(b) >= 1 && hyp(b.x - p.x, b.z - p.z) < BUILDINGS[b.type].size * 0.8 + 0.6)
  }

  private stepPerson(p: Person, dt: number) {
    const s = this.s, h = this.hour, need = this.needOf(p), w = this.wx
    p.px = p.x; p.pz = p.z
    if (s.voyage?.stage === 'sea' && this.atSea(p)) { sailStep(this, p, dt); return }
    const asleep = p.task.k === 'sleep' || p.coma > 0
    // 生理消耗
    p.sat = Math.max(0, p.sat - (asleep ? T.satSleep : T.satAwake) * need * dt)
    p.hyd = Math.max(0, p.hyd - (asleep ? T.hydSleep : T.hydAwake * w.thirst) * need * dt)
    let dh = p.sat > 38 && p.hyd > 38 ? T.regen : 0
    if (asleep || p.job === 'rest') dh += 0.3 * (p.task.k === 'sleep' && p.task.b >= 0 ? 1 : 0.6)
    if (p.sat < 15) dh -= (15 - p.sat) / 15 * 1.5 * this.diff.harm
    if (p.hyd < 15) dh -= (15 - p.hyd) / 15 * 3 * this.diff.harm
    if (p.eng < 5) dh -= 0.4
    const resting = asleep || p.job === 'rest' || this.bedridden(p)
    for (const a of p.ail) {
      const d = AILMENTS[a.id]
      dh -= d.hp * (a.sev / 100) * this.diff.harm
      a.sev = clamp(a.sev + (resting ? d.self - 0.32 : d.self) * dt, 0, 100)
    }
    p.ail = p.ail.filter(a => a.sev > 2)
    p.hp = clamp(p.hp + dh * dt, 0, 100)
    if (p.hp <= 0 && p.coma <= 0) {
      p.coma = this.has('surgery') ? 46 : 22; p.hp = 1; p.expedition = null; p.carry = null
      if (s.voyage?.crew.includes(p.id)) s.voyage = null
      this.layDown(p); const at = this.bedPos(p); p.x = p.px = at.x; p.z = p.pz = at.z; p.face = at.a // 被人背到铺位上
      this.say(`${PEOPLE[p.id].name}昏迷了！必须马上有人照护`, 'bad', true)
      this.fx.push({ k: 'pause', why: 'coma' }, { k: 'sound', id: 'alarm' })
    }
    if (p.coma > 0) {
      // 同伴会一点点喂水喂食；有人照护 + 有床，多半救得回来
      if (p.hyd < 32 && s.stock.water > 0.5) { this.use('water', 0.12 * dt * 18); p.hyd += dt * 6 }
      if (p.sat < 30 && this.foodTotal() > 0.5) { const f = FOODS.find(f => s.stock[f] > 0.3); if (f) { this.use(f, 0.2 * dt * 8); p.sat += dt * 5 } }
      p.coma -= dt
      if (p.hp >= 11) { p.coma = 0; this.say(`${PEOPLE[p.id].name}醒过来了`, 'good', true); this.think(p, '……我睡了多久？', 'plain', 4) }
      else if (p.coma <= 0) { this.die(p); return }
      if (p.task.k !== 'sleep') this.layDown(p)
      return
    }

    // 决定该做什么
    const wake = 6, endH = HOURS[s.policies.hours].end
    const night = h >= 21.6 || h < wake
    if (s.flags.refuge && !p.expedition) { this.doRefuge(p, dt, night); return }
    if (s.voyage && !night && !this.bedridden(p) && sailStep(this, p, dt)) return
    if (night && !p.expedition && !(p.watching && h > 21)) { this.doSleep(p, dt); return }
    if (p.watching && night) { this.goCamp(p, dt, 2.2); p.eng = clamp(p.eng - (p.id === 'ya' ? 0.2 : 0.9) * dt, 0, 100); if (h > 2 && h < wake) p.watching = false; return }
    if (p.task.k === 'sleep' && !this.bedridden(p)) { p.task = { k: 'idle' }; this.nourish(p) }
    if (this.bedridden(p)) { p.expedition = null; this.dropCarry(p); this.doBedrest(p, dt); return }
    // 临界需求：先回来吃喝
    if ((p.hyd < 22 && s.stock.water >= 1) || (p.sat < 16 && this.foodTotal() >= 1 && p.eaten < this.eatCap(p))) {
      if (p.task.k !== 'explore' || p.hyd < 12) { this.returnHome(p, dt); return }
    }
    if (p.expedition) { if (this.doExpedition(p, dt)) return }
    const workTime = h >= 6.3 && h < endH
    if (p.eng < 11 || (p.task.k === 'camp' && p.eng < 30 && workTime && p.job !== 'rest')) { if (p.carry) this.returnHome(p, dt); else { this.goCamp(p, dt, 1.8); p.eng = clamp(p.eng + 1.4 * dt, 0, 100) }; return }
    if (!workTime || p.job === 'rest' || (p.mor < 16 && !p.carry)) {
      if (p.carry) { this.returnHome(p, dt); return }
      this.goCamp(p, dt, p.job === 'rest' ? 2.1 : 1)
      if (p.job === 'rest') p.hours.rest += dt
      p.eng = clamp(p.eng + (p.job === 'rest' ? 3.2 : 0.7) * dt, 0, 100)
      this.selfGrill(p, dt)
      return
    }
    if (this.stormy && !JOBS[p.job].camp) { if (p.carry) this.returnHome(p, dt); else this.takeCover(p, dt); return }
    this.doJob(p, dt)
  }

  private spend(p: Person, heavy: number, dt: number) {
    const over = this.hour > 17.5 ? 1.3 : 1
    p.eng = clamp(p.eng - T.engWork * heavy * over * (p.id === 'zhou' ? 1.12 : 1) * (this.weatherId === 'heat' ? 1.15 : 1) * (this.s.policies.ration === 2 ? 0.92 : 1) * dt, 0, 100)
  }
  walkTo(p: Person, x: number, z: number, dt: number, near = 0.3) { return this.move(p, x, z, dt, near) }
  walkHome(p: Person, dt: number) { this.returnHome(p, dt) }
  /** 走一步，到了返回 true */
  private move(p: Person, x: number, z: number, dt: number, near = 0.25): boolean {
    const dx0 = x - p.x, dz0 = z - p.z
    if (hyp(dx0, dz0) <= near) return true
    const I = this.isl, c = I.cellOf(p.x, p.z), far = hyp(dx0, dz0)
    let tx = x, tz = z
    if (far > 1.7 && !(far < 9 && I.clear(p.x, p.z, x, z))) {
      // 回营地的人先共用「到篝火」这一张寻路场，走近了再各找各的位置
      const f = this.firePos(), near = hyp(x - f.x, z - f.z) < 9 && hyp(p.x - f.x, p.z - f.z) > 12
      const tc = near ? I.nearestWalk(f.x, f.z) : I.nearestWalk(x, z)
      const n1 = I.next(p.x, p.z, tc)
      if (n1) { const n2 = I.next(n1.x, n1.z, tc) ?? n1; tx = (n1.x + n2.x) / 2; tz = (n1.z + n2.z) / 2; if (hyp(tx - p.x, tz - p.z) < 0.4) { tx = n2.x; tz = n2.z } }
    }
    const tr = this.s.trail[c]
    const road = I.road.has(c), hauls = p.job === 'wood' || p.job === 'stone' || p.job === 'salvage' || p.job === 'craft' || p.job === 'make' || !!p.expedition
    let v = T.walk * this.m('walk') * (p.id === 'lei' ? 1.2 : 1) * (road ? T.roadK * (hauls ? this.bestVal('garage', 'ride') || 1 : 1) : 1 + 0.35 * tr / 255) * (p.carry && p.carry.n > 5 ? 0.9 : 1) * (p.eng < 20 ? 0.8 : 1) * (this.wx.rain > 0.8 ? 0.85 : 1)
    if (I.height(p.x, p.z) < 0) v *= 0.75
    const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz) || 1, st = Math.min(v * dt, d)
    p.x += dx / d * st; p.z += dz / d * st
    p.face = Math.atan2(dx, dz)
    this.s.counters.walked = (this.s.counters.walked ?? 0) + st
    if (c !== I.cellOf(p.x, p.z)) this.s.trail[c] = Math.min(255, tr + 5)
    this.spend(p, 0.5, dt)
    return hyp(x - p.x, z - p.z) <= near
  }
  /** 今天还允许吃多少。口粮减半是策略，不是绞刑：真饿到快倒下的人可以多吃一口。 */
  private eatCap(p: Person) { return T.eatCap * this.needOf(p) * Math.max(RATIONS[this.s.policies.ration].mult, p.sat < 20 ? 0.95 : 0) }
  private nourish(p: Person) {
    const s = this.s
    let guard = 0
    while (p.hyd < 80 && s.stock.water >= 1 && guard++ < 6) { this.use('water', 1); p.hyd = Math.min(100, p.hyd + T.drink) }
    const cap = this.eatCap(p)
    const full = s.policies.ration === 2 ? 92 : 80
    guard = 0
    while (p.sat < full && p.eaten < cap && guard++ < 8) {
      const dom = (Object.keys(p.diet) as (keyof Person['diet'])[]).sort((a, b) => p.diet[b] - p.diet[a])[0]
      let f: ResId | null = null
      if (s.stock.meal >= 1 && !(dom === 'fish' && p.diet.fish > 0.6 && s.stock.fruit >= 4 && (s.counters.mix_fish ?? 0) > 0.6)) f = 'meal'
      else if (s.stock.fruit >= 1) f = 'fruit'
      else if (s.stock.meal >= 1) f = 'meal'
      else if (s.stock.ration >= 1 && (p.sat < 52)) f = 'ration'
      else if (p.sat < 24) f = s.stock.veg >= 1 ? 'veg' : s.stock.fish >= 1 ? 'fish' : s.stock.meat >= 1 ? 'meat' : null
      if (!f) break
      this.use(f, 1)
      const v = T.food[f]
      p.sat = Math.min(100, p.sat + v); p.eaten += v
      if (f === 'fruit') p.hyd = Math.min(100, p.hyd + T.fruitHyd)
      if ((f === 'fish' || f === 'meat') && chance(s, 0.14 * this.harm)) this.ail(p, 'poison', range(s, 25, 50))
      // 饮食构成滑动平均
      const k = 0.05 * v / 14
      const mix = f === 'meal' ? { fruit: 0, fish: s.counters.mix_fish ?? 1, meat: s.counters.mix_meat ?? 0, veg: s.counters.mix_veg ?? 0 }
        : f === 'ration' ? { fruit: 0.25, fish: 0.25, meat: 0.25, veg: 0.25 } : { fruit: 0, fish: 0, meat: 0, veg: 0, [f]: 1 } as Person['diet']
      for (const q of ['fruit', 'fish', 'meat', 'veg'] as const) p.diet[q] += (mix[q] - p.diet[q]) * k
    }
  }
  private dropCarry(p: Person) { if (p.carry) { this.gain(p.carry.res, p.carry.n, p.x, p.z); p.carry = null } }
  private returnHome(p: Person, dt: number) {
    const d = this.nearestDrop(p.x, p.z)
    if (this.move(p, d.x, d.z, dt, 2.2)) { this.dropCarry(p); this.nourish(p); p.task = { k: 'idle' } }
    else if (p.task.k !== 'goto') p.task = { k: 'goto', x: d.x, z: d.z, then: { k: 'idle' } }
  }
  /** 围着某处散开站：七个人一圈，再多就站到外圈 */
  private spot(p: Person, cx: number, cz: number, r: number) {
    const live = this.home(), i = Math.max(0, live.indexOf(p)), ring = Math.floor(i / 7), n = Math.min(7, live.length - ring * 7), rr = r + ring * 1.15
    const a = (i % 7) / Math.max(4, n) * Math.PI * 2 + 0.4 + ring * 0.45
    return { x: cx + Math.cos(a) * rr, z: cz + Math.sin(a) * rr }
  }
  private goCamp(p: Person, dt: number, _k: number) {
    const f = this.firePos(), q = this.spot(p, f.x, f.z, this.fireR())
    if (this.move(p, q.x, q.z, dt)) {
      if (p.task.k !== 'camp') { p.task = { k: 'camp' }; this.dropCarry(p); this.nourish(p) }
      p.face = Math.atan2(f.x - p.x, f.z - p.z)
      if (rand(this.s) < 0.01) this.nourish(p)
    } else if (p.task.k !== 'goto') p.task = { k: 'goto', x: q.x, z: q.z, then: { k: 'camp' } }
  }
  /** 没人当厨子时，收工后各自烤点东西吃：慢、浪费，但不至于吃生的 */
  private selfGrill(p: Person, dt: number) {
    const s = this.s
    if (p.task.k !== 'camp' || s.fireOut || this.alive().some(q => q.job === 'cook') || s.stock.meal > this.alive().length * 1.5) return
    const raw = (['fish', 'meat', 'veg'] as ResId[]).find(r => s.stock[r] > 0.2)
    if (!raw) return
    const n = Math.min(s.stock[raw], 0.55 * dt)
    this.use(raw, n); s.stock.meal += n * 0.85; this.mixIn(raw, n)
  }
  private mixIn(raw: ResId, n: number) {
    const c = this.s.counters, k = clamp(n / 14, 0, 1)
    for (const q of ['fish', 'meat', 'veg'] as const) c['mix_' + q] = (c['mix_' + q] ?? (q === 'fish' ? 1 : 0)) * (1 - k) + (q === raw ? k : 0)
  }
  /** 找铺位：挑眼下最舒服的空铺，并记住是第几个，之后谁起来都不会让别人挪位置 */
  private layDown(p: Person) {
    const s = this.s, used = new Map<number, Set<number>>()
    for (const q of s.people) if (q !== p && q.alive && q.task.k === 'sleep') { if (!used.has(q.task.b)) used.set(q.task.b, new Set()); used.get(q.task.b)!.add(q.slot) }
    let best = -1, bq = 0
    if (!((s.flags.outdoors ?? 0) > s.t)) for (const b of s.buildings) {
      const n = this.val(b, 'beds')
      if (!n || b.hp <= 15 || (used.get(b.id)?.size ?? 0) >= n) continue
      if (b.type === 'infirmary' && !this.sick(p) && p.coma <= 0) continue
      const q = this.val(b, 'bedQ') * b.mult + (b.type === 'infirmary' && (this.sick(p) > 20 || p.coma > 0) ? 0.6 : 0)
      if (q > bq) { bq = q; best = b.id }
    }
    const u = used.get(best) ?? new Set<number>()
    let slot = 0; while (u.has(slot)) slot++
    p.slot = slot; p.task = { k: 'sleep', b: best }
  }
  /** 躺下的位置与头的朝向。和渲染用的是同一张床位表，所以人正好在床上 */
  private bedPos(p: Person): { x: number; z: number; a: number; b: Building | undefined } {
    const id = p.task.k === 'sleep' ? p.task.b : -1, b = this.s.buildings.find(b => b.id === id)
    if (!b) return { ...this.ground[p.slot % this.ground.length], b: undefined }
    const q = bedSpot(b.type, this.lv(b), p.slot), c = Math.cos(b.rot), n = Math.sin(b.rot)
    return { x: b.x + q.x * c + q.z * n, z: b.z - q.x * n + q.z * c, a: b.rot + q.a, b }
  }
  /** 走到铺位边上再躺下，位置和朝向一次对齐 */
  private settle(p: Person, dt: number): Building | undefined | null {
    const at = this.bedPos(p)
    if (hyp(at.x - p.x, at.z - p.z) > 0.02 && !this.move(p, at.x, at.z, dt, 0.45)) return null
    p.x = at.x; p.z = at.z; p.face = at.a
    return at.b
  }
  private doSleep(p: Person, dt: number) {
    const s = this.s
    if (p.carry) { this.returnHome(p, dt); return }
    if (p.task.k !== 'sleep') { this.layDown(p); this.nourish(p) }
    const bd = this.settle(p, dt)
    if (bd === null) return
    let q = T.groundQ
    if (bd) q = this.val(bd, 'bedQ') * bd.mult
    if (!s.fireOut) { const f = hyp(this.firePos().x - p.x, this.firePos().z - p.z); if (f < 12) q += s.policies.fire ? 0.12 : 0.07 }
    if (!bd && this.wx.rain) q *= 0.55
    if (this.stormy) q *= 0.8
    p.sleepQ = q; p.sleptOut = !bd
    p.eng = clamp(p.eng + (T.sleepBase + T.sleepQ * q) * (s.policies.ration === 2 ? 1.08 : 1) * (1 - this.strain * T.strainSleep) * dt, 0, 100)
  }
  private doBedrest(p: Person, dt: number) {
    if (p.task.k !== 'sleep') this.layDown(p)
    if (this.settle(p, dt) !== null) { p.eng = clamp(p.eng + 4 * dt, 0, 100); if (rand(this.s) < 0.008) this.nourish(p) }
  }
  /** 躲风暴：分头进最结实的屋子，每人占一个铺位 */
  private takeCover(p: Person, dt: number) {
    const b = this.s.buildings.filter(b => this.val(b, 'beds') && b.hp > 15).sort((a, c) => this.val(a, 'storm') - this.val(c, 'storm'))
    let n = this.home().indexOf(p), t: Building | undefined
    for (const x of b) { const k = this.val(x, 'beds'); if (n < k) { t = x; break } n -= k }
    if (!t) { this.goCamp(p, dt, 1); return }
    const q = bedSpot(t.type, this.lv(t), n), c = Math.cos(t.rot), k = Math.sin(t.rot), x = t.x + q.x * c + q.z * k, z = t.z - q.x * k + q.z * c
    if (this.move(p, x, z, dt, 0.45)) {
      if (p.task.k !== 'camp') { p.task = { k: 'camp' }; this.nourish(p) }
      p.x = x; p.z = z; p.face = t.rot
      p.eng = clamp(p.eng + 1.6 * dt, 0, 100); if (rand(this.s) < 0.01) this.nourish(p)
    } else if (p.task.k !== 'goto') p.task = { k: 'goto', x: t.x, z: t.z, then: { k: 'camp' } }
  }
  /** 有墙有顶的屋子里，外面看不见人 */
  indoors(p: Person): boolean { return this.s.buildings.some(b => this.val(b, 'beds') > 0 && bedInside(b.type, this.lv(b)) && hyp(b.x - p.x, b.z - p.z) < 1.35) }
  private doRefuge(p: Person, dt: number, night: boolean) {
    const c = this.refugeSpot(), q = this.spot(p, c.x, c.z, 1.8), cave = this.s.flags.refuge === 1
    if (p.carry) { this.dropCarry(p) }
    if (!this.move(p, q.x, q.z, dt, 0.5)) { if (p.task.k !== 'goto') p.task = { k: 'goto', x: q.x, z: q.z, then: { k: 'refuge' } }; return }
    if (p.task.k !== 'refuge') { p.task = { k: 'refuge' }; this.nourish(p) }
    if (rand(this.s) < 0.008) this.nourish(p)
    p.eng = clamp(p.eng + (night ? (cave ? 8.5 : 6) : 1.5) * dt, 0, 100)
    if (night) { p.sleepQ = cave ? 0.6 : 0.32; p.sleptOut = !cave }
  }
  private die(p: Person) {
    p.alive = false; p.diedDay = this.day; p.coma = 0
    if (this.s.voyage?.crew.includes(p.id)) this.s.voyage.crew = this.s.voyage.crew.filter(c => c !== p.id)
    p.cause = p.sat < 12 ? '饥饿' : p.hyd < 12 ? '干渴' : p.ail[0] ? AILMENTS[p.ail.sort((a, b) => b.sev - a.sev)[0].id].name : '衰竭'
    const n = PEOPLE[p.id].name
    this.count('deaths'); if (this.weatherId === 'typhoon') this.count('deaths_typhoon')
    this.say(`${n}没能等到船。死因：${p.cause}。`, 'bad', true)
    this.mood(null, `想念${n}`, -20, 7)
    this.fx.push({ k: 'death', who: p.id }, { k: 'pause', why: 'death' }, { k: 'sound', id: 'death' })
  }

  // ───────────────────────── 岗位 ─────────────────────────
  carryCap(res: ResId) {
    const heavy = res === 'wood' || res === 'stone' || res === 'ore' || res === 'scrap'
    return T.carry * (this.has('baskets') ? 1.5 : 1) * (res === 'water' && this.has('pots') ? 1.75 : 1) * (heavy ? this.bestVal('garage', 'haul') || 1 : 1)
  }
  yieldK(p: Person, n: ResNode): number {
    let k = this.landK * (this.has('iron') ? 1.2 : 1) * (this.has('steel') ? 1.25 : 1) * this.m('all') * (1 + this.mastery * 0.02)
    const res = NODES[n.type].res!
    k *= n.type === 'boar' ? this.m('hunt') : this.m(res)
    if (n.type === 'fish') k *= Math.pow(clamp(n.amt / n.max, 0, 1), 0.7) * 1.15 * (this.has('net') ? 1.45 : 1) * (this.wx.rain > 0.8 ? 0.7 : 1) * ((this.s.flags.shark ?? 0) > this.s.t ? 0.5 : 1) * (p.id === 'gu' ? 1.25 : 1)
    if (n.type === 'boar') k *= Math.pow(clamp(n.amt / n.max, 0, 1), 0.6)
    if (n.type === 'tree') k *= this.has('axe') ? 1.45 : 1
    if (n.type === 'rock' || n.type === 'scrap') k *= p.id === 'luo' ? 1.35 : 1
    if (n.type === 'rock') k *= this.has('mining') ? 1.3 : 1
    if (n.type === 'vein' && n.well) k *= 1 + 0.35 * Math.max(0, (this.s.buildings.find(b => b.id === n.well)?.lvl ?? 1) - 1)
    if (n.type === 'herb') k *= this.has('herbal') ? 1.5 : 1
    if (JOBS[p.job].id === 'gather' && p.id === 'su') k *= 1.25
    if (NODES[n.type].job !== 'water') k *= this.has('raincoat') ? Math.max(this.wx.work, 0.92) : this.wx.work
    if (this.s.rival.claim === n.region) k *= 0.5
    if (this.ashy) k *= 0.8
    return k
  }
  jobNodes(job: JobId) { return this.s.nodes.filter(n => NODES[n.type].job === job && this.regionOpen(n.region)) }
  jobOpen(job: JobId): boolean {
    if (job === 'hunt') return this.has('spear') && this.jobNodes('hunt').length > 0
    if (job === 'salvage') return this.jobNodes('salvage').length > 0
    return true
  }
  private pickNode(p: Person): ResNode | null {
    const s = this.s
    const crowd = new Map<number, number>()
    for (const q of s.people) if (q !== p && q.alive) { const t = q.task.k === 'goto' ? q.task.then : q.task; if (t.k === 'work') crowd.set(t.node, (crowd.get(t.node) ?? 0) + 1) }
    const lim: Partial<Record<NodeType, number>> = { rock: 2, fish: 2, spring: 3, boar: 4, scrap: 2, vein: 3 }
    const st = s.stock, n = this.alive().length
    const wantOf = (r: ResId): number => {
      if (p.job === 'stone') {
        if (r === 'ore' && !this.has('mining')) return 0
        if (p.focus === 'stone' || p.focus === 'ore') return r === p.focus ? 1 : 0.02
        // 炉子没开张之前只按需挖一点；开张以后看哪样更缺
        const need = this.built('smelter').length ? 30 : 8
        return r === 'ore' ? clamp(1.5 - st.ore / need * 1.3, 0.05, 1.5) : clamp(1.4 - st.stone / 45, 0.25, 1.4)
      }
      if (p.job !== 'gather') return 1
      if (p.focus !== 'auto') return r === p.focus ? 1 : 0.02
      if (r === 'fruit') return clamp(1.3 - this.foodDays() * 0.16, 0.35, 1.3)
      if (r === 'fiber') return st.fiber < 8 ? 1.0 : st.fiber < 20 ? 0.6 : 0.22
      return st.herb < 3 ? 2.6 : st.herb < n + 3 ? 1.6 : 0.4
    }
    const cells = this.drops.map(d => this.isl.field(this.isl.nearestWalk(d.x, d.z)))
    let best: ResNode | null = null, bv = 0
    for (const nd of s.nodes) {
      const d = NODES[nd.type]
      if (d.job !== p.job || !this.regionOpen(nd.region) || nd.dead > 0 || nd.amt < (nd.type === 'fish' || nd.type === 'boar' ? 1.5 : 0.95)) continue
      if (p.carry && p.carry.res !== d.res) continue
      if ((crowd.get(nd.id) ?? 0) >= (lim[nd.type] ?? 1)) continue
      if (nd.id === p.nodePin) return nd
      const c = this.isl.nearestWalk(nd.wx, nd.wz)
      let home = 1e9
      for (const f of cells) home = Math.min(home, f[c])
      const go = hyp(p.x - nd.wx, p.z - nd.wz) * 1.2
      const cap = this.carryCap(d.res!) - (p.carry?.n ?? 0)
      const amt = Math.min(cap, nd.amt)
      // 一棵树不够装满一趟时，路程要分摊
      const share = clamp(amt / cap, 0.35, 1)
      const time = (go + home * share) / T.walk + amt / (d.rate * this.yieldK(p, nd) + 0.01)
      const v = (amt * wantOf(d.res!)) / time
      if (v > bv) { bv = v; best = nd }
    }
    return best
  }
  private idle(p: Person, dt: number) { p.idleH += dt; this.goCamp(p, dt, 1); if (p.task.k === 'camp') p.eng = clamp(p.eng + 1.2 * dt, 0, 100) }
  private xp(p: Person, k: SkillId, dt: number) {
    const l = this.level(p, k)
    p.xp[k] += dt * (this.has('school') ? 1.3 : 1)
    if (this.level(p, k) > l) { this.say(`${PEOPLE[p.id].name}的${({ gather: '采集', wood: '劳力', fish: '渔猎', craft: '工匠', cook: '炊事', care: '照护', explore: '探索' } as const)[k]}更熟练了（${this.level(p, k)} 级）`, 'good'); this.fx.push({ k: 'pop', text: '技艺提升', x: p.x, z: p.z, tone: 'good' }) }
  }
  private hazard(p: Person, base: number, dt: number) {
    let r = base * dt * this.harm * T.injury * (1 + this.strain * T.strainHurt)
    if (p.eng < 25) r *= 2
    if (this.wx.rain) r *= 1.4
    if (this.hour > 17.5) r *= 1.5
    if (chance(this.s, r)) this.ail(p, 'injury', range(this.s, 24, 58))
  }

  private doJob(p: Person, dt: number) {
    const j = JOBS[p.job]
    if (j.camp) { this.doCampJob(p, dt); return }
    if (!this.jobOpen(p.job)) { this.idle(p, dt); return }
    let t: Task = p.task
    if (t.k === 'goto') t = t.then
    if (t.k !== 'work' || !this.nodeById(t.node) || (this.nodeById(t.node)?.dead ?? 0) > 0) {
      const cap = p.carry ? this.carryCap(p.carry.res) : 1
      if (p.carry && p.carry.n >= cap - 0.05) { this.returnHome(p, dt); return }
      const n = this.pickNode(p)
      if (!n) { if (p.carry) this.returnHome(p, dt); else this.idle(p, dt); return }
      p.task = { k: 'goto', x: n.wx, z: n.wz, then: { k: 'work', node: n.id, job: p.job } }
      p.idleH = 0
      return
    }
    const n = this.nodeById(t.node)
    if (!n || NODES[n.type].job !== p.job) { p.task = { k: 'idle' }; return }
    p.hours[p.job] += dt
    // 预留回家的时间
    const endH = HOURS[this.s.policies.hours].end
    if (p.carry && p.carry.n > 1.5 && this.hour + this.nearestDrop(p.x, p.z).d / T.walk > endH) { this.returnHome(p, dt); return }
    if (!this.move(p, n.wx, n.wz, dt, n.type === 'tree' || n.type === 'palm' || n.type === 'rock' ? 1.1 : 0.9)) return
    p.task = { k: 'work', node: n.id, job: p.job }
    p.face = Math.atan2(n.x - p.x, n.z - p.z)
    const d = NODES[n.type], res = d.res!
    if (n.type === 'spring') p.hyd = Math.min(100, p.hyd + 60 * dt)
    const rate = d.rate * this.yieldK(p, n) * this.eff(p, j.skill)
    const cap = this.carryCap(res)
    const got = Math.min(rate * dt, n.amt, cap - (p.carry?.n ?? 0))
    n.amt -= got
    if (!p.carry) p.carry = { res, n: 0 }
    p.carry.n += got
    this.spend(p, j.heavy, dt)
    if (j.skill) this.xp(p, j.skill, dt)
    this.hazard(p, j.injury * (n.type === 'boar' ? 1 - 0.1 * this.level(p, 'fish') : 1), dt)
    if (n.type === 'boar' && !this.s.counters.boar_seen) this.count('boar_seen')
    const low = n.type === 'fish' || n.type === 'boar' ? 1 : 0.05
    if (p.carry.n >= cap - 0.02) { p.task = { k: 'idle' }; this.returnHome(p, dt) }
    else if (n.amt <= low) {
      if (d.respawn) { n.amt = 0; n.dead = d.respawn }
      this.fx.push({ k: 'node', id: n.id }); p.task = { k: 'idle' }
      if (p.nodePin === n.id) p.nodePin = -1
    }
  }
  nodeById(id: number): ResNode | undefined { const n = this.s.nodes[id]; return n && n.id === id ? n : this.s.nodes.find(n => n.id === id) }

  private doCampJob(p: Person, dt: number) {
    const s = this.s, j = JOBS[p.job], blades = this.has('steel') ? 1.25 : 1
    const to = (b: { x: number; z: number }, r: number, task: Task): boolean => {
      const q = this.spot(p, b.x, b.z, r)
      if (this.move(p, q.x, q.z, dt, 0.4)) { p.task = task; p.face = Math.atan2(b.x - p.x, b.z - p.z); return true }
      if (p.task.k !== 'goto') p.task = { k: 'goto', x: q.x, z: q.z, then: task }
      return false
    }
    const work = (k: SkillId) => { p.hours[p.job] += dt; this.spend(p, j.heavy, dt); this.xp(p, k, dt); p.idleH = 0; if (rand(s) < 0.012) this.nourish(p); return this.eff(p, k) }

    // 工人：炉子缺料就去帮工匠
    if (p.job === 'make') {
      const st = s.stock, k = this.m('make') * (this.has('steam') ? 1.25 : 1) * (p.id === 'wei' ? 1.3 : 1)
      const fac = this.built('factory')[0], fur = this.built('smelter')
      const canMelt = fur.length > 0 && st.ore >= 0.4 && st.wood > 6 && st.ingot < this.capOf('ingot') - 1, canMake = !!fac && st.ingot >= 3 && st.parts < this.capOf('parts') - 1
      if (canMake && (!canMelt || st.parts < 6 || st.ingot > 16 + st.parts)) {
        if (!to(fac, BUILDINGS.factory.size * 0.5 + 0.5, { k: 'make', b: fac.id })) return
        const n = Math.min(st.ingot / 1.5, T.make * this.val(fac, 'make') * k * work('craft') * dt)
        this.use('ingot', n * 1.5); this.produce('parts', n); this.hazard(p, j.injury, dt)
        return
      }
      if (canMelt) {
        const b = fur[s.people.indexOf(p) % fur.length]
        if (!to(b, BUILDINGS.smelter.size * 0.5 + 0.5, { k: 'make', b: b.id })) return
        const n = Math.min(st.ore, T.melt * this.val(b, 'melt') * k * work('craft') * dt)
        this.use('ore', n); this.use('wood', n * T.meltWood); this.produce('ingot', n * 0.62); this.hazard(p, j.injury, dt)
        return
      }
    }
    if (p.job === 'craft' || p.job === 'make') {
      // 修到一半不撒手：不然修到「不算急」就走开，自然老化一天又变急，工匠会在几座房子之间来回跑
      const mine = p.task.k === 'goto' ? p.task.then : p.task, held = mine.k === 'repair' ? s.buildings.find(b => b.id === mine.b) : undefined
      const taken = new Set(s.people.filter(q => q !== p && q.alive && q.job === p.job).map(q => (q.task.k === 'goto' ? q.task.then : q.task)).map(t => (t.k === 'repair' ? t.b : -1)))
      const broken = s.buildings.filter(b => this.lv(b) >= 1 && b.hp < (this.stormy ? 45 : 78) && b.type !== 'fire').sort((a, b) => (taken.has(a.id) ? 1 : 0) - (taken.has(b.id) ? 1 : 0) || a.hp - b.hp)
      const site = s.buildings.filter(b => b.progress < 1).sort((a, b) => (s.flags.rush === b.id ? 1 : 0) - (s.flags.rush === a.id ? 1 : 0) || b.progress - a.progress || a.id - b.id)[0]
      const road = s.roads.find(r => r.n < r.cells.length)
      const urgent = held && held.hp < (site || road ? 82 : 98) ? held : broken.find(b => b.hp < 34 && !taken.has(b.id) && s.stock.wood >= 1)
      const fix = urgent ?? (site || (road && broken[0]?.hp > 55) ? undefined : broken[0])
      if (fix && s.stock.wood >= 0.5) {
        if (!to(fix, BUILDINGS[fix.type].size * 0.6 + 0.4, { k: 'repair', b: fix.id })) return
        const n = Math.min(100 - fix.hp, T.repair * work('craft') * (this.item('toolbox') ? 1.15 : 1) * dt * (this.stormy ? 0.6 : 1))
        fix.hp += n; this.use('wood', n * T.repairWood)
        return
      }
      if (site && !this.stormy) {
        if (!to(site, BUILDINGS[site.type].size * 0.6 + 0.4, { k: 'build', b: site.id })) return
        const hrs = this.hoursOf(site)
        site.progress += (work('craft') * T.buildSpeed * blades * (this.item('toolbox') ? 1.15 : 1) * (this.wx.rain && !this.has('raincoat') ? 0.8 : 1) * dt) / hrs
        this.hazard(p, j.injury, dt)
        if (p.id === 'zhou') s.flags['zhou_' + site.id] = 1
        if (site.progress >= 1) this.finish(site)
        return
      }
      if (road && !this.stormy) {
        while (road.n < road.cells.length && this.isl.road.has(road.cells[road.n])) road.n++
        if (road.n < road.cells.length) {
          const at = this.isl.cellPos(road.cells[road.n])
          if (!this.move(p, at.x + 0.5, at.z + 0.4, dt, 1.1)) { if (p.task.k !== 'goto') p.task = { k: 'goto', x: at.x, z: at.z, then: { k: 'pave', road: road.id } }; return }
          p.task = { k: 'pave', road: road.id }
          const key = 'pave_' + road.id
          s.flags[key] = (s.flags[key] ?? 0) + work('craft') * blades * dt / T.roadHour
          while (s.flags[key] >= 1 && road.n < road.cells.length) { s.flags[key]--; this.isl.road.add(road.cells[road.n]); road.n++ }
        }
        if (road.n >= road.cells.length) {
          this.isl.refresh(); this.count('roads_done')
          this.say(`通往${REGIONS[road.to].name}的路修通了`, 'good', true); this.mood(null, '新修的路', 5, 3); this.fx.push({ k: 'sound', id: 'built' })
        }
        return
      }
      const bench = this.built('bench')[0]
      if (bench) {
        if (!to(bench, 1.6, { k: 'study', b: bench.id })) return
        this.addInsight(T.study * this.val(bench, 'study') * work('craft') * dt)
        return
      }
      this.idle(p, dt); return
    }
    if (p.job === 'cook') {
      const raw = s.stock.fish + s.stock.meat + s.stock.veg, fire = this.firePos(), n = this.alive().length
      if (raw > 0.4 && s.stock.meal < n * 4 && !s.fireOut) {
        if (!to(fire, this.fireR() - 0.8, { k: 'cook' })) return
        const e = work('cook')
        let m = Math.min(raw, T.cookRate * this.bestVal('fire', 'cook') * e * dt)
        for (const r of ['fish', 'meat', 'veg'] as ResId[]) { const u = m * s.stock[r] / raw; this.use(r, u); this.mixIn(r, u) }
        const out = m * T.cookYield * (p.id === 'mei' ? 1.2 : 1)
        s.stock.meal += out; this.use('wood', m * T.cookWood)
        s.report.gained.meal = (s.report.gained.meal ?? 0) + out
        this.hazard(p, j.injury, dt)
        return
      }
      const ripe = this.built('garden').find(b => b.t >= 1)
      const field = ripe ?? this.built('garden').sort((a, b) => a.store - b.store)[0]
      if (ripe || (field && field.store < 0.6 && !this.stormy)) {
        if (!to(field, 1.4, { k: 'tend', b: field.id })) return
        const e = work('gather')
        if (field.t >= 1) { const y = Math.round(this.cropOf(field.mult) * this.val(field, 'crop') * this.landK); this.count('harvests'); this.gain('veg', y, field.x, field.z); this.say(`收了一茬芋头：${y} 份`, 'good'); field.t = 0; field.store = 0.4 }
        else field.store = Math.min(1, field.store + 0.55 * e * dt)
        return
      }
      const rack = this.built('rack')[0]
      if (rack && s.stock.fish + s.stock.meat > 1 && s.stock.wood > 3) {
        if (!to(rack, 1.4, { k: 'smoke', b: rack.id })) return
        const r: ResId = s.stock.fish > s.stock.meat ? 'fish' : 'meat'
        const m = Math.min(s.stock[r], T.smokeRate * this.val(rack, 'smoke') * work('cook') * dt)
        this.use(r, m); this.use('wood', m * 0.18); s.stock.ration += m * T.smokeYield
        s.report.gained.ration = (s.report.gained.ration ?? 0) + m * T.smokeYield
        return
      }
      this.idle(p, dt); return
    }
    if (p.job === 'care') {
      const sick = this.alive().filter(q => q.coma > 0 || this.sick(q) > 8 || q.hp < 45).sort((a, b) => (b.coma - a.coma) || (this.sick(b) + 100 - b.hp) - (this.sick(a) + 100 - a.hp))
      const near = sick.find(q => q === p || q.task.k === 'sleep' || q.task.k === 'camp' || hyp(q.x - this.firePos().x, q.z - this.firePos().z) < 14)
      if (near) {
        if (near !== p && !this.move(p, near.x, near.z, dt, 1.3)) { if (p.task.k !== 'goto') p.task = { k: 'goto', x: near.x, z: near.z, then: { k: 'heal', who: near.id } }; return }
        p.task = { k: 'heal', who: near.id }; p.face = Math.atan2(near.x - p.x, near.z - p.z)
        const e = work('care') * (this.has('herbal') ? 1.5 : 1) * (this.bestVal('infirmary', 'heal') || 1) * this.m('heal')
        const a = [...near.ail].sort((x, y) => y.sev - x.sev)[0]
        near.hp = clamp(near.hp + 1.1 * e * dt, 0, 100)
        if (a) {
          const herb = s.stock.herb > 0.05
          const n = Math.min(a.sev, T.healRate * e * (herb ? 1 : 0.4) * (p.id === 'tang' && a.id === 'injury' ? 1.4 : 1) * dt / AILMENTS[a.id].treat)
          a.sev -= n; if (herb) this.use('herb', n / T.herbPerSev)
          if (a.sev <= 3) { near.ail = near.ail.filter(x => x !== a); this.count('healed'); this.say(`${PEOPLE[near.id].name}的${AILMENTS[a.id].name}好了`, 'good', true); this.think(near, '好多了，谢谢。', 'good') }
        }
        return
      }
      const f = this.firePos()
      if (!to(f, this.fireR() + 0.1, { k: 'comfort' })) return
      work('care'); p.eng = clamp(p.eng + 1.4 * dt, 0, 100); s.flags.comfort = s.t
      return
    }
    this.idle(p, dt)
  }
  private produce(r: ResId, n: number) { const s = this.s; s.stock[r] = Math.min(this.capOf(r), s.stock[r] + n); s.report.gained[r] = (s.report.gained[r] ?? 0) + n; this.count('got_' + r, n) }
  private finish(b: Building) {
    b.progress = 1; b.hp = 100
    this.say(b.type === 'beacon' ? ['信标的石台砌好了', '信标的木塔立起来了', '透镜转动起来。隔着整片海都看得见这束光'][b.lvl - 1] : b.lvl > 1 ? `${LEVELS[b.type][b.lvl - 2].name}升成了${this.nameOf(b)}` : `${this.nameOf(b)}建好了`, 'good', true)
    if (b.type === 'beacon') this.mood(null, '信标又高了一截', 8, 3)
    this.fixWell(b)
    this.syncBuildings(); this.revealForecast()
    this.fx.push({ k: 'built', b: b.id }, { k: 'sound', id: 'built' })
    if (b.type === 'fire' && b.lvl > 1) {
      this.say(`这里不再只是个${ERAS[b.lvl - 2].name}了。从今天起，它是${ERAS[b.lvl - 1].name}。${ERAS[b.lvl - 1].line}`, 'story')
      this.mood(null, `成了${ERAS[b.lvl - 1].name}`, 12, 5)
      this.s.flags['era_' + (b.lvl - 1)] = this.day
      this.fx.push({ k: 'era', n: b.lvl - 1 }, { k: 'sound', id: 'era' })
      if (!this.s.event) fireEvent(this, 'charter')
      else this.s.queue.push({ id: 'charter', day: this.day + 1 })
    }
  }

  // ───────────────────────── 探索 ─────────────────────────
  /** 返回 true 表示这一步已被远征占用 */
  private doExpedition(p: Person, dt: number): boolean {
    const id = p.expedition!, s = this.s
    const lv = this.canExplore(id)
    if (!lv) { p.expedition = null; p.task = { k: 'idle' }; return false }
    const key = `exp_${id}${lv}`, started = p.task.k === 'explore' || (p.task.k === 'goto' && p.task.then.k === 'explore')
    if (!started && (this.hour > 13 || this.hour < 5.8 || this.stormy)) return false // 等天亮再走，先干原来的活
    if (this.stormy) { p.task = { k: 'idle' }; return false }
    if (p.carry) { this.returnHome(p, dt); return true }
    const c = this.regionSpot(id)
    const q = this.spot(p, c.x, c.z, 1.6), at = this.isl.cellPos(this.isl.nearestWalk(q.x, q.z))
    if (!started) {
      this.nourish(p)
      // 行囊：出远门要带走一份水和口粮，探索不是白给的
      this.use('water', T.explorePack); let need = T.explorePack
      for (const f of ['ration', 'fruit', 'meal'] as ResId[]) { need -= this.use(f, need); if (need <= 0) break }
      p.task = { k: 'goto', x: at.x, z: at.z, then: { k: 'explore', region: id } }
    }
    if (!this.move(p, at.x, at.z, dt, 0.8)) return true
    if (p.task.k !== 'explore') { p.task = { k: 'explore', region: id }; if (this.isl.inPond(p.x, p.z, 4)) p.hyd = 100 }
    p.hours.explore += dt
    this.spend(p, 0.95, dt); this.xp(p, 'explore', dt * 1.6)
    s.flags[key] = (s.flags[key] ?? 0) + (this.eff(p, 'explore') * dt) / this.exploreInfo(id, p).stay
    p.explored = Math.min(1, s.flags[key])
    if (s.flags[key] >= 1) this.discover(id, lv, p)
    return true
  }
  private discover(id: RegionId, lv: 1 | 2, by: Person) {
    const s = this.s, r = REGIONS[id], d = lv === 2 ? r.deep! : r
    const crew = this.alive().filter(p => p.expedition === id)
    const risk = this.exploreInfo(id, by).risk
    s.explored[id] = lv
    this.count('reg_' + id); if (id === 'jungle') this.count('boar_seen')
    const c = this.regionSpot(id), got: Discovery = { lv, by: by.id, loot: [], insight: Math.round(d.insight * T.exploreInsight * this.m('loot') * this.insightK()), item: d.item, findLoot: [], more: '', hurt: '' }
    for (const [res, n] of Object.entries(d.loot) as [ResId, number][]) { const k = Math.round(n * this.diff.yield * this.m('loot')); this.gain(res, k, c.x, c.z); got.loot.push([res, k]) }
    this.addInsight(d.insight * T.exploreInsight * this.m('loot'))
    this.say(`${PEOPLE[by.id].name}${lv === 2 ? `完成了「${r.deep!.title}」` : `探明了「${r.name}」`}。${lv === 2 ? r.deep!.text : r.found}`, 'story')
    this.fx.push({ k: 'toast', text: lv === 2 ? `${r.name}：${r.deep!.title}` : `探明「${r.name}」`, tone: 'story' })
    if (d.item) this.addItem(d.item)
    if (lv === 2) this.addDiary(r.deep!.diary)
    this.mood(null, lv === 2 ? '岛上又多了一个故事' : '发现了新地方', 5, 3)
    for (const p of crew) { p.expedition = null; p.explored = 0; p.task = { k: 'idle' } }
    if (chance(s, risk)) { const p = pick(s, crew.length ? crew : [by]); this.ail(p, chance(s, 0.75) ? 'injury' : 'fever', range(s, 28, 60)); got.hurt = p.id }
    this.refreshMods(); this.refugeCell = -1
    if (lv === 1) this.uncover(id, crew.length ? crew : [by], got)
    this.fx.push({ k: 'explored', region: id, got }, { k: 'sound', id: 'discover' })
    if (id === 'haven') { if (!s.rival.met) { s.rival.met = true; if (!s.event) fireEvent(this, 'cove_meet'); else s.queue.push({ id: 'cove_meet', day: this.day + 1 }) } }
    s.flags['disc_t'] = s.t; s.flags['disc_' + id] = lv
  }

  /** 每处地方都藏着一样意外的东西，开局洗牌决定 */
  private uncover(id: RegionId, crew: Person[], got: Discovery) {
    const s = this.s, f = FINDS[s.finds[id] ?? '']
    if (!f) return
    const c = this.regionSpot(id)
    got.find = f.id
    for (const [r, n] of Object.entries(f.loot ?? {}) as [ResId, number][]) { const k = Math.round(n * this.diff.yield * this.m('loot')); this.gain(r, k); got.findLoot.push([r, k]) }
    let more = ''
    if (f.id === 'mural') this.addInsight(12)
    if (f.id === 'blueprint') { const t = shuffle(s, TECH_IDS.filter(t => !this.has(t) && !s.eureka.includes(t) && TECHS[t].col >= 1 && TECHS[t].col <= 3))[0]; if (t) { s.eureka.push(t); more = `「${TECHS[t].name}」所需灵感减半。` } }
    if (f.id === 'hotspring') { s.flags.spa = 1; for (const p of this.alive()) p.eng = Math.min(100, p.eng + 35) }
    if (f.id === 'den') { const p = pick(s, crew); this.ail(p, 'injury', range(s, 22, 44)); got.hurt ||= p.id }
    if (f.id === 'marker') { const d = s.dooms[0]; if (d) { d.known = 2; more = `簿子最后一页圈着一个日子：第 ${Math.floor(d.t / 24) + 1} 天。` } }
    if (f.id === 'lode' || f.id === 'orchard') this.isl.addNodes(s, s.nodes, f.id === 'lode' ? 'vein' : 'bush', id, f.id === 'lode' ? 1 : 3)
    this.say(`${f.name}：${f.text}${more}`, 'story')
    got.more = more
    s.flags['find_' + id] = 1
    this.fx.push({ k: 'pop', text: f.name, x: c.x, z: c.z, tone: 'story' })
  }

  // ───────────────────────── 事件 ─────────────────────────
  choose(i: number): string {
    const ev = this.s.event
    if (!ev) return ''
    const d = EVENTS[ev.id], ctx = { g: this as Game, who: ev.who.map(w => this.person(w)!).filter(Boolean), data: ev.data }
    const c = d.choices(ctx)[i]
    if (!c || (c.need && !c.need())) return ''
    this.s.event = null
    this.s.eventLog[ev.id] = this.day
    const out = c.run()
    if (out) this.say(out, 'story')
    return out
  }
  /** weak：刚从海里捞上来的样子；从石湾搬来的人不用养 */
  joinPerson(id: string, weak = true) {
    const s = this.s
    s.reserve = s.reserve.filter(r => r !== id)
    s.rival.folk = s.rival.folk.filter(r => r !== id)
    const c = this.firePos(), a = rand(s) * 6.28
    const p = newPerson(id, c.x + Math.cos(a) * 5, c.z + Math.sin(a) * 5, this.day)
    if (weak) { p.sat = 40; p.hyd = 35; p.eng = 40; p.hp = 55 }
    s.people.push(p)
    s.counters.pop = Math.max(s.counters.pop ?? 0, this.alive().length)
    return p
  }
  /** 又来了一个人：先从没上岛的老面孔里挑，挑完了就随机生成 */
  newcomer(): string {
    const s = this.s
    if (s.reserve.length && chance(s, 0.6)) return pick(s, s.reserve)
    const d = makeDrifter(() => rand(s), n => Object.values(PEOPLE).some(p => p.name === n))
    s.cast.push(d); PEOPLE[d.id] = d
    return d.id
  }
  leave(id: string) {
    const p = this.person(id)
    if (!p) return
    if (this.s.voyage?.crew.includes(id)) this.s.voyage = null
    this.s.people = this.s.people.filter(q => q !== p)
  }
  /** 按需随机挑几个活着的人（事件用） */
  pickPeople(n: number, f: (p: Person) => boolean = () => true): Person[] {
    const pool = this.home().filter(p => p.coma <= 0 && f(p)), out: Person[] = []
    while (out.length < n && pool.length) out.push(pool.splice(irange(this.s, 0, pool.length - 1), 1)[0])
    return out
  }
}

/** 三条脾气：至少一条好的，互相矛盾的不同时出现 */
export function drawTraits(h: { rng: number }): string[] {
  for (;;) {
    const t = shuffle(h, Object.keys(TRAITS)).slice(0, 3)
    if (TRAIT_CLASH.some(([a, b]) => t.includes(a) && t.includes(b)) || !t.some(x => TRAITS[x].tag !== 'bad')) continue
    return t
  }
}
function drawFinds(s: State): State['finds'] {
  const pool = shuffle(s, Object.keys(FINDS)), out: State['finds'] = {}
  for (const r of REGION_IDS) if (r !== 'camp' && r !== 'haven') out[r] = pool.pop()
  return out
}

/** 旧存档：补上后来才有的东西，已经走过的日子一概不动 */
export function migrate(s: State): State {
  if (s.v >= 2) return s
  const day = Math.floor(s.t / 24) + 1
  s.v = 2; s.mode = 'sixty'; s.traits = []; s.charters = []; s.dooms = []; s.strike = null; s.lastStrike = null
  s.roads = []; s.outposts = {}; s.voyage = null; s.sailed = {}; s.cast = []
  s.rival = newRival(shuffle(s, COVE_IDS))
  s.finds = drawFinds(s); for (const r in s.explored) delete s.finds[r as RegionId]
  s.flags.cove_day = Math.max(day + 5, 24)
  scheduleDooms(s, 0, {}); s.dooms = s.dooms.filter(d => d.t > (day + 3) * 24)
  for (const r of RES_IDS) s.stock[r] ??= 0
  for (const p of s.people) { p.slot = 0; p.hours.make ??= 0; if (p.task.k === 'sleep') p.task = { k: 'idle' } }
  for (const g of GOALS) if (!s.goals.some(x => x.id === g.id)) s.goals.push({ id: g.id, done: false, day: 0 })
  const isl = new Island(s.seed)
  for (const [r, n] of [['mountain', 4], ['cave', 3], ['ruins', 2]] as [RegionId, number][]) isl.addNodes(s, s.nodes, 'vein', r, n)
  for (const [t, n] of [['palm', 4], ['bush', 3], ['rock', 2]] as [NodeType, number][]) isl.addNodes(s, s.nodes, t, 'haven', n)
  return s
}

const avg = <X>(a: X[], f: (x: X) => number) => (a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : 0)

export function newPerson(id: string, x: number, z: number, day: number): Person {
  const d = PEOPLE[id]
  return {
    id, alive: true, joinedDay: day, diedDay: 0, cause: '', x, z, px: x, pz: z, face: 0,
    job: 'rest', focus: 'auto', nodePin: -1, expedition: null, explored: 0, task: { k: 'idle' }, carry: null,
    sat: 70, hyd: 70, eng: 78, hp: 92, mor: 56, eaten: 0, diet: { fruit: 0.3, fish: 0.25, meat: 0.2, veg: 0.25 },
    sleepQ: 0.45, sleptOut: false, slot: 0, ail: [], coma: 0, mods: [],
    xp: Object.fromEntries(SKILL_IDS.map(k => [k, XP_LV[d.skills[k] ?? 0]])) as Record<SkillId, number>,
    hours: Object.fromEntries([...JOB_IDS, 'explore'].map(k => [k, 0])) as Person['hours'],
    idleH: 0, watching: false, thought: '', thoughtTone: 'plain', thoughtUntil: 0,
  }
}

/** 一轮 60 天的天气一次性生成（随种子固定），玩家只能看到预报范围内的部分。cycle>0 是无尽模式往后接的 */
function makeWeather(s: State, cycle: number): State['weather'] {
  const out: WeatherId[] = [], ph4 = s.phases.slice(cycle * 4, cycle * 4 + 4)
  for (let d = 1; d <= DAYS; d++) {
    const ph = PHASES[ph4[Math.floor((d - 1) / PHASE_LEN)]], prev = out[d - 2]
    out.push(weighted(s, Object.keys(ph.w) as WeatherId[], k => ph.w[k]! * (k === prev ? 1.5 : 1) * (k === 'storm' && (prev === 'storm' || out.slice(-4).includes('storm')) ? 0 : 1))!)
  }
  if (!cycle) {
    out[0] = 'sunny'; out[1] = 'cloudy'
    if (!out.slice(2, 6).includes('rain')) out[irange(s, 2, 4)] = 'rain'
    const st1 = irange(s, 11, 13); out[st1] = 'storm'; out[st1 - 1] = 'heavy'
  }
  for (const i of [30, 31, 45, 46]) if (out[i] === 'storm') out[i] = 'cloudy'
  const rain = ph4.indexOf('rain'); if (rain >= 0) { const st2 = 14 + rain * 15 - irange(s, 1, 3); out[st2] = 'storm' }
  const end = ph4.indexOf('typhoon') * 15, ty = end + irange(s, 7, 9)
  if (end >= 0) { out[ty - 2] = 'cloudy'; out[ty - 1] = 'heavy'; out[ty] = 'typhoon'; out[ty + 1] = 'typhoon'; out[ty + 2] = 'rain' }
  for (let i = 57; i < DAYS; i++) out[i] = i === DAYS - 1 ? 'sunny' : chance(s, 0.5) ? 'sunny' : 'cloudy'
  return out.map(id => ({ id, seen: false }))
}
