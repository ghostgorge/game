import * as THREE from 'three'
import type { Game } from '../core/game.ts'
import type { Building, BuildingId, RegionId } from '../core/types.ts'
import { BUILDINGS } from '../core/data/defs.ts'
import { Kit, lambert, plain } from './geo.ts'
import { boatGeo, buildingModel, covePiece, fenceModel, postModel } from './models.ts'
import type { Model, Spin } from './models.ts'

const MAT = plain(), GOLD = '#ffd45c'
/** 全部窗户与灯笼共用一份材质：入夜一起亮起来 */
const LIT = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#33424c' })
const HOT = new THREE.MeshBasicMaterial({ vertexColors: true })
const GLASS = new THREE.MeshLambertMaterial({ color: '#cfeef0', transparent: true, opacity: 0.32, depthWrite: false })
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), DAYWIN = new THREE.Color('#3b4d58'), NIGHTWIN = new THREE.Color('#ffd08a')

interface Body { g: THREE.Group; main: THREE.Mesh; spins: { o: THREE.Mesh; d: Spin; a: number }[] }
/** 把一份模型摆进场景：主体一次绘制，窗、炉口、玻璃、转动件各自一次 */
function body(m: Model): Body {
  const g = new THREE.Group(), main = new THREE.Mesh(m.geo, MAT); main.castShadow = main.receiveShadow = true; g.add(main)
  if (m.lit) g.add(new THREE.Mesh(m.lit, LIT)); if (m.hot) g.add(new THREE.Mesh(m.hot, HOT)); if (m.glass) g.add(new THREE.Mesh(m.glass, GLASS))
  const spins = m.spins.map(d => { const o = new THREE.Mesh(d.geo, MAT); o.position.set(...d.p); o.castShadow = true; g.add(o); return { o, d, a: d.p[0] } })
  return { g, main, spins }
}
interface Entry { root: THREE.Group; b: Body; lvl: number; key: string; pop: number; crops?: THREE.InstancedMesh; site?: THREE.Mesh; boat?: THREE.Mesh; geo?: THREE.BufferGeometry; top: number }

export class Structures {
  group = new THREE.Group()
  private map = new Map<number, Entry>()
  ghost = new THREE.Group()
  private ghostMat = new THREE.MeshBasicMaterial({ color: '#7dffcf', transparent: true, opacity: 0.5, depthWrite: false })
  private ghostMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.ghostMat)
  ghostRing: THREE.Mesh
  beam: THREE.Group
  selected = -1
  private selRing: THREE.Mesh
  /** 镜头要晃的时候，房子也跟着晃 */
  quake = 0
  onDust: (x: number, y: number, z: number, r: number, big: boolean) => void = () => {}
  private taro = new Kit().quad([0, 0, 0], [0.16, 0.3, 0.05], [0.32, 0.42, 0], [0.16, 0.3, -0.12], '#4fa04a').quad([0, 0, 0], [-0.14, 0.34, 0.1], [-0.28, 0.45, 0.14], [-0.12, 0.3, -0.06], '#5cb556').quad([0, 0, 0], [0.05, 0.3, -0.16], [0.02, 0.44, -0.32], [-0.1, 0.3, -0.12], '#3f8f45').build()

  constructor() {
    this.ghost.add(this.ghostMesh); this.ghost.visible = false
    const flat = (r0: number, c: string, o: number) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, 1, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; return m }
    this.ghostRing = flat(0.94, '#7dffcf', 0.8); this.selRing = flat(0.9, '#ff4b33', 0.9)
    this.beam = new THREE.Group()
    // 光束越远越淡：加色混合下，顶点色压到黑就等于消失
    const bg = new THREE.CylinderGeometry(4.6, 0.3, 80, 14, 8, true), bp = bg.attributes.position, bc: number[] = []
    for (let i = 0; i < bp.count; i++) { const f = Math.pow(1 - (bp.getY(i) + 40) / 80, 1.6); bc.push(f, f * 0.93, f * 0.72) }
    bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3))
    const bm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    for (const s of [1, -1]) { const c = new THREE.Mesh(bg, bm); c.rotation.z = -s * Math.PI / 2; c.position.x = s * 40; this.beam.add(c) }
    this.beam.visible = false
    this.group.add(this.ghost, this.ghostRing, this.selRing, this.beam)
  }
  setGhost(type: BuildingId | null, x = 0, y = 0, z = 0, rot = 0, ok = true, g?: Game) {
    this.ghost.visible = this.ghostRing.visible = !!type
    if (!type) return
    this.ghostMesh.geometry = type === 'fence' && g ? this.fenceOf(g, 1, x, y, z).geo : buildingModel(type, 1).geo
    this.ghost.position.set(x, y, z); this.ghost.rotation.y = type === 'fence' ? 0 : rot
    const c = ok ? '#7dffcf' : '#ff5a43'; this.ghostMat.color.set(c); (this.ghostRing.material as THREE.MeshBasicMaterial).color.set(c)
    this.ghostRing.position.set(x, y + 0.15, z); this.ghostRing.scale.setScalar(BUILDINGS[type].size * 0.62 + 0.4)
  }
  private fkey = ''; private fmodel: Model | null = null
  private fenceOf(g: Game, lvl: number, x: number, y: number, z: number): Model {
    const key = `${lvl}|${x.toFixed(1)}|${z.toFixed(1)}|${g.s.buildings.map(b => b.id).join()}|${g.isl.road.size}`
    if (key !== this.fkey || !this.fmodel) { this.fkey = key; this.fmodel = fenceModel(lvl, { h: (a, b) => Math.max(-0.2, g.isl.height(x + a, z + b)) - y, skip: (a, b) => g.wallGap(x + a, z + b) }) }
    return this.fmodel
  }
  static baseY(g: Game, b: { type: BuildingId; x: number; z: number }) { const h = g.isl.height(b.x, b.z); return b.type === 'dock' ? Math.max(h, 0.12) : b.type === 'trap' || b.type === 'seawall' ? Math.max(h, -0.25) : h }

  lane: ((x: number, z: number) => boolean) | null = null
  private make(g: Game, b: Building, lvl: number, y: number, key: string): Entry {
    const model = b.type === 'fence' ? this.fenceOf(g, lvl, b.x, y, b.z) : buildingModel(b.type, lvl)
    const bd = body(model), root = new THREE.Group(); root.add(bd.g); root.position.set(b.x, y - 0.03, b.z); root.rotation.y = b.type === 'fence' ? 0 : b.rot
    model.geo.computeBoundingBox()
    const e: Entry = { root, b: bd, lvl, key, pop: 1, top: model.geo.boundingBox!.max.y }
    if (b.type === 'garden') { e.crops = new THREE.InstancedMesh(this.taro, lambert({ sway: lvl >= 3 ? 0 : 0.25, mist: false }), 28); e.crops.castShadow = true; e.crops.frustumCulled = false; this.group.add(e.crops) }
    if (model.boat) { e.boat = new THREE.Mesh(boatGeo(lvl), MAT); e.boat.castShadow = true; this.group.add(e.boat); e.boat.userData = model.boat }
    this.group.add(root); this.map.set(b.id, e)
    return e
  }
  sync(g: Game, time: number, dt: number, night: number, wind: number, busy: Set<number>) {
    const live = new Set<number>()
    let beacon: Building | null = null
    LIT.color.copy(DAYWIN).lerp(NIGHTWIN, THREE.MathUtils.smoothstep(night, 0.15, 0.7))
    HOT.color.setScalar(0.86 + Math.sin(time * 5) * 0.08 + Math.sin(time * 13) * 0.05)
    for (const b of g.s.buildings) {
      live.add(b.id)
      const done = b.progress >= 1, first = !done && b.lvl === 1, lvl = done || first ? b.lvl : b.lvl - 1 // 升级时旧楼还在用，外面搭脚手架
      const y = Structures.baseY(g, b), key = lvl + (b.type === 'fence' ? `|${g.s.buildings.length}|${g.isl.road.size}` : '')
      let e = this.map.get(b.id)
      if (!e || e.key !== key) {
        const was = e?.lvl ?? 0, pop = e?.pop ?? 1
        if (e) this.drop(b.id)
        e = this.make(g, b, lvl, y, key); e.pop = pop
        if (was && lvl > was) { e.pop = 0 }
        else if (was && lvl < was) this.onDust(b.x, y + 1.5, b.z, BUILDINGS[b.type].size * 0.5, true)
      }
      const cut = !!this.lane && this.lane(b.x, b.z); e.root.visible = !cut; if (e.crops) e.crops.visible = !cut
      // 第一次盖：一件一件长出来
      const main = e.b.main
      if (first) {
        if (!e.geo) { e.geo = main.geometry.clone(); e.geo.userData.ends = main.geometry.userData.ends; main.geometry = e.geo }
        const ends = e.geo.userData.ends as number[]; e.geo.setDrawRange(0, b.progress <= 0 ? 0 : ends[Math.min(ends.length - 1, Math.floor(b.progress * ends.length))]); e.pop = 0
      } else if (e.geo) { e.geo.setDrawRange(0, Infinity) }
      for (const c of e.b.g.children) if (c !== main) c.visible = !first
      if (!done && b.type !== 'fence') {
        if (!e.site) { e.site = new THREE.Mesh(first ? siteGeo(BUILDINGS[b.type].size * 0.55) : scaffoldGeo(BUILDINGS[b.type].size * 0.56, Math.min(6.5, Math.max(1.6, buildingTop(b.type, b.lvl) * 0.86))), MAT); e.site.castShadow = true; e.root.add(e.site) }
      } else if (e.site) { e.root.remove(e.site); e.site.geometry.dispose(); e.site = undefined }
      if (done && e.pop < 1) e.pop = Math.min(1, e.pop + dt * 1.7)
      const k = e.pop, bounce = done && k < 1 ? 1 + Math.sin(k * Math.PI * 2.2) * 0.16 * (1 - k) : 1, wide = done && k < 1 ? 1 - Math.sin(k * Math.PI * 2.2) * 0.07 * (1 - k) : 1
      e.b.g.scale.set(wide, b.type === 'fire' && b.lvl === 1 ? 1 : bounce, wide)
      // 快散架的房子会歪；风暴里会晃；地震时全都在抖
      const lean = done && b.hp < 55 && b.type !== 'fire' && b.type !== 'fence' ? (55 - b.hp) / 55 * 0.13 : 0, q = this.quake
      e.b.g.rotation.z += (lean + (g.stormy && done && lvl < 3 ? Math.sin(time * 7 + b.id) * 0.012 : 0) - e.b.g.rotation.z) * Math.min(1, dt * 6)
      if (q > 0) { e.b.g.rotation.z += Math.sin(time * 31 + b.id * 1.7) * 0.012 * q; e.b.g.rotation.x = Math.sin(time * 27 + b.id) * 0.014 * q } else e.b.g.rotation.x = 0
      for (const s of e.b.spins) { const run = s.d.wind ? 0.35 + wind * 1.9 : s.d.busy ? (busy.has(b.id) ? 1 : 0) : 1; s.a += dt * s.d.sp * run; s.o.rotation[s.d.ax] = s.d.ax === 'y' && s.d.wind && s.d.sp < 1 ? Math.sin(time * 0.6 + s.a * 0.01) * 0.7 : s.a }
      if (e.crops) {
        for (let i = 0; i < 28; i++) {
          const lx = -1.15 + (i % 7) * 0.38, lz = -0.97 + Math.floor(i / 7) * 0.65, c = Math.cos(b.rot), sn = Math.sin(b.rot)
          const sc = first ? 0.0001 : (0.2 + b.t * 1.15) * (1 + (lvl - 1) * 0.14)
          M.compose(P.set(b.x + lx * c + lz * sn, y + 0.18, b.z - lx * sn + lz * c), Q.setFromAxisAngle(UP, i * 1.7), S.setScalar(sc)); e.crops.setMatrixAt(i, M)
        }
        e.crops.instanceMatrix.needsUpdate = true
      }
      if (e.boat) this.sail(g, b, e.boat, time, first)
      if (b.type === 'beacon') beacon = b
    }
    for (const id of [...this.map.keys()]) if (!live.has(id)) { const e = this.map.get(id)!; this.onDust(e.root.position.x, e.root.position.y + 0.8, e.root.position.z, 1.6, true); this.drop(id) }
    const lit = beacon && g.lv(beacon) === 3
    this.beam.visible = !!lit && night > 0.12
    if (lit && beacon) { this.beam.position.set(beacon.x, g.isl.height(beacon.x, beacon.z) + 7.45, beacon.z); this.beam.rotation.y = time * 0.55 }
    const sel = g.s.buildings.find(b => b.id === this.selected)
    this.selRing.visible = !!sel
    if (sel) { this.selRing.position.set(sel.x, Structures.baseY(g, sel) + 0.16, sel.z); this.selRing.scale.setScalar(BUILDINGS[sel.type].size * 0.7 + 0.5) }
  }
  /** 船的位置完全由航行状态推出来：出海头两小时驶离，归航前两小时驶近 */
  private sail(g: Game, b: Building, o: THREE.Mesh, time: number, hide: boolean) {
    const at = o.userData as { p: [number, number, number] }, v = g.s.voyage, c = Math.cos(b.rot), n = Math.sin(b.rot)
    let k = 0, back = false
    if (v?.stage === 'sea') { const a = (g.s.t - v.t0) / 2.2, z = (v.t1 - g.s.t) / 2.2; k = Math.min(1, Math.max(0, Math.min(a, Math.max(0, z)))); back = z < a }
    const d = k * k * 105, lx = at.p[0] + Math.sin(k * 3) * 3, lz = at.p[2] + d
    o.visible = !hide && k < 0.995 && !this.lane
    o.position.set(b.x + lx * c + lz * n, 0.06 + Math.sin(time * 1.4 + b.id) * 0.06, b.z - lx * n + lz * c)
    o.rotation.set(Math.sin(time * 1.1) * 0.03, b.rot + (back && k > 0 ? Math.PI : 0) + Math.sin(k * 5) * 0.15, Math.sin(time * 0.9 + 1) * 0.045)
  }
  private drop(id: number) { const e = this.map.get(id)!; this.group.remove(e.root); e.geo?.dispose(); e.site?.geometry.dispose(); if (e.crops) this.group.remove(e.crops); if (e.boat) this.group.remove(e.boat); this.map.delete(id) }
}
const tops = new Map<string, number>()
export function buildingTop(t: BuildingId, lvl: number): number { const k = t + lvl; let v = tops.get(k); if (v === undefined) { const g = buildingModel(t, lvl).geo; g.computeBoundingBox(); v = g.boundingBox!.max.y; tops.set(k, v) } return v }
function siteGeo(r: number) {
  const k = new Kit(), W = '#8f6b46', W2 = '#a07a52'
  for (const [x, z] of [[-r, -r], [r, -r], [r, r], [-r, r]] as const) k.log([x, 0, z], [x, 0.95, z], 0.05, '#d6b874', 4).ball(0.08, 0, '#ff4b33', { p: [x, 1, z] })
  for (const [a, b] of [[[-r, -r], [r, -r]], [[r, -r], [r, r]], [[r, r], [-r, r]], [[-r, r], [-r, -r]]] as const) k.log([a[0], 0.75, a[1]], [b[0], 0.75, b[1]], 0.018, '#efe6d2', 3)
  k.log([-r * 0.5, 0.08, r * 0.7], [r * 0.4, 0.1, r * 0.75], 0.08, W).log([-r * 0.4, 0.22, r * 0.72], [r * 0.45, 0.24, r * 0.68], 0.08, W2)
  return k.build()
}
/** 升级用的脚手架：四面竹架、跳板、一根起吊杆，还有一面写着「在建」的黄布 */
function scaffoldGeo(r: number, h: number) {
  const k = new Kit(), B = '#d9c27a', B2 = '#c4aa5f', n = Math.max(1, Math.round(h / 1.5))
  const c = [[-r, -r], [0, -r], [r, -r], [r, 0], [r, r], [0, r], [-r, r], [-r, 0]] as const
  for (const [x, z] of c) k.log([x, 0, z], [x, h + 0.4, z], 0.05, B, 5)
  for (let i = 1; i <= n; i++) { const y = (h / n) * i; for (let j = 0; j < 8; j += 2) { const a = c[j], b = c[(j + 2) % 8]; k.log([a[0], y, a[1]], [b[0], y, b[1]], 0.04, B2, 4); const mx = (a[0] + b[0]) / 2 * 1.04, mz = (a[1] + b[1]) / 2 * 1.04, along = a[1] === b[1]; k.box(along ? r * 2 : 0.42, 0.06, along ? 0.42 : r * 2, i % 2 ? '#a07a52' : '#8f6b46', { p: [mx, y + 0.04, mz] }) } }
  for (let j = 0; j < 8; j += 2) { const a = c[j], b = c[(j + 2) % 8]; k.log([a[0], 0.1, a[1]], [b[0], h, b[1]], 0.032, B2, 4) }
  k.quad([-r * 0.55, h * 0.8, r + 0.08], [r * 0.55, h * 0.8, r + 0.08], [r * 0.55, h * 0.8 - 0.8, r + 0.12], [-r * 0.55, h * 0.8 - 0.8, r + 0.12], GOLD)
  k.log([r, h * 0.4, -r], [r * 0.95, h + 1.5, -r * 0.95], 0.07, '#6f5138').log([r * 0.95, h + 1.45, -r * 0.95], [0, h + 1.9, 0], 0.055, '#8f6b46').log([0, h + 1.9, 0], [0, h + 0.5, 0], 0.015, '#efe6d2', 3).box(0.5, 0.32, 0.4, '#a3a6ab', { p: [0, h + 0.4, 0] })
  return k.build()
}

// ─────────── 路、据点、石湾 ───────────
/** 道路、路灯、据点、石湾聚落：状态变了才重建 */
export class Settlements {
  group = new THREE.Group()
  private roads = new THREE.Group(); private rk = ''
  private posts = new Map<string, Body>(); private cove: THREE.Group | null = null; private ck = ''
  private folk: THREE.Group[] = []; coveFire: THREE.Vector3 | null = null; spinning: Body[] = []
  constructor() { this.group.add(this.roads) }
  sync(g: Game, time: number, tick: boolean, dt: number, wind: number) {
    if (tick) { this.road(g); this.post(g); this.haven(g) }
    for (const b of this.spinning) for (const s of b.spins) { s.a += dt * s.d.sp * (0.35 + wind * 1.9); s.o.rotation[s.d.ax] = s.a }
    this.folk.forEach((f, i) => { const a = time * (0.05 + i * 0.008) + i * 2.1, r = 2.6 + (i % 3) * 1.5, c = g.isl.center('haven'), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; f.position.set(x, g.isl.height(x, z) + Math.abs(Math.sin(time * 4 + i)) * 0.04, z); f.rotation.y = -a; f.visible = !!this.cove?.visible })
  }
  private road(g: Game) {
    const key = g.s.roads.map(r => `${r.id}:${r.n}`).join() + '|' + g.era
    if (key === this.rk) return
    this.rk = key; for (const c of [...this.roads.children]) { this.roads.remove(c); if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).dispose() }
    const I = g.isl, edge: number[][] = [], pegs: number[][] = [], lamps: number[][] = [], seen = new Set<number>()
    for (const r of g.s.roads) r.cells.forEach((c, i) => {
      const p = I.cellPos(c), q = I.cellPos(r.cells[Math.min(r.cells.length - 1, i + 1)]), o = I.cellPos(r.cells[Math.max(0, i - 1)]), a = Math.atan2(q.x - o.x, q.z - o.z), nx = Math.cos(a), nz = -Math.sin(a)
      if (i >= r.n) { if (i % 2 === 0) for (const s of [-1, 1]) pegs.push([p.x + nx * 0.85 * s, p.z + nz * 0.85 * s, a]); return }
      if (seen.has(c)) return; seen.add(c)
      for (const s of [-1, 1]) { const x = p.x + nx * 0.98 * s, z = p.z + nz * 0.98 * s; if (!I.road.has(I.cellOf(x + nx * s * 0.5, z + nz * s * 0.5))) edge.push([x, z, a + s * 0.1]) }
      if (g.era >= 2 && i % 6 === 3) lamps.push([p.x + nx * 1.25 * (i % 12 < 6 ? 1 : -1), p.z + nz * 1.25 * (i % 12 < 6 ? 1 : -1), a])
    })
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, at: number[][], sc = 1) => { if (!at.length) return; const m = new THREE.InstancedMesh(geo, mat, at.length); at.forEach(([x, z, a], i) => m.setMatrixAt(i, M.compose(P.set(x, I.height(x, z), z), Q.setFromAxisAngle(UP, a), S.setScalar(sc)))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.roads.add(m) }
    inst(EDGE, MAT, edge); inst(PEG, MAT, pegs); inst(LAMP, MAT, lamps); inst(LAMPLIT, LIT, lamps)
  }
  private post(g: Game) {
    for (const [id, lv] of Object.entries(g.s.outposts) as [RegionId, number][]) {
      const k = id + lv; if (this.posts.has(k)) continue
      for (const o of [...this.posts.keys()]) if (o.startsWith(id)) { this.group.remove(this.posts.get(o)!.g); this.posts.delete(o) }
      const c = postSpot(g, id), b = body(postModel(lv)); b.g.position.set(c.x, g.isl.height(c.x, c.z) - 0.04, c.z); b.g.rotation.y = Math.atan2(-c.x, 20 - c.z) * 0.5; this.group.add(b.g); this.posts.set(k, b)
    }
    for (const k of [...this.posts.keys()]) if (!Object.entries(g.s.outposts).some(([id, lv]) => id + lv === k)) { this.group.remove(this.posts.get(k)!.g); this.posts.delete(k) }
  }
  private haven(g: Game) {
    const r = g.s.rival, on = r.met && !r.merged && r.pop > 0, key = `${on}|${Math.min(7, Math.round(r.pop / 2))}|${r.wealth > 45}`
    if (key === this.ck) return
    this.ck = key; if (this.cove) this.group.remove(this.cove); for (const f of this.folk) this.group.remove(f); this.folk = []; this.cove = null; this.coveFire = null
    if (!on) return
    const I = g.isl, c = I.center('haven'), G = new THREE.Group(); this.cove = G
    const spots: [number, number, number, number][] = [[3, 0, 0, 0], [0, -4.8, -2.6, 1.0], [0, 4.7, -2.9, -0.95], [1, -4.2, 3.4, 2.1], [2, 5.0, 3.0, -2.2]]; if (r.wealth > 45) spots.push([0, 0.2, -5.6, 0])
    for (const [i, dx, dz, a] of spots) { const x = c.x + dx, z = c.z + dz, h = I.height(x, z); if (h < 0.3) continue; const b = body(covePiece(i)); b.g.position.set(x, h - 0.05, z); b.g.rotation.y = a; G.add(b.g) }
    this.coveFire = new THREE.Vector3(c.x, I.height(c.x, c.z) + 0.1, c.z)
    this.group.add(G)
    for (let i = 0; i < Math.min(7, Math.round(r.pop / 2)); i++) { const o = new THREE.Group(), m = new THREE.Mesh(folkGeo(i), MAT); m.castShadow = true; o.add(m); this.group.add(o); this.folk.push(o) }
  }
}
/** 据点离区域中心让开几步，不压在资源上 */
export function postSpot(g: Game, id: RegionId): { x: number; z: number } {
  const c = g.regionSpot(id), I = g.isl
  let best = c, bv = -1e9
  for (let r = 1.5; r < 8; r += 1.2) for (let a = 0; a < 6.28; a += 0.45) {
    const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, h = I.height(x, z)
    if (h < 0.4 || I.slope(x, z) > 0.45 || !I.walk[I.cellOf(x, z)] || I.inPond(x, z, 2)) continue
    let near = 9; for (const n of g.s.nodes) if (n.region === id && n.type !== 'fish') near = Math.min(near, Math.hypot(n.x - x, n.z - z))
    const v = Math.min(near, 2.6) * 2 - r * 0.25; if (v > bv) { bv = v; best = { x, z } }
  }
  return best
}
const EDGE = new Kit().box(0.3, 0.2, 0.62, '#a3a6ab', { p: [0, 0.04, -0.42], j: 0.06 }).box(0.26, 0.17, 0.55, '#8c8f96', { p: [0.03, 0.03, 0.3], j: 0.06 }).build()
const PEG = new Kit().log([0, 0, 0], [0, 0.55, 0], 0.04, '#d6b874', 4).ball(0.07, 0, '#ff4b33', { p: [0, 0.58, 0] }).build()
const LAMP = new Kit().cyl(0.05, 0.09, 1.9, 6, '#2b3037', { p: [0, 0.95, 0] }).box(0.32, 0.05, 0.32, '#2b3037', { p: [0, 2.24, 0] }).cone(0.2, 0.16, 4, '#2b3037', { p: [0, 2.33, 0], r: [0, 0.785, 0] }).build()
const LAMPLIT = new Kit().box(0.22, 0.3, 0.22, '#ffffff', { p: [0, 2.06, 0] }).build()
export function folkGeo(i: number) {
  const k = new Kit(), skin = ['#e2ab84', '#d9a273', '#c48b5e'][i % 3], top = ['#3f5fa8', '#4a6fb8', '#35508f'][i % 3], hair = ['#1c1c22', '#4a2f20', '#6b6b6b'][i % 3]
  k.cyl(0.19, 0.23, 0.56, 7, top, { p: [0, 0.92, 0] }).cyl(0.1, 0.09, 0.55, 6, '#33363c', { p: [0.11, 0.28, 0] }).cyl(0.1, 0.09, 0.55, 6, '#33363c', { p: [-0.11, 0.28, 0] }).ball(0.21, 1, skin, { p: [0, 1.42, 0] }).ball(0.225, 1, hair, { p: [0, 1.5, -0.04], s: [1, 0.8, 1] }).log([0.25, 1.12, 0], [0.32, 0.68, 0.08], 0.06, top).log([-0.25, 1.12, 0], [-0.32, 0.68, 0.08], 0.06, top)
  return k.build()
}
