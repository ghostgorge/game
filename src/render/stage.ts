import * as THREE from 'three'
import { MapControls } from 'three/examples/jsm/controls/MapControls.js'
import type { Game } from '../core/game.ts'
import type { BuildingId, Fx, HazardId, RegionId } from '../core/types.ts'
import { AILMENTS, BUILDINGS, NODES, RES } from '../core/data/defs.ts'
import { REGIONS, REGION_IDS } from '../core/data/regions.ts'
import { PEOPLE } from '../core/data/people.ts'
import { shared } from './geo.ts'
import { Terrain } from './terrain.ts'
import type { OverlayId } from './terrain.ts'
import { Sea } from './sea.ts'
import { Sky } from './sky.ts'
import { Flora } from './flora.ts'
import { Actors } from './people.ts'
import { Settlements, Structures, buildingTop } from './structures.ts'
import { Landmarks } from './landmarks.ts'
import { Strike } from './strike.ts'
import { Effects } from './fx.ts'

export type Pick = { k: 'person'; id: string } | { k: 'building'; id: number } | { k: 'node'; id: number } | { k: 'ground'; x: number; z: number }
export interface Placement { type: BuildingId; x: number; z: number; rot: number; ok: boolean; why: string; mult: number; notes: { label: string; good: boolean }[] }
export interface Hooks {
  pick(p: Pick): void
  region(id: RegionId): void
  placement(p: Placement | null): void
  placed(p: Placement): void
}
interface Fly { el: HTMLElement; p: THREE.Vector3; t: number; life: number }

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), CG = new THREE.Color()
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export class Stage {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(38, 1, 0.5, 900)
  controls: MapControls
  game!: Game
  terrain!: Terrain; sea!: Sea; sky!: Sky; flora!: Flora; actors!: Actors; structures!: Structures; marks!: Landmarks; fx!: Effects; towns!: Settlements; strike!: Strike
  mode: 'orbit' | 'play' | 'ending' = 'orbit'
  arrive = 0 // 大船靠岸的演出进度
  private labels: HTMLElement
  private hooks: Hooks
  private time = 0
  private tickT = 0
  private wx = { rain: 0, wind: 0.3, dark: 0, heat: 0 }
  private world: THREE.Object3D[] = []
  private ray = new THREE.Raycaster()
  private ptr = new THREE.Vector2()
  private down: { x: number; y: number; t: number; id: number } | null = null
  private mouse = { x: 0, y: 0, on: false, touch: false }
  private place: Placement | null = null
  private keys = new Set<string>()
  private tween: { t: number; d: number; a: THREE.Vector3; b: THREE.Vector3; ca: THREE.Vector3; cb: THREE.Vector3 } | null = null
  private tags = new Map<string, HTMLElement>()
  private pins = new Map<RegionId, HTMLElement>()
  private bars = new Map<number, HTMLElement>()
  private flies: Fly[] = []
  private w = 1; private h = 1
  private perf = { t: 0, n: 0, pr: 1, max: 1, warm: 0 }
  private orbitA = 0.4
  private lastWild = 0
  private beach = 50
  private stale = false // 改分辨率会清空画布，要赶在下一次绘制之前做，否则会闪
  follow = ''

  constructor(canvas: HTMLCanvasElement, labels: HTMLElement, hooks: Hooks) {
    this.labels = labels; this.hooks = hooks
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.NeutralToneMapping; this.renderer.toneMappingExposure = 0.92
    this.perf.max = this.perf.pr = Math.min(2, window.devicePixelRatio || 1)
    this.scene.fog = new THREE.Fog('#bfe3ea', 130, 430)
    this.controls = new MapControls(this.camera, canvas)
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.12, minDistance: 13, maxDistance: 165, minPolarAngle: 0.3, maxPolarAngle: 1.24, zoomToCursor: false, screenSpacePanning: false, rotateSpeed: 0.55, panSpeed: 1.05 })
    canvas.addEventListener('pointerdown', e => { this.tween = null; this.follow = ''; this.down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; this.mouse.touch = e.pointerType !== 'mouse' })
    canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); this.mouse.x = e.clientX - r.left; this.mouse.y = e.clientY - r.top; this.mouse.on = true; this.mouse.touch = e.pointerType !== 'mouse'; if (this.place && !this.mouse.touch) this.moveGhost(this.mouse.x, this.mouse.y) })
    canvas.addEventListener('pointerleave', () => { this.mouse.on = false })
    canvas.addEventListener('pointerup', e => {
      const d = this.down; this.down = null
      if (!d || d.id !== e.pointerId || e.button > 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 600 || this.mode !== 'play') return
      const r = canvas.getBoundingClientRect(); this.tap(e.clientX - r.left, e.clientY - r.top, e.pointerType !== 'mouse')
    })
    canvas.addEventListener('wheel', () => { this.tween = null }, { passive: true })
    canvas.addEventListener('contextmenu', e => e.preventDefault())
    window.addEventListener('keydown', e => { if ((e.target as HTMLElement)?.tagName !== 'INPUT') this.keys.add(e.key.toLowerCase()) })
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()))
    window.addEventListener('blur', () => this.keys.clear())
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement!)
    this.resize()
  }
  private resize() {
    const p = this.renderer.domElement.parentElement!
    this.w = Math.max(1, p.clientWidth); this.h = Math.max(1, p.clientHeight)
    this.renderer.setPixelRatio(this.perf.pr); this.renderer.setSize(this.w, this.h, false)
    this.camera.aspect = this.w / this.h; this.camera.fov = this.w < this.h ? 50 : 38; this.camera.updateProjectionMatrix()
  }

  load(g: Game) {
    for (const o of this.world) { this.scene.remove(o); o.traverse(m => { const q = m as THREE.Mesh; q.geometry?.dispose?.() }) }
    this.game = g
    this.terrain = new Terrain(g.isl); this.terrain.reveal(g)
    this.sea = new Sea(g.isl); this.sky = new Sky(); this.flora = new Flora(g); this.actors = new Actors(); this.structures = new Structures(); this.marks = new Landmarks(g); this.fx = new Effects(g); this.towns = new Settlements(); this.strike = new Strike(g, this.fx)
    this.structures.onDust = (x, y, z, r, big) => { if (this.mode === 'play') this.fx.dust(x, y, z, r, big ? 16 : 8) }
    this.world = [this.terrain.mesh, this.sea.mesh, this.sea.pond, this.sky.group, this.flora.group, this.actors.group, this.structures.group, this.marks.group, this.fx.group, this.towns.group, this.strike.group]
    this.scene.add(...this.world)
    this.labels.replaceChildren(); this.tags.clear(); this.pins.clear(); this.bars.clear(); this.flies = []
    for (const id of REGION_IDS) {
      if (id === 'camp') continue
      const el = document.createElement('button'); el.className = 'pin'; el.type = 'button'; el.addEventListener('click', () => this.hooks.region(id)); this.labels.append(el); this.pins.set(id, el)
    }
    this.arrive = 0; this.actors.wave = false; this.place = null; this.lastWild = 0
    const w = g.wx; this.wx = { rain: w.rain, wind: w.wind, dark: w.dark, heat: g.weatherId === 'heat' ? 1 : 0 }
  }
  setMode(m: Stage['mode']) {
    this.mode = m; this.controls.enabled = m === 'play'
    const all = m === 'orbit' || (m === 'ending' && this.game.s.over === 'win')
    this.terrain.showAll = this.fx.clear = all; this.terrain.reveal(this.game)
    this.fx.resetMist(this.game)
    const c = this.game.isl.center('camp')
    if (m === 'play') {
      this.controls.target.set(c.x, 1.5, c.z - 2)
      const d = this.w < this.h ? 1.25 : 1
      const from = V.set(c.x + 10, 95, c.z + 105).clone(), to = V2.set(c.x + 3, 1.5 + 25 * d, c.z + 31 * d).clone()
      if (reduced) this.camera.position.copy(to); else { this.camera.position.copy(from); this.tween = { t: 0, d: 3.4, a: this.controls.target.clone(), b: this.controls.target.clone(), ca: from, cb: to } }
    }
    if (m === 'ending') {
      // 所有人聚到滩头，面朝大海
      const live = this.game.alive(), I = this.game.isl
      const tall = this.w < this.h, row = tall ? 4 : 8, gap = tall ? 1.35 : 2.1
      live.forEach((p, i) => { const k = Math.floor(i / row), inRow = Math.min(row, live.length - k * row), x = c.x + (i % row - (inRow - 1) / 2) * gap + (k % 2) * 0.5; let z = 78; while (I.height(x, z) < 0.6 && z > c.z) z -= 0.4; z -= (i % 2) * 0.7 + k * 1.5; this.beach = i ? Math.min(this.beach, z) : z; p.x = p.px = x; p.z = p.pz = z; p.face = 0; p.task = { k: 'idle' }; p.carry = null })
      const lane = this.game.s.over === 'win' ? (x: number, z: number) => Math.abs(x - c.x) < 13 && z > this.beach - 25 : null
      this.flora.setLane(this.game, lane); this.structures.lane = lane; this.fx.quiet = !!lane
      this.actors.selected = ''; this.tween = null
    }
  }
  focusOn(x: number, z: number, dist = 26) {
    const t = V.set(x, Math.max(0, this.game.isl.height(x, z)) + 1, z)
    const dir = this.camera.position.clone().sub(this.controls.target); const L = Math.min(dir.length(), dist * 1.6); dir.setLength(Math.max(16, L))
    this.tween = { t: 0, d: reduced ? 0.01 : 0.7, a: this.controls.target.clone(), b: t.clone(), ca: this.camera.position.clone(), cb: t.clone().add(dir) }
  }
  focusPerson(id: string) { const p = this.game.person(id); if (p) { this.focusOn(p.x, p.z); this.follow = id } }
  setOverlay(o: OverlayId) { this.terrain.setOverlay(o, this.game) }

  // ───────── 放置预览 ─────────
  beginPlace(type: BuildingId) {
    const f = this.game.firePos(); this.spin = 0
    this.place = { type, x: f.x + 5, z: f.z, rot: 0, ok: false, why: '', mult: 1, notes: [] }
    if (type === 'fence') { this.place.x = f.x; this.place.z = f.z }
    else {
      // 先放在附近第一个能盖的地方，手机上可以直接确认
      const q = this.controls.target
      out: for (let r = 0; r < 34; r += 1.6) for (let a = 0; a < 6.28; a += 0.5) { const x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; if (this.game.site(type, x, z).ok) { this.place.x = x; this.place.z = z; break out } }
    }
    this.evalPlace()
    if (type === 'trap' || type === 'garden' || type === 'dock' || type === 'seawall' || type === 'mine') this.focusOn(this.place.x, this.place.z, 34)
    this.setOverlay(type === 'garden' ? 'soil' : BUILDINGS[type].storm > 0.3 && type !== 'trap' ? 'lee' : 'none')
  }
  private spin = 0 // 玩家在默认朝向上又转了多少
  rotatePlace() { if (this.place) { this.spin += Math.PI / 4; this.evalPlace() } }
  confirmPlace() { if (this.place?.ok) this.hooks.placed(this.place) }
  endPlace() { this.place = null; this.structures.setGhost(null); this.setOverlay('none'); this.hooks.placement(null) }
  private evalPlace() {
    const p = this.place!; Object.assign(p, this.game.site(p.type, p.x, p.z))
    p.rot = this.game.restRot(p.type, p.x, p.z) + this.spin
    if (!this.game.canPay(this.game.adj(BUILDINGS[p.type].cost))) { p.ok = false; p.why = '材料不够' }
    this.structures.setGhost(p.type, p.x, Structures.baseY(this.game, p), p.z, p.rot, p.ok, this.game)
    this.hooks.placement({ ...p })
  }
  private moveGhost(sx: number, sy: number) {
    const q = this.ground(sx, sy); if (!q || !this.place) return
    if (this.place.type === 'fence') { const f = this.game.firePos(); q.x = f.x; q.z = f.z }
    this.place.x = q.x; this.place.z = q.z; this.evalPlace()
  }

  // ───────── 拾取 ─────────
  private ground(sx: number, sy: number): THREE.Vector3 | null {
    this.ptr.set((sx / this.w) * 2 - 1, -(sy / this.h) * 2 + 1); this.ray.setFromCamera(this.ptr, this.camera)
    const o = this.ray.ray.origin, d = this.ray.ray.direction, I = this.game.isl
    const f = (t: number) => o.y + d.y * t - Math.max(-0.4, I.height(o.x + d.x * t, o.z + d.z * t))
    let a = Math.max(0, d.y < 0 ? (22 - o.y) / d.y : 0), b = a
    for (let i = 0; i < 420; i++) { b = a + 0.7; if (f(b) < 0) { for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (f(m) < 0) b = m; else a = m } return new THREE.Vector3(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b) } a = b }
    return null
  }
  private screen(v: THREE.Vector3) { v.project(this.camera); return v.z < 1 && v.z > -1 ? { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h } : null }
  private personAt(sx: number, sy: number, r: number): string {
    let best = '', bd = r
    for (const p of this.game.alive()) { if (!this.actors.pos(p.id, V)) continue; V.y -= 0.9; const s = this.screen(V); if (!s) continue; const d = Math.hypot(s.x - sx, (s.y - sy) * 0.8); if (d < bd) { bd = d; best = p.id } }
    return best
  }
  private tap(sx: number, sy: number, touch: boolean) {
    if (this.place) { this.moveGhost(sx, sy); if (!touch) this.confirmPlace(); return }
    const who = this.personAt(sx, sy, touch ? 34 : 24)
    if (who) { this.hooks.pick({ k: 'person', id: who }); return }
    const q = this.ground(sx, sy); if (!q) return
    let bb = -1, bd = 1e9
    for (const b of this.game.s.buildings) { const d = Math.hypot(b.x - q.x, b.z - q.z); if (d < BUILDINGS[b.type].size * 0.75 + 0.7 && d < bd) { bd = d; bb = b.id } }
    if (bb >= 0) { this.hooks.pick({ k: 'building', id: bb }); return }
    let nb = -1; bd = touch ? 40 : 30
    for (const n of this.game.s.nodes) {
      if (n.dead > 0 || !this.game.regionOpen(n.region) || Math.abs(n.x - q.x) + Math.abs(n.z - q.z) > 14) continue
      const top = n.type === 'palm' ? 3 : n.type === 'tree' ? 2 : 0.4
      const s = this.screen(V.set(n.x, Math.max(-0.2, this.game.isl.height(n.x, n.z)) + top, n.z)); if (!s) continue
      const d = Math.hypot(s.x - sx, (s.y - sy) * (top > 1 ? 0.6 : 1)); if (d < bd) { bd = d; nb = n.id }
    }
    if (nb >= 0) this.hooks.pick({ k: 'node', id: nb }); else this.hooks.pick({ k: 'ground', x: q.x, z: q.z })
  }

  // ───────── 一次性事件 ─────────
  handle(f: Fx) {
    if (f.k === 'gain') this.floatText(`+${f.n >= 9.5 ? Math.round(f.n) : f.n.toFixed(f.n % 1 < 0.05 ? 0 : 1)} ${RES[f.res].name}`, f.x, f.z, 'gain')
    else if (f.k === 'pop') this.floatText(f.text, f.x, f.z, f.tone)
    else if (f.k === 'thunder') this.sky.lightning()
    else if (f.k === 'built') { const b = this.game.s.buildings.find(b => b.id === f.b); if (b) { const y = Structures.baseY(this.game, b), r = BUILDINGS[b.type].size * 0.55; this.fx.dust(b.x, y + 0.3, b.z, r, 12); this.fx.ringAt(b.x, y, b.z, r + 0.8); this.floatText(`${this.game.nameOf(b)} 落成`, b.x, b.z, 'good') } }
    else if (f.k === 'era') { const c = this.game.firePos(); this.fx.confetti(c.x, this.game.isl.height(c.x, c.z) + 2, c.z); this.fx.ringAt(c.x, this.game.isl.height(c.x, c.z), c.z, 11); this.focusOn(c.x, c.z, 40) }
    else if (f.k === 'raid') { if (this.strike.id !== 'beasts') this.fx.raid(f.who, f.n, f.won) }
  }
  private floatText(text: string, x: number, z: number, cls: string) {
    if (this.flies.length > 14) { const o = this.flies.shift()!; o.el.remove() }
    const el = document.createElement('div'); el.className = 'fly ' + cls; el.textContent = text; this.labels.append(el)
    const stack = this.flies.filter(f => Math.hypot(f.p.x - x, f.p.z - z) < 3 && f.t < 0.9).length
    this.flies.push({ el, p: new THREE.Vector3(x, Math.max(0, this.game.isl.height(x, z)) + 2.1 + stack * 0.9, z), t: 0, life: cls === 'gain' ? 1.9 : 2.8 })
  }

  // ───────── 每帧 ─────────
  frame(dt: number, alpha: number, speed: number) {
    const g = this.game, t = (this.time += dt), S = this.sky, X = this.strike
    this.tickT += dt; const tick = this.tickT > 0.25; if (tick) this.tickT = 0
    const w = g.wx, k = Math.min(1, dt * 0.8)
    this.wx.rain += (w.rain - this.wx.rain) * k; this.wx.wind += (w.wind - this.wx.wind) * k; this.wx.dark += (w.dark - this.wx.dark) * k; this.wx.heat += ((g.weatherId === 'heat' ? 1 : 0) - this.wx.heat) * k
    X.update(t, dt)
    this.moveCamera(dt)
    const tgt = this.controls.target, dist = this.camera.position.distanceTo(tgt)
    const hour = this.mode === 'orbit' ? 16.6 : this.mode === 'ending' ? (g.s.over === 'win' ? 7 + Math.min(1.6, this.arrive * 1.6) : 18.6) : g.hour
    const clear = this.mode !== 'play'
    const ash = !clear && g.ashy ? 0.55 : 0
    S.update(hour, clear ? 0 : Math.max(this.wx.dark, ash, X.red), clear ? 0 : this.wx.heat, tgt, dist * 0.85, t, dt, this.wx.wind)
    if (X.red > 0) { S.mid.lerp(CG.set('#a83418'), X.red); S.top.lerp(CG.set('#3a1512'), X.red); S.sun.color.lerp(CG.set('#ff7a3c'), X.red); S.hemi.color.lerp(CG.set('#ff9a6a'), X.red * 0.7) }
    const wind = clear ? 0.35 : this.wx.wind, busy = tick ? (this.busy = this.busyNow(g)) : this.busy
    shared.uTime.value = t; shared.uWind.value = 0.25 + wind * 0.75 + X.shake * 1.6; shared.uWet.value = clear ? 0 : Math.min(1, this.wx.rain)
    shared.uMist.value.copy(S.mid).lerp(CG.set('#dfe9ea'), 0.35)
    const fog = this.scene.fog as THREE.Fog, thick = g.weatherId === 'fog' && !clear
    fog.color.copy(S.mid); const fn = thick ? 24 : 130 - this.wx.dark * 60, ff = thick ? 150 : 440 - this.wx.dark * 170; fog.near += (fn - fog.near) * k; fog.far += (ff - fog.far) * k
    const u = this.sea.u
    u.uTime.value = t; u.uWave.value = 0.35 + wind * 0.65; (u.uLight.value as THREE.Color).copy(S.light); (u.uSun.value as THREE.Color).copy(S.sunCol); (u.uSunDir.value as THREE.Vector3).copy(S.sunDir); (u.uFog.value as THREE.Color).copy(S.mid); u.uFogFar.value = fog.far; u.uStorm.value = clear ? 0 : this.wx.dark; u.uNight.value = S.night; u.uLvl.value = X.level
    ;(this.sea.pond.material as THREE.MeshPhongMaterial).color.set('#4fc6c4')
    this.terrain.update(g, dt, tick)
    this.flora.update(g, t, dt, tick)
    this.actors.sync(g, this.mode === 'play' ? alpha : 1, t, this.mode === 'play' ? dt * Math.min(2.2, speed) : dt)
    this.structures.quake = X.shake; this.structures.sync(g, t, dt, S.night, wind, busy); this.towns.sync(g, t, tick, dt, wind)
    this.marks.updateShip(g, t, this.mode === 'ending' && g.s.over === 'win' ? Math.max(0.001, this.arrive) : 0)
    this.marks.magma.material.opacity = X.id === 'eruption' ? Math.min(1, X.t / 2) : g.ashy && !clear ? 0.6 + Math.sin(t * 2) * 0.15 : g.s.dooms.some(d => d.id === 'eruption' && d.known > 0) ? 0.35 + Math.sin(t * 1.5) * 0.2 : 0
    this.fx.update(g, t, dt, tgt, clear ? 0 : this.wx.rain, wind, S.night, S.light, busy, this.towns.coveFire)
    if (this.mode === 'play' && this.mouse.on && !this.mouse.touch && !this.down) { const id = tick ? this.personAt(this.mouse.x, this.mouse.y, 22) : this.actors.hover; this.actors.hover = id; this.renderer.domElement.style.cursor = this.place ? 'crosshair' : id ? 'pointer' : 'grab' }
    this.overlayDom(dt, dist, tick)
    if (this.stale) { this.stale = false; this.resize() }
    this.renderer.render(this.scene, this.camera)
    this.tune(dt)
  }
  private busy = new Set<number>()
  /** 眼下有人在里面干活的建筑：机器会转、烟囱会冒烟 */
  private busyNow(g: Game) { const s = new Set<number>(); for (const p of g.alive()) { const k = p.task; if (k.k === 'make' || k.k === 'smoke' || k.k === 'study' || k.k === 'tend') s.add(k.b); else if (k.k === 'work') { const w = g.nodeById(k.node)?.well; if (w) s.add(w) } } return s }
  private back: { p: THREE.Vector3; t: THREE.Vector3 } | null = null
  /** 灾害过场开始与收场：镜头借走，再还回来 */
  showStrike(id: HazardId, sev: number) { this.back = { p: this.camera.position.clone(), t: this.controls.target.clone() }; this.tween = null; this.follow = ''; this.controls.enabled = false; this.strike.start(id, sev) }
  endStrike() { this.strike.stop(); this.controls.enabled = this.mode === 'play'; const c = this.game.firePos(), b = this.back; this.back = null; if (b) { this.camera.position.copy(b.p); this.controls.target.copy(b.t) } this.camera.fov = this.w < this.h ? 50 : 38; this.camera.updateProjectionMatrix(); this.focusOn(c.x, c.z, 40) }
  private moveCamera(dt: number) {
    const c = this.game.isl.center('camp')
    if (this.strike.id) {
      const X = this.strike, q = reduced ? 0.15 : 1; X.camera(V, V2, this.w < this.h)
      const s = X.shake * q, n = this.time * 34; V.x += Math.sin(n * 1.1) * s * 0.55; V.y += Math.sin(n * 1.37 + 1) * s * 0.5; V2.x += Math.sin(n * 0.93 + 2) * s * 0.4; V2.y += Math.cos(n * 1.21) * s * 0.35
      const e = X.t < 0.9 && this.back ? X.t / 0.9 : 1, k = e * e * (3 - 2 * e); if (this.back && k < 1) { V.lerpVectors(this.back.p, V, k); V2.lerpVectors(this.back.t, V2, k) }
      this.camera.position.copy(V); this.controls.target.copy(V2); this.camera.lookAt(V2); return
    }
    if (this.mode === 'orbit') {
      if (!reduced) this.orbitA += dt * 0.035
      const wide = this.w > this.h * 1.2
      this.controls.target.set(wide ? -14 : 0, 4, wide ? 4 : 14)
      this.camera.position.set(Math.sin(this.orbitA) * 104, 46, Math.cos(this.orbitA) * 104); this.camera.lookAt(this.controls.target)
      return
    }
    if (this.mode === 'ending') {
      const a = this.arrive, m = this.game.isl.mirror
      if (this.game.s.over === 'win') { const z = this.beach; const y = Math.max(5.4, this.game.isl.height(c.x, z - 19) + 3); const q = this.w < this.h ? 0.3 : 1; V.set(c.x + (4 - a * 3) * m * q, y + a * 1.2, z - 15 - a * 3); V2.set(c.x + (8 - a * 6) * m * q, 3.2 + a * 0.6, z + 34) }
      else { V.set(c.x + 6 + a * 16, 9 + a * 34, c.z + 24 + a * 48); V2.set(c.x, 1, c.z - 4) }
      this.camera.position.copy(V); this.controls.target.copy(V2); this.camera.lookAt(V2); return
    }
    const T = this.tween
    if (T) {
      T.t += dt; const k = Math.min(1, T.t / T.d), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
      this.controls.target.lerpVectors(T.a, T.b, e); this.camera.position.lerpVectors(T.ca, T.cb, e)
      if (k >= 1) this.tween = null
    } else if (this.follow) {
      const r = this.actors.root(this.follow)
      if (r) { V.copy(r.position).setY(r.position.y + 1).sub(this.controls.target).multiplyScalar(Math.min(1, dt * 3)); this.controls.target.add(V); this.camera.position.add(V) }
    }
    // 键盘平移
    const K = this.keys, mx = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0), mz = (K.has('s') || K.has('arrowdown') ? 1 : 0) - (K.has('w') || K.has('arrowup') ? 1 : 0)
    if (mx || mz) {
      this.follow = ''; this.tween = null
      const f = V.copy(this.controls.target).sub(this.camera.position).setY(0).normalize(), sp = dt * this.camera.position.distanceTo(this.controls.target) * 0.95
      const dx = (-f.z * mx - f.x * mz) * sp, dz = (f.x * mx - f.z * mz) * sp
      this.controls.target.x += dx; this.controls.target.z += dz; this.camera.position.x += dx; this.camera.position.z += dz
    }
    this.controls.update()
    // 别飞出岛，也别钻进山里
    const tg = this.controls.target, cx = THREE.MathUtils.clamp(tg.x, -66, 66) - tg.x, cz = THREE.MathUtils.clamp(tg.z, -62, 68) - tg.z
    tg.x += cx; tg.z += cz; this.camera.position.x += cx; this.camera.position.z += cz
    tg.y += (Math.max(0, this.game.isl.height(tg.x, tg.z)) + 1 - tg.y) * Math.min(1, dt * 4)
    const gh = this.game.isl.height(this.camera.position.x, this.camera.position.z) + 3
    if (this.camera.position.y < gh) this.camera.position.y = gh
  }

  private overlayDom(dt: number, dist: number, tick: boolean) {
    const g = this.game, play = this.mode === 'play' && !this.strike.id
    this.labels.style.display = play ? '' : 'none'
    if (!play) return
    const put = (el: HTMLElement, x: number, y: number, z: number, o = 1) => {
      const s = this.screen(V.set(x, y, z))
      if (!s || s.x < -60 || s.y < -40 || s.x > this.w + 60 || s.y > this.h + 40 || o <= 0.02) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; return }
      el.style.visibility = ''; el.style.transform = `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0) translate(-50%,-100%)`; el.style.opacity = o.toFixed(2)
    }
    for (const p of g.s.people) {
      let el = this.tags.get(p.id)
      if (!p.alive) { if (el) { el.remove(); this.tags.delete(p.id) } continue }
      if (!el) { el = document.createElement('div'); el.className = 'tag'; el.innerHTML = '<span class="say"></span><span class="nm"></span>'; this.labels.append(el); this.tags.set(p.id, el) }
      if (tick || !el.dataset.k) {
        const asleep = p.task.k === 'sleep'
        const say = p.thought && g.s.t < p.thoughtUntil && p.coma <= 0 && !asleep ? p.thought : ''
        const bad = p.coma > 0 ? '昏迷' : p.hp < 32 ? '危急' : g.sick(p) > 25 ? AILMENTS[p.ail.reduce((a, b) => (b.sev > a.sev ? b : a)).id].name : p.sat < 18 ? '饿' : p.hyd < 20 ? '渴' : p.eng < 12 ? '累' : p.mor < 25 ? '低落' : ''
        const key = say + '|' + bad + '|' + p.thoughtTone + (this.actors.selected === p.id) + asleep
        if (el.dataset.k !== key) {
          el.dataset.k = key
          const a = el.children[0] as HTMLElement, b = el.children[1] as HTMLElement
          a.textContent = say; a.className = 'say ' + p.thoughtTone; a.hidden = !say; b.innerHTML = ''; b.append(PEOPLE[p.id].name); if (bad) { const i = document.createElement('i'); i.textContent = bad; b.append(i) }
          b.hidden = asleep && !bad && this.actors.selected !== p.id
          el.classList.toggle('sel', this.actors.selected === p.id)
        }
      }
      if (this.actors.root(p.id)?.visible === false && this.actors.selected !== p.id) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden' }
      else if (this.actors.pos(p.id, V2)) put(el, V2.x, V2.y + 0.25, V2.z, dist > 95 ? 0 : 1); else el.style.visibility = 'hidden'
      el.classList.toggle('far', dist > 58)
    }
    for (const [id, el] of this.pins) {
      const lv = g.canExplore(id), open = g.regionOpen(id), crew = g.alive().filter(p => p.expedition === id)
      if (tick || !el.dataset.k) {
        const key = `${lv}|${open}|${crew.length}`
        if (el.dataset.k !== key) { el.dataset.k = key; el.className = 'pin ' + (crew.length ? 'busy' : open ? (lv === 2 ? 'deep' : 'open') : lv ? 'can' : 'far'); el.textContent = open ? REGIONS[id].name : lv ? `${REGIONS[id].name}·未探明` : '？'; el.title = open ? '' : REGIONS[id].tip }
      }
      const a = this.marks.anchors[id]!
      const vis = open ? (dist > 62 || crew.length ? 1 : 0) : lv ? 1 : dist > 62 ? 0.75 : 0
      put(el, a.x, a.y + (open ? 0 : 3.4), a.z, vis); el.style.pointerEvents = vis > 0.5 ? 'auto' : 'none'
    }
    const seen = new Set<number>()
    for (const b of g.s.buildings) {
      const want = b.progress < 1 || b.hp < 45
      if (!want) continue
      seen.add(b.id)
      let el = this.bars.get(b.id)
      if (!el) { el = document.createElement('div'); el.className = 'bar'; el.innerHTML = '<b></b><span><i></i></span>'; this.labels.append(el); this.bars.set(b.id, el) }
      const site = b.progress < 1
      if (tick || !el.dataset.k) { el.dataset.k = '1'; (el.children[0] as HTMLElement).textContent = site ? (b.lvl > 1 ? '升级 ' : '') + BUILDINGS[b.type].name : '破损'; el.classList.toggle('hurt', !site); ((el.children[1] as HTMLElement).children[0] as HTMLElement).style.width = `${Math.round((site ? b.progress : b.hp / 100) * 100)}%` }
      put(el, b.x, Structures.baseY(g, b) + Math.min(6, 0.6 + buildingTop(b.type, Math.max(1, g.lv(b)))), b.z, dist > 90 ? 0 : 1)
    }
    for (const [id, el] of this.bars) if (!seen.has(id)) { el.remove(); this.bars.delete(id) }
    this.flies = this.flies.filter(f => { f.t += dt; if (f.t >= f.life) { f.el.remove(); return false } const k = f.t / f.life; put(f.el, f.p.x, f.p.y + k * 1.9, f.p.z, k > 0.7 ? (1 - k) / 0.3 : 1); return true })
  }

  /** 帧率不够就先降分辨率，再关阴影 */
  private tune(dt: number) {
    const p = this.perf; p.warm += dt; if (p.warm < 2 || document.hidden) return
    p.t += dt; p.n++
    if (p.t < 2) return
    const fps = p.n / p.t; p.t = p.n = 0
    if (fps < 34 && p.pr > 0.65) { p.pr = Math.max(0.65, p.pr * 0.82); this.stale = true }
    else if (fps < 20 && this.renderer.shadowMap.enabled) { this.sky.sun.castShadow = false; this.lastWild++ }
    else if (fps > 57 && p.pr < p.max && this.lastWild < 3) { p.pr = Math.min(p.max, p.pr * 1.12); this.lastWild++; this.stale = true }
  }
}
export const nodeName = (t: keyof typeof NODES) => NODES[t].name
