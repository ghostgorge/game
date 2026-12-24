import { shallowReactive } from 'vue'
import { Game } from './core/game.ts'
import { DAYS, STEP } from './core/config.ts'
import { BUILDINGS, FIRES, TECHS, TECH_IDS } from './core/data/defs.ts'
import { DEFAULT_TEAM, PEOPLE, PEOPLE_IDS } from './core/data/people.ts'
import { REGIONS } from './core/data/regions.ts'
import { suggestJobs } from './core/advisor.ts'
import { buildPost, buildRoad, startVoyage } from './core/travel.ts'
import { ally, breakOff, gift, strikeRival, takeDeal } from './core/rival.ts'
import { evaluate } from './core/ending.ts'
import { ERAS } from './core/data/levels.ts'
import type { BuildingId, Difficulty, Discovery, Fx, HazardId, JobId, Mode, PhaseId, RegionId, StrikeReport, TechId } from './core/types.ts'
import { SHOWS } from './render/strike.ts'
import { Stage } from './render/stage.ts'
import type { Placement } from './render/stage.ts'
import type { OverlayId } from './render/terrain.ts'
import { sound } from './audio/audio.ts'

export type PanelId = '' | 'jobs' | 'build' | 'tech' | 'map' | 'camp' | 'log'
export type Sel = { k: 'person'; id: string } | { k: 'building'; id: number } | { k: 'node'; id: number }
export type MapTab = 'isle' | 'sea' | 'cove'
export type CampTab = 'rules' | 'guard' | 'isle'
export interface Best { score: number; rank: string; day: number; seed: string; era: number }
export interface Toast { id: number; text: string; tone: string }

export const ui = shallowReactive({
  mode: 'title' as 'title' | 'setup' | 'play' | 'ending' | 'result',
  tick: 0, speed: 1, paused: false,
  panel: '' as PanelId, sel: null as Sel | null, region: null as RegionId | null,
  place: null as Placement | null, overlay: 'none' as OverlayId,
  chapter: null as PhaseId | null, outcome: '', report: false,
  toasts: [] as Toast[],
  mapTab: 'isle' as MapTab, campTab: 'rules' as CampTab, tech: null as TechId | null,
  show: null as HazardId | null, // 正在播的灾害过场
  tally: null as StrikeReport | null, // 灾后清点卡
  found: null as { region: RegionId; got: Discovery } | null, // 探索的「发现」卡
  era: 0, // 刚升到的时代，0 = 没有
  record: false, best: {} as Partial<Record<Mode, Best>>,
  hasSave: false, saveInfo: '',
  muted: false, music: true, help: false, starter: true, narrow: false,
  caption: '',
})

const KEY = 'sixty-days.save', PREF = 'sixty-days.pref', BEST = 'sixty-days.best'
const store = {
  get(k: string) { try { return localStorage.getItem(k) } catch { return null } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); return true } catch { return false } },
  del(k: string) { try { localStorage.removeItem(k) } catch { /* 隐私模式下没有存储，当没存过 */ } },
}
interface HotApi { snapshot(f: () => unknown): void; ready(f: (s: unknown) => void): void }
const hot = (): HotApi | undefined => (window as unknown as { claude?: { hot?: HotApi } }).claude?.hot

let game: Game
let stage: Stage
let acc = 0, last = 0, tickAt = 0, endT = 0, toastId = 0, reportTimer = 0, showT = 0
/** 组件里统一用 G() 取游戏：顺带登记 tick 依赖，状态变了界面就会跟着刷新 */
export const G = () => { void ui.tick; return game }
export const touch = () => { ui.tick++ }
export const theStage = () => stage

export function boot(canvas: HTMLCanvasElement, labels: HTMLElement) {
  stage = new Stage(canvas, labels, {
    pick(p) {
      if (p.k === 'ground') { ui.sel = null; if (ui.narrow) ui.panel = ''; selectRing(); return }
      select(p)
    },
    region(id) { openRegion(id) },
    placement(p) { ui.place = p },
    placed(p) { commitPlace(p) },
  })
  readSaveInfo()
  const pref = store.get(PREF)
  if (pref) try { const p = JSON.parse(pref) as { muted: boolean; music: boolean }; ui.muted = p.muted; ui.music = p.music } catch { /* 偏好读不出来就用默认 */ }
  sound.muted = ui.muted; sound.musicOn = ui.music
  try { ui.best = JSON.parse(store.get(BEST) ?? '{}') as typeof ui.best } catch { /* 纪录坏了就从头记 */ }
  demo()
  const mq = matchMedia('(max-width: 820px)'); ui.narrow = mq.matches; mq.addEventListener('change', e => { ui.narrow = e.matches })
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); sound.suspend(true) } else { last = 0; sound.suspend(false) } })
  window.addEventListener('keydown', onKey)
  // 发布页热更新时把进度带过去
  hot()?.snapshot(() => (ui.mode === 'play' ? game.save() : null))
  hot()?.ready(s => { if (typeof s === 'string') { try { enter(Game.load(s)) } catch { /* 旧格式存档，留在标题页 */ } } })
  if (import.meta.env.DEV) Object.assign(window, { __dev: { ui, get game() { return game }, stage, enter, finish: () => finish() } })
  requestAnimationFrame(loop)
}

/** 标题背后那座岛：拿默认队伍开一局不推进的游戏当布景 */
function demo() { game = Game.create({ seedText: '七号灯塔', difficulty: 'normal', team: [...DEFAULT_TEAM] }); stage.load(game); stage.setMode('orbit'); touch() }

export function newGame(o: { seedText: string; difficulty: Difficulty; team: string[]; mode: Mode }) {
  enter(Game.create(o)); ui.chapter = 'landing'; ui.starter = true; save()
}
export function continueGame() {
  const s = store.get(KEY); if (!s) return
  try { enter(Game.load(s)) } catch { store.del(KEY); readSaveInfo(); toast('这份存档读不出来了', 'bad') }
}
function enter(g: Game) {
  sound.start(); game = g; stage.load(g); stage.setMode('play')
  Object.assign(ui, { mode: 'play', speed: 1, paused: false, panel: '', sel: null, region: null, place: null, overlay: 'none', chapter: null, outcome: '', report: false, toasts: [], caption: '', show: null, tally: null, found: null, era: 0, mapTab: 'isle', campTab: 'rules', tech: null, record: false })
  acc = 0; touch()
  if (g.s.over) finish(); else if (g.s.strike) beginShow(g.s.strike.id, g.s.strike.sev)
}
export function toTitle() { if (ui.mode === 'play') { if (ui.show) skipShow(); save() } ui.mode = 'title'; ui.panel = ''; ui.sel = null; ui.place = null; readSaveInfo(); demo() }
function save() { if (ui.mode === 'play' && !game.s.over) { store.set(KEY, game.save()) } }
function readSaveInfo() {
  const s = store.get(KEY); ui.hasSave = !!s; ui.saveInfo = ''
  if (s) try { const j = JSON.parse(s) as { t: number; mode?: Mode; people: { alive: boolean }[] }; ui.saveInfo = `${j.mode === 'endless' ? '无尽，' : ''}第 ${Math.floor(j.t / 24) + 1} 天，${j.people.filter(p => p.alive).length} 人` } catch { ui.hasSave = false }
}

export function toast(text: string, tone = 'plain') {
  const t = { id: ++toastId, text, tone }
  ui.toasts = [...ui.toasts.slice(-3), t]
  setTimeout(() => { ui.toasts = ui.toasts.filter(x => x.id !== t.id) }, tone === 'bad' ? 6500 : 4600)
}
const say = (err: string | null, ok?: string) => { if (err) { toast(err, 'bad'); sound.play('bad') } else if (ok) toast(ok, 'good'); touch(); return !err }

// ───────── 时间 ─────────
export const frozen = () => ui.paused || !!ui.show || !!ui.tally || !!ui.found || !!ui.era || ui.panel === 'tech' || !!game.s.event || !!ui.chapter || !!ui.outcome || !!ui.place || ui.help || (ui.narrow && !!ui.panel)
/** 1 倍速下白天 4 秒一小时、夜里 1.5 秒一小时：一天约 78 秒，全程 4 倍速约 20 分钟 */
const secPerHour = () => { const h = game.hour; return h < 5.6 || h > 21.6 ? 1.5 : 4 }
function loop(now: number) {
  requestAnimationFrame(loop)
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016; last = now
  if (ui.mode === 'play' && !frozen()) {
    acc += (dt * ui.speed) / secPerHour()
    let guard = 0
    while (acc >= STEP && guard++ < 40) { game.step(); acc -= STEP; if (game.s.event || game.s.over) { acc = 0; break } }
    if (acc > STEP) acc = STEP
  }
  if (ui.show) runShow(dt)
  if (game.fx.length) { const f = game.fx; game.fx = []; if (ui.mode === 'play') for (const x of f) onFx(x) }
  if (ui.mode === 'play' && game.s.over) finish()
  if (ui.mode === 'ending') { endT += dt; runEnding() }
  const moving = ui.mode !== 'play' || !frozen()
  stage.frame(dt, Math.min(1, acc / STEP), moving ? ui.speed : 0)
  const w = game.wx, mood = game.alive().reduce((a, p) => a + p.mor, 0) / Math.max(1, game.alive().length)
  const play = ui.mode === 'play'
  sound.update({ wave: 0.4 + (play ? w.wind : 0.3), rain: play ? w.rain : 0, wind: play ? w.wind : 0.2, night: play ? stage.sky.night : 0, fire: play && !game.s.fireOut ? FIRES[game.s.policies.fire].burn : 0, mood, storm: play && (game.stormy || !!ui.show), playing: play || ui.mode === 'result' })
  if (now - tickAt > 150) { tickAt = now; touch() }
}

let eventWas = ''
function onFx(f: Fx) {
  stage.handle(f)
  if (f.k === 'sound') sound.play(f.id)
  else if (f.k === 'thunder') sound.play('thunder')
  else if (f.k === 'toast') toast(f.text, f.tone)
  else if (f.k === 'built') sound.play('built')
  else if (f.k === 'phase') { ui.chapter = f.id; ui.speed = Math.min(ui.speed, 1) }
  else if (f.k === 'goal') sound.play('goal')
  else if (f.k === 'death') { ui.paused = true; ui.sel = null }
  else if (f.k === 'pause') { ui.speed = 1; if (f.why === 'coma') sound.play('alarm') }
  else if (f.k === 'strike') beginShow(f.id, f.sev)
  else if (f.k === 'era') { ui.era = f.n; ui.speed = 1 }
  else if (f.k === 'tech' && !game.s.research && !game.s.plan?.length && game.s.tech.length < TECH_IDS.length) toast('这门学会了，去选下一门吧')
  else if (f.k === 'day') { if (game.s.flags.autojobs) quietJobs(); save(); if (!ui.chapter) { ui.report = true; clearTimeout(reportTimer); reportTimer = window.setTimeout(() => { ui.report = false }, 9000) } }
  else if (f.k === 'explored') { const c = stage.marks.anchors[f.region]; if (c) stage.focusOn(c.x, c.z, 34); if (f.got) { ui.found = { region: f.region, got: f.got }; if (ui.narrow) ui.panel = '' } }
  if (game.s.event && eventWas !== game.s.event.id) eventWas = game.s.event.id
}

// ───────── 灾害过场 ─────────
/** 模拟停在灾害临头的那一刻；画面演到最狠的一下才结算，跳过也走同一条路 */
function beginShow(id: HazardId, sev: number) {
  if (ui.place) stage.endPlace()
  Object.assign(ui, { show: id, panel: '', sel: null, region: null, report: false, found: null, speed: 1 }); showT = 0
  selectRing(); stage.showStrike(id, sev); sound.play(id)
}
function settle() { if (game.s.strike) { ui.tally = game.resolveStrike(); touch() } }
function runShow(dt: number) {
  const S = SHOWS[ui.show!]; showT += dt
  if (showT >= S.peak) settle()
  if (showT >= S.len) endShow()
}
function endShow() { settle(); ui.show = null; stage.endStrike(); touch() }
export function skipShow() { if (ui.show) endShow() }
export function closeTally() { ui.tally = null; acc = 0; sound.play('tap') }
export function closeFound() { ui.found = null; acc = 0; sound.play('tap') }
export function closeEra() { ui.era = 0; acc = 0; sound.play('tap') }

// ───────── 选择与面板 ─────────
function selectRing() { stage.actors.selected = ui.sel?.k === 'person' ? ui.sel.id : ''; stage.structures.selected = ui.sel?.k === 'building' ? ui.sel.id : -1; touch() }
export function select(s: Sel | null, focus = false) {
  sound.play('tap'); ui.sel = s; ui.panel = ''; ui.region = null
  if (s?.k === 'person' && focus) stage.focusPerson(s.id)
  selectRing()
}
export function openMap(tab: MapTab) { ui.mapTab = tab; if (ui.panel !== 'map') openPanel('map'); else touch() }
export function openCamp(tab: CampTab) { ui.campTab = tab; if (ui.panel !== 'camp') openPanel('camp'); else touch() }
export function openTech(id: TechId) { ui.tech = id; if (ui.panel !== 'tech') openPanel('tech') }
export function openBuilding(type: BuildingId) { const b = game.s.buildings.find(b => b.type === type); if (b) { select({ k: 'building', id: b.id }); stage.focusOn(b.x, b.z, 30) } else openPanel('build') }
export function openPanel(p: PanelId) { sound.play('tap'); if (ui.place) stage.endPlace(); ui.panel = ui.panel === p ? '' : p; ui.sel = null; if (p !== 'map') ui.region = null; selectRing() }
export function openRegion(id: RegionId) { sound.play('tap'); if (ui.place) return; ui.sel = null; ui.panel = 'map'; ui.mapTab = 'isle'; ui.region = id; const a = stage.marks.anchors[id]; if (a && !ui.narrow) stage.focusOn(a.x, a.z, 46); selectRing() }
export function closeAll() { if (ui.place) stage.endPlace(); ui.panel = ''; ui.sel = null; ui.region = null; selectRing() }
export function setOverlay(o: OverlayId) { ui.overlay = ui.overlay === o ? 'none' : o; stage.setOverlay(ui.overlay) }
export function setSpeed(n: number) { ui.speed = n; ui.paused = false; sound.play('tap') }
export function togglePause() { ui.paused = !ui.paused; sound.play('tap') }
export function toggleMute() { ui.muted = !ui.muted; sound.start(); sound.setMuted(ui.muted); pref() }
export function toggleMusic() { ui.music = !ui.music; sound.start(); sound.setMusic(ui.music); pref() }
const pref = () => store.set(PREF, JSON.stringify({ muted: ui.muted, music: ui.music }))

// ───────── 指令 ─────────
export function assign(id: string, job: JobId, pin = -1) { game.assign(id, job, pin); sound.play('tap'); touch() }
export function autoAssign() {
  let n = 0
  for (const [id, j] of suggestJobs(game)) if (game.person(id)!.job !== j) { game.assign(id, j); n++ }
  sound.play('good'); toast(n ? `按眼下的缺口调整了 ${n} 个人的岗位` : '现在的排班已经合适'); touch()
}
/** 每天清晨按缺口自动排班：玩家点名去某个资源点的人不动 */
function quietJobs() { for (const [id, j] of suggestJobs(game)) { const p = game.person(id)!; if (p.nodePin < 0 && p.job !== j) game.assign(id, j) } }
export function toggleAuto() { const on = game.s.flags.autojobs ? 0 : 1; game.s.flags.autojobs = on; if (on) quietJobs(); toast(on ? '以后每天清晨按缺口自动排班' : '排班交还给你'); sound.play('tap'); touch() }
export function explore(id: string, r: RegionId) { return say(game.sendExplore(id, r), `${PEOPLE[id].name}准备前往${REGIONS[r].name}`) }
export function research(id: TechId) { if (say(game.startResearch(id))) { sound.play('tap'); toast(`开始琢磨「${TECHS[id].name}」`) } }
export const planTo = (id: TechId) => { if (say(game.planTo(id))) { sound.play('good'); toast(`定好路线：一路学到「${TECHS[id].name}」`) } }
export const dropPlan = () => { game.s.plan = []; sound.play('tap'); touch() }
export const road = (to: RegionId) => { if (say(buildRoad(game, to), `开始往${REGIONS[to].name}修路`)) { sound.play('place'); if (!game.alive().some(q => q.job === 'craft')) toast('修路要有工匠') } }
export const post = (to: RegionId) => say(buildPost(game, to))
export const sail = (route: string, crew: string[]) => { const ok = say(startVoyage(game, route, crew), '收拾一下，天好就出发'); if (ok) sound.play('good'); return ok }
export const deal = (i: number) => { if (say(takeDeal(game, i))) sound.play('good') }
export const sendGift = () => { if (say(gift(game))) sound.play('good') }
export const makeAlly = () => { if (say(ally(game))) sound.play('goal') }
export const cutTies = () => { if (say(breakOff(game))) sound.play('raid') }
export const raidCove = () => { if (say(strikeRival(game))) sound.play('raid') }
export function beginBuild(t: BuildingId) { if (!game.unlocked(t)) return; if (!game.canPay(game.adj(BUILDINGS[t].cost))) { say('材料不够'); return } sound.play('tap'); ui.panel = ''; ui.sel = null; stage.beginPlace(t); if (ui.narrow) stage.focusOn(stagePlace().x, stagePlace().z, 30) }
const stagePlace = () => ui.place ?? game.firePos()
function commitPlace(p: Placement) {
  const err = game.place(p.type, p.x, p.z, p.rot)
  if (!say(err)) return
  sound.play('place')
  if (!game.alive().some(q => q.job === 'craft')) toast('工地立好了，还差一位工匠去施工')
  if (ui.overlay !== 'none') ui.overlay = 'none'
  stage.endPlace()
}
export const confirmPlace = () => stage.confirmPlace()
export const cancelPlace = () => { stage.endPlace(); touch() }
export const rotatePlace = () => stage.rotatePlace()
export function demolish(id: number) { game.demolish(id); ui.sel = null; sound.play('crash'); selectRing() }
export const upgrade = (id: number) => { const ok = say(game.upgrade(id)); if (ok) { sound.play('place'); if (!game.alive().some(q => q.job === 'craft')) toast('还差一位工匠去施工') } return ok }
export const feast = () => say(game.feast())
export const refuge = () => say(game.toggleRefuge())
export function choose(i: number) { const out = game.choose(i); if (!out && game.s.event) return; sound.play('tap'); ui.outcome = out; touch() }
export function closeOutcome() { ui.outcome = ''; acc = 0 }
export function closeChapter() { ui.chapter = null; sound.start(); sound.play('discover') }

function onKey(e: KeyboardEvent) {
  if (ui.mode !== 'play' || (e.target as HTMLElement)?.tagName === 'INPUT' || e.metaKey || e.ctrlKey) return
  const k = e.key.toLowerCase()
  if (ui.show) { if (k === 'escape' || k === ' ' || k === 'enter') { e.preventDefault(); skipShow() } return }
  if (k === 'escape') { if (ui.help) ui.help = false; else if (ui.found) closeFound(); else if (ui.tally) closeTally(); else if (ui.era) closeEra(); else closeAll(); return }
  if (game.s.event || ui.chapter || ui.outcome || ui.found || ui.tally || ui.era) return
  if (k === ' ') { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.(); togglePause() }
  else if (k === '1' || k === '2' || k === '3') setSpeed([1, 2, 4][+k - 1])
  else if (k === 'r' && ui.place) rotatePlace()
  else if (k === 'enter' && ui.place) confirmPlace()
  else { const p = ({ j: 'jobs', b: 'build', t: 'tech', m: 'map', c: 'camp', l: 'log' } as Record<string, PanelId>)[k]; if (p) openPanel(p) }
}

// ───────── 结局 ─────────
const WIN = [[0.5, ''], [4.2, '海平线上那个黑点，变成了一艘船。'], [9, '有人先喊了一声，然后所有人都喊了起来。'], [14, '小艇放下来了。']] as const
const LOSE = [[0.5, '岛上安静下来了。'], [4, '潮水照旧一天涨两次。']] as const
function finish() {
  store.del(KEY); if (ui.show) { ui.show = null; stage.endStrike() } closeAll(); remember()
  ui.report = false; ui.chapter = null; ui.toasts = []; ui.tally = null; ui.found = null; ui.era = 0
  ui.mode = 'ending'; endT = 0; stage.arrive = 0; stage.setMode('ending')
  if (game.s.over === 'win') { stage.actors.wave = true; sound.play('horn') } else sound.play('death')
}
/** 两种模式各记一份最好成绩，只存在这台设备上 */
function remember() {
  const s = game.s, e = evaluate(game), old = ui.best[s.mode]
  ui.record = !old || e.score > old.score
  if (ui.record) { ui.best = { ...ui.best, [s.mode]: { score: e.score, rank: e.rank, day: game.day, seed: s.seedText, era: game.era } }; store.set(BEST, JSON.stringify(ui.best)) }
}
export function skipEnding() { endT = 99 }
function runEnding() {
  const win = game.s.over === 'win', L = win ? 18 : 8
  const k = Math.min(1, endT / L); stage.arrive = k * k * (3 - 2 * k)
  let c = ''; for (const [t, s] of win ? WIN : LOSE) if (endT >= t) c = s || `第 ${game.day} 天，清晨。`
  ui.caption = c
  if (endT >= L + 0.6) { ui.mode = 'result'; ui.caption = ''; touch() }
}
export { DAYS, ERAS, PEOPLE_IDS }
