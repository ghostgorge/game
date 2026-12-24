import * as THREE from 'three'
import type { Game } from '../core/game.ts'
import type { Island } from '../core/island.ts'

import type { ResNode } from '../core/types.ts'
import { REGION_IDS } from '../core/data/regions.ts'
import { Kit, lambert, rng } from './geo.ts'

function palmGeo(v: number) {
  const k = new Kit(), lean = 0.9 + v * 0.35, H = 4.6 + v * 0.7
  let px = 0, py = 0
  for (let i = 0; i < 6; i++) { const t = (i + 1) / 6, x = Math.pow(t, 1.8) * lean, y = t * H; k.log([px, py, 0], [x, y, 0], 0.2 - t * 0.09, i % 2 ? '#a07a52' : '#8f6b46', 6); px = x; py = y }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + v, c = Math.cos(a), s = Math.sin(a), L = 2.3 + (i % 3) * 0.25
    const col = i % 2 ? '#4fa04a' : '#3d8a44'
    // 每片叶两段：先扬后垂
    const m: [number, number, number] = [px + c * L * 0.55, py + 0.42, s * L * 0.55], e: [number, number, number] = [px + c * L, py - 0.55, s * L]
    const w = 0.34, nx = -s * w, nz = c * w
    k.quad([px, py + 0.05, 0], [m[0] + nx, m[1] - 0.12, m[2] + nz], [m[0], m[1] + 0.06, m[2]], [px, py + 0.12, 0], col)
    k.quad([px, py + 0.05, 0], [m[0] - nx, m[1] - 0.12, m[2] - nz], [m[0], m[1] + 0.06, m[2]], [px, py + 0.12, 0], col)
    k.quad([m[0] + nx, m[1] - 0.12, m[2] + nz], e, e, [m[0], m[1] + 0.06, m[2]], col)
    k.quad([m[0] - nx, m[1] - 0.12, m[2] - nz], e, e, [m[0], m[1] + 0.06, m[2]], col)
  }
  return { g: k.build(), top: [px, py] as const }
}
function treeGeo(v: number) {
  const k = new Kit(), H = 2.1 + v * 0.35, greens = ['#3f8f45', '#4d9c49', '#358044', '#5aa84e']
  k.log([0, 0, 0], [0.1, H, 0.05], 0.24, '#6f5138', 6).log([0.05, H * 0.7, 0], [0.75, H * 1.12, 0.2], 0.09, '#6f5138', 4)
  k.ball(1.25, 1, greens[v % 4], { p: [0.05, H + 0.75, 0], s: [1.1, 0.82, 1.1], j: 0.16 })
  k.ball(0.85, 1, greens[(v + 1) % 4], { p: [0.95, H + 0.5, 0.35], s: [1, 0.8, 1], j: 0.12 })
  k.ball(0.8, 1, greens[(v + 2) % 4], { p: [-0.75, H + 0.55, -0.4], s: [1, 0.85, 1], j: 0.12 })
  k.ball(0.65, 1, greens[(v + 3) % 4], { p: [0.15, H + 1.55, 0.1], j: 0.12 })
  return k.build()
}
const bushGeo = () => new Kit().ball(0.62, 1, '#4b9a4a', { p: [0, 0.38, 0], s: [1.1, 0.85, 1.05], j: 0.12 }).ball(0.45, 1, '#5cab50', { p: [0.42, 0.32, 0.25], j: 0.1 }).ball(0.42, 1, '#418b45', { p: [-0.4, 0.3, -0.2], j: 0.1 }).build()
function reedGeo() {
  const k = new Kit()
  for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.09, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.9 + (i % 5) * 0.14, dx = Math.cos(a) * 0.38, dz = Math.sin(a) * 0.38; k.quad([x - 0.05, 0, z], [x + 0.05, 0, z], [x + dx + 0.02, h, z + dz], [x + dx - 0.02, h, z + dz], i % 2 ? '#a9bf5c' : '#8fae4d') }
  return k.build()
}
function herbGeo() {
  const k = new Kit()
  for (let i = 0; i < 6; i++) { const a = i * 1.047, c = Math.cos(a), s = Math.sin(a); k.quad([0, 0.02, 0], [c * 0.3 - s * 0.12, 0.24, s * 0.3 + c * 0.12], [c * 0.52, 0.2, s * 0.52], [c * 0.3 + s * 0.12, 0.24, s * 0.3 - c * 0.12], '#4fae7c') }
  k.log([0, 0, 0], [0, 0.55, 0], 0.025, '#4fae7c', 3)
  for (let i = 0; i < 5; i++) { const a = i * 1.257; k.ball(0.075, 0, '#e9e4ff', { p: [Math.cos(a) * 0.11, 0.58, Math.sin(a) * 0.11] }) }
  k.ball(0.065, 0, '#ffd166', { p: [0, 0.62, 0] })
  return k.build()
}
const rockGeo = () => new Kit().ball(0.72, 0, '#8c8f96', { p: [0, 0.36, 0], s: [1.15, 0.85, 1], j: 0.2 }).ball(0.45, 0, '#9da0a5', { p: [0.68, 0.2, 0.3], j: 0.14 }).ball(0.34, 0, '#7c7f87', { p: [-0.55, 0.16, 0.42], j: 0.1 }).build()
/** 矿脉：暗色岩体里嵌着一簇簇橙红的矿晶，和灰石堆一眼分得开 */
const veinGeo = () => { const k = new Kit().ball(0.8, 0, '#51485a', { p: [0, 0.4, 0], s: [1.2, 0.95, 1], j: 0.2 }).ball(0.5, 0, '#5f5468', { p: [0.7, 0.24, 0.35], j: 0.15 }).ball(0.42, 0, '#463e4e', { p: [-0.62, 0.2, 0.4], j: 0.12 }); for (const [x, y, z, h, a, b] of [[0.15, 0.85, 0.2, 0.75, 0.2, -0.15], [-0.2, 0.75, 0.3, 0.55, 0.4, 0.4], [0.45, 0.6, 0.45, 0.5, 0.6, -0.6], [-0.55, 0.42, 0.6, 0.42, 0.7, 0.3], [0.02, 0.8, -0.35, 0.5, -0.5, 0.1], [0.8, 0.42, 0.5, 0.36, 0.5, -0.7]] as const) k.cone(0.13, h, 5, x > 0.1 ? '#ff9a4a' : '#e0703a', { p: [x, y, z], r: [a, 0, b] }).cone(0.07, h * 0.6, 4, '#ffd08a', { p: [x + 0.13, y - 0.05, z + 0.06], r: [a + 0.2, 0, b - 0.3] }); return k.build() }
const scrapGeo = () => new Kit().box(1.2, 0.07, 0.8, '#8a5a3f', { p: [0, 0.22, 0], r: [0.25, 0.4, 0.3] }).box(0.8, 0.06, 0.65, '#5f7480', { p: [0.4, 0.34, 0.3], r: [-0.3, 1, 0.42] }).cyl(0.22, 0.22, 0.75, 8, '#a5543c', { p: [-0.45, 0.24, 0.2], r: [1.4, 0, 0.4] }).cyl(0.35, 0.35, 0.09, 8, '#6b7c86', { p: [0.1, 0.42, -0.4], r: [1, 0.3, 0] }).box(0.09, 0.09, 1.5, '#74523f', { p: [0.1, 0.3, 0.1], r: [0.35, 0.8, 0] }).build()
const driftGeo = () => new Kit().log([-0.95, 0.14, 0], [0.9, 0.17, 0.15], 0.16, '#b59b78', 6).log([-0.5, 0.13, 0.42], [0.75, 0.12, -0.3], 0.1, '#c6ad88', 5).log([0.3, 0.18, 0.1], [0.65, 0.6, 0.25], 0.05, '#b59b78', 4).build()
const stumpGeo = () => new Kit().cyl(0.23, 0.29, 0.34, 7, '#6f5138', { p: [0, 0.17, 0] }).cyl(0.2, 0.2, 0.03, 7, '#d3a877', { p: [0, 0.35, 0] }).build()
const boarGeo = () => new Kit().ball(0.5, 1, '#5b4638', { p: [0, 0.52, 0], s: [0.75, 0.72, 1.2] }).ball(0.3, 1, '#4c3a30', { p: [0, 0.52, 0.62], s: [0.85, 0.85, 1.1] }).cyl(0.1, 0.13, 0.2, 6, '#a57c68', { p: [0, 0.46, 0.94], r: [1.57, 0, 0] })
  .cone(0.035, 0.2, 4, '#f4eedd', { p: [0.13, 0.5, 0.88], r: [0.5, 0, -0.3] }).cone(0.035, 0.2, 4, '#f4eedd', { p: [-0.13, 0.5, 0.88], r: [0.5, 0, 0.3] })
  .box(0.1, 0.34, 0.1, '#3f3028', { p: [0.2, 0.17, 0.36] }).box(0.1, 0.34, 0.1, '#3f3028', { p: [-0.2, 0.17, 0.36] }).box(0.1, 0.34, 0.1, '#3f3028', { p: [0.2, 0.17, -0.36] }).box(0.1, 0.34, 0.1, '#3f3028', { p: [-0.2, 0.17, -0.36] })
  .cone(0.08, 0.16, 4, '#3f3028', { p: [0.15, 0.8, 0.5] }).cone(0.08, 0.16, 4, '#3f3028', { p: [-0.15, 0.8, 0.5] }).build()
const fishGeo = () => new Kit().ball(0.2, 0, '#2f6f8f', { s: [0.42, 0.42, 1.25] }).cone(0.13, 0.22, 4, '#3f86a6', { p: [0, 0, -0.32], r: [1.57, 0.78, 0], s: [1, 1, 0.35] }).build()

/** 资源点：每一类一个 InstancedMesh。数量、果实、树桩都直接反映模拟里的储量。 */
export class Flora {
  group = new THREE.Group()
  private inst = new Map<string, THREE.InstancedMesh>()
  private slot = new Map<number, { mesh: string; i: number }>()
  private rot = new Map<number, number>()
  private palmTop = palmGeo(0).top
  private isl: Island
  private fishN: ResNode[] = []; private boarN: ResNode[] = []; private fruitN: ResNode[] = []; private treeN: ResNode[] = []
  private scale = new Map<number, number>()
  private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private P = new THREE.Vector3(); private S = new THREE.Vector3(); private Y = new THREE.Vector3(0, 1, 0)

  constructor(g: Game) {
    this.isl = g.isl
    const by: Record<string, ResNode[]> = {}
    for (const n of g.s.nodes) {
      if (n.well || n.type === 'spring') continue
      const key = n.type === 'palm' ? 'palm' + (n.id % 2) : n.type === 'tree' ? 'tree' + (n.id % 3) : n.type
      ;(by[key] ??= []).push(n)
      this.rot.set(n.id, (n.id * 2.399) % 6.283)
    }
    const leaf = lambert({ sway: 0.055 }), stiff = lambert({}), grass = lambert({ sway: 0.2 })
    const make = (key: string, geo: THREE.BufferGeometry, mat: THREE.Material, count: number, shadow = true) => {
      if (!count) return
      const m = new THREE.InstancedMesh(geo, mat, count)
      m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false
      this.inst.set(key, m); this.group.add(m)
    }
    const geos: Record<string, [THREE.BufferGeometry, THREE.Material]> = {
      palm0: [palmGeo(0).g, leaf], palm1: [palmGeo(1).g, leaf], tree0: [treeGeo(0), leaf], tree1: [treeGeo(1), leaf], tree2: [treeGeo(2), leaf],
      bush: [bushGeo(), leaf], reed: [reedGeo(), grass], herb: [herbGeo(), grass], rock: [rockGeo(), stiff], vein: [veinGeo(), stiff], scrap: [scrapGeo(), stiff], drift: [driftGeo(), stiff],
    }
    for (const [key, list] of Object.entries(by)) {
      if (key === 'fish') { this.fishN = list; continue }
      if (key === 'boar') { this.boarN = list; continue }
      make(key, geos[key][0], geos[key][1], list.length)
      list.forEach((n, i) => this.slot.set(n.id, { mesh: key, i }))
    }
    this.treeN = g.s.nodes.filter(n => n.type === 'tree')
    make('stump', stumpGeo(), stiff, this.treeN.length)
    this.fruitN = g.s.nodes.filter(n => n.type === 'palm' || n.type === 'bush')
    const berry = new Kit().ball(0.13, 0, '#ffffff').build()
    make('fruit', berry, lambert({ sway: 0 }), this.fruitN.length * 5, false)
    const fm = this.inst.get('fruit')
    if (fm) this.fruitN.forEach((n, i) => { for (let k = 0; k < 5; k++) fm.setColorAt(i * 5 + k, new THREE.Color(n.type === 'palm' ? '#9a6a35' : ['#e8443a', '#d93b6a', '#f0872e'][n.id % 3])) })
    make('fish', fishGeo(), lambert({ mist: true }), Math.max(1, this.fishN.length * 7), false)
    make('boar', boarGeo(), lambert({}), Math.max(1, this.boarN.length * 3))
    this.decor()
    for (const n of g.s.nodes) this.put(n, true)
    this.fruits(); this.commit()
  }

  /** 纯装饰：草丛、蕨、小花、石子。不挡寻路、不可采集，个头也刻意更小。 */
  private decor() {
    const I = this.isl, r = rng(I.seed % 99991 + 3)
    const tuft = new Kit(); for (let i = 0; i < 5; i++) { const a = i * 1.256; tuft.quad([Math.cos(a) * 0.05 - 0.03, 0, Math.sin(a) * 0.05], [Math.cos(a) * 0.05 + 0.03, 0, Math.sin(a) * 0.05], [Math.cos(a) * 0.2, 0.34, Math.sin(a) * 0.2], [Math.cos(a) * 0.2, 0.34, Math.sin(a) * 0.2], i % 2 ? '#7fb851' : '#6aa648') }
    const fern = new Kit(); for (let i = 0; i < 7; i++) { const a = i * 0.9, c = Math.cos(a), s = Math.sin(a); fern.quad([0, 0.05, 0], [c * 0.45 - s * 0.15, 0.42, s * 0.45 + c * 0.15], [c * 0.95, 0.16, s * 0.95], [c * 0.45 + s * 0.15, 0.42, s * 0.45 - c * 0.15], i % 2 ? '#3f8a4b' : '#4b9a50') }
    const flower = new Kit().log([0, 0, 0], [0, 0.3, 0], 0.015, '#6aa648', 3).ball(0.09, 0, '#ffffff', { p: [0, 0.33, 0], s: [1, 0.55, 1] })
    const peb = new Kit().ball(0.17, 0, '#a6a39a', { p: [0, 0.05, 0], s: [1.2, 0.7, 1], j: 0.06 })
    const mangRoot = new Kit(); for (let i = 0; i < 6; i++) { const a = i * 1.047; mangRoot.log([Math.cos(a) * 0.75, -0.35, Math.sin(a) * 0.75], [Math.cos(a) * 0.12, 0.75, Math.sin(a) * 0.12], 0.05, '#7a5f48', 4) }
    const sets: [string, Kit, THREE.Material, number, (y: number, soil: number, reg: string, s: number) => boolean][] = [
      ['d_tuft', tuft, lambert({ sway: 0.35 }), 620, (y, s, _r, sl) => y > 1.3 && y < 9 && s > 0.2 && sl < 0.9],
      ['d_fern', fern, lambert({ sway: 0.15 }), 190, (y, s, q) => y > 1.8 && y < 9 && (q === 'jungle' || q === 'spring' || q === 'cave' || q === 'ruins') && s > 0.25],
      ['d_flower', flower, lambert({ sway: 0.3 }), 170, (y, s) => y > 1.7 && y < 8 && s > 0.4],
      ['d_peb', peb, lambert({}), 160, (y, _s, _r, sl) => y > 0.1 && sl < 1.2],
      ['d_root', mangRoot, lambert({}), 34, (y, _s, q) => q === 'mangrove' && y > -0.25 && y < 0.8],
    ]
    const fc = ['#ff8fab', '#ffd166', '#ffffff', '#c59bff', '#ff7a5c']
    for (const [key, kit, mat, n, ok] of sets) {
      const m = new THREE.InstancedMesh(kit.build(), mat, n); m.receiveShadow = true; m.frustumCulled = false; m.castShadow = key === 'd_root'
      let i = 0
      for (let t = 0; t < 16000 && i < n; t++) {
        const x = (r() - 0.5) * 132, z = (r() - 0.5) * 116, c = I.cellOf(x, z), y = I.height(x, z)
        if (!ok(y, I.soil[c], REGION_IDS[I.region[c]], I.slope(x, z)) || I.inPond(x, z, 1)) continue
        const s = 0.75 + r() * 0.7
        m.setMatrixAt(i, this.M.compose(this.P.set(x, y - 0.02, z), this.Q.setFromAxisAngle(this.Y, r() * 6.28), this.S.set(s, s, s)))
        if (key === 'd_flower') m.setColorAt(i, new THREE.Color(fc[Math.floor(r() * 5)]))
        i++
      }
      m.count = i; this.group.add(m)
    }

  }

  /** 结局镜头要让出视线走廊：走廊里的高树暂时收起 */
  lane: ((x: number, z: number) => boolean) | null = null
  setLane(g: Game, f: Flora['lane']) { this.lane = f; for (const n of g.s.nodes) if (n.type === 'palm' || n.type === 'tree') this.put(n, true); this.fruits(); this.commit() }
  private want(n: ResNode): number {
    if (this.lane && (n.type === 'palm' || n.type === 'tree') && this.lane(n.x, n.z)) return 0
    if (n.dead > 0) return 0
    if (n.type === 'tree') return 0.8 + 0.35 * ((n.id * 7) % 10) / 10
    if (n.type === 'palm') return 0.85 + ((n.id * 3) % 10) / 30
    if (n.type === 'vein') return 0.6 + 0.55 * (n.amt / n.max)
    if (n.type === 'rock' || n.type === 'scrap') return n.amt < 0.3 ? 0.18 : 0.55 + 0.6 * (n.amt / n.max)
    if (n.type === 'drift') return n.amt < 0.2 ? 0 : 0.6 + 0.4 * (n.amt / n.max)
    if (n.type === 'reed' || n.type === 'herb') return 0.35 + 0.75 * (n.amt / n.max)
    return 0.8 + ((n.id * 5) % 10) / 28
  }
  private put(n: ResNode, snap = false) {
    const sl = this.slot.get(n.id); if (!sl) return
    const w = this.want(n), cur = snap ? w : this.scale.get(n.id) ?? w
    this.scale.set(n.id, cur)
    const m = this.inst.get(sl.mesh)!, fall = n.type === 'tree' && n.dead > 0 ? 1 - cur : 0
    this.Q.setFromAxisAngle(this.Y, this.rot.get(n.id)!)
    if (fall > 0) this.Q.multiply(q2.setFromAxisAngle(X, fall * 1.5))
    m.setMatrixAt(sl.i, this.M.compose(this.P.set(n.x, this.isl.height(n.x, n.z) - 0.05, n.z), this.Q, this.S.setScalar(Math.max(cur, 0.0001))))
    m.instanceMatrix.needsUpdate = true
  }
  private fruits() {
    const m = this.inst.get('fruit'); if (!m) return
    this.fruitN.forEach((n, i) => {
      const y = this.isl.height(n.x, n.z), r = this.rot.get(n.id)!, s = this.want(n)
      for (let k = 0; k < 5; k++) {
        const on = n.amt > k * (n.max / 5) + 0.3
        const a = r + k * 1.256
        if (n.type === 'palm') { const [tx, ty] = this.palmTop; this.P.set(n.x + Math.cos(r) * tx * s + Math.cos(a) * 0.24, y + ty * s * (n.id % 2 ? 1.13 : 1) - 0.12, n.z - Math.sin(r) * tx * s * (n.id % 2 ? 1.3 : 1) + Math.sin(a) * 0.24) }
        else this.P.set(n.x + Math.cos(a) * 0.52 * s, y + (0.42 + (k % 2) * 0.24) * s, n.z + Math.sin(a) * 0.5 * s)
        m.setMatrixAt(i * 5 + k, this.M.compose(this.P, q2.identity(), this.S.setScalar(on ? (n.type === 'palm' ? 1.35 : 0.85) : 0.0001)))
      }
    })
    m.instanceMatrix.needsUpdate = true
  }
  private commit() {
    const st = this.inst.get('stump')
    if (st) { this.treeN.forEach((n, i) => st.setMatrixAt(i, this.M.compose(this.P.set(n.x, this.isl.height(n.x, n.z) - 0.04, n.z), q2.identity(), this.S.setScalar(n.dead > 0 ? 1.1 : 0.0001)))); st.instanceMatrix.needsUpdate = true }
  }

  update(g: Game, time: number, dt: number, tick: boolean) {
    for (const n of g.s.nodes) {
      const w = this.want(n), c = this.scale.get(n.id)
      if (c === undefined || Math.abs(c - w) < 0.004) continue
      this.scale.set(n.id, c + (w - c) * Math.min(1, dt * 3.2)); this.put(n)
    }
    if (tick) { this.fruits(); this.commit() }
    // 鱼群：看得见的鱼越少，说明被捕得越狠
    const fm = this.inst.get('fish')
    if (fm) {
      this.fishN.forEach((n, i) => {
        const num = Math.round((n.amt / n.max) * 7)
        for (let k = 0; k < 7; k++) {
          const a = time * (0.5 + (k % 3) * 0.12) * (n.id % 2 ? 1 : -1) + k * 0.9, r = 0.8 + (k % 4) * 0.42
          this.P.set(n.x + Math.cos(a) * r, -0.32 + Math.sin(time * 2 + k) * 0.05, n.z + Math.sin(a) * r)
          q2.setFromAxisAngle(this.Y, -a + (n.id % 2 ? 0 : Math.PI))
          fm.setMatrixAt(i * 7 + k, this.M.compose(this.P, q2, this.S.setScalar(k < num && g.regionOpen(n.region) ? 1.15 : 0.0001)))
        }
      })
      fm.instanceMatrix.needsUpdate = true
    }
    const bm = this.inst.get('boar')
    if (bm) {
      this.boarN.forEach((n, i) => {
        const num = Math.ceil((n.amt / n.max) * 3 - 0.15)
        for (let k = 0; k < 3; k++) {
          const p = time * 0.12 + n.id + k * 2.1, x = n.x + Math.sin(p) * 2.6 + Math.sin(p * 2.3) * 0.8, z = n.z + Math.cos(p * 1.3) * 2.4
          const dx = Math.cos(p) * 2.6 + Math.cos(p * 2.3) * 1.84, dz = -Math.sin(p * 1.3) * 3.12
          this.P.set(x, this.isl.height(x, z) + Math.abs(Math.sin(time * 5 + k)) * 0.04, z)
          bm.setMatrixAt(i * 3 + k, this.M.compose(this.P, q2.setFromAxisAngle(this.Y, Math.atan2(dx, dz)), this.S.setScalar(k < num && g.regionOpen(n.region) ? 1 : 0.0001)))
        }
      })
      bm.instanceMatrix.needsUpdate = true
    }
  }
}
const X = new THREE.Vector3(1, 0, 0), q2 = new THREE.Quaternion()
