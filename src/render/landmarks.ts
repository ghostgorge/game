import * as THREE from 'three'
import type { Game } from '../core/game.ts'
import type { RegionId } from '../core/types.ts'
import { REGION_IDS } from '../core/data/regions.ts'
import { Kit, lambert, plain } from './geo.ts'

const ST = '#8c8f96', ST2 = '#a3a6ab', RED = '#ff4b33', IRON = '#5f7480'

// ───────────────────────── 地标 ─────────────────────────
function wreckGeo() {
  const k = new Kit(), hull = '#8c3f34', rust = '#a5664a', wh = '#d9d5c8'
  // 侧倾的半截船：一圈圈船肋 + 船壳
  const ring = (z: number, w: number, h: number): [number, number, number][] => [[-w, h, z], [-w * 0.92, h * 0.35, z], [-w * 0.45, -0.5, z], [w * 0.45, -0.5, z], [w * 0.92, h * 0.35, z], [w, h, z]]
  const secs = [[-6.2, 0.5, 4.1], [-4.6, 1.7, 3.6], [-2.4, 2.4, 3.3], [0, 2.6, 3.2], [2.2, 2.6, 3.1]].map(([z, w, h]) => ring(z, w, h))
  for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < 5; j++) { if (i === 2 && j === 4) continue; k.quad(secs[i][j], secs[i][j + 1], secs[i + 1][j + 1], secs[i + 1][j], j === 0 || j === 4 ? (i % 2 ? hull : '#7c372e') : rust) }
  for (let i = 1; i < 4; i++) k.quad([secs[i][0][0], secs[i][0][1] - 0.2, secs[i][0][2]], [secs[i][5][0], secs[i][5][1] - 0.2, secs[i][5][2]], [secs[i + 1][5][0], secs[i + 1][5][1] - 0.2, secs[i + 1][5][2]], [secs[i + 1][0][0], secs[i + 1][0][1] - 0.2, secs[i + 1][0][2]], i % 2 ? '#a58d6b' : '#947d5e')
  for (const z of [2.9, 3.7, 4.5]) k.log([-2.3 + (z - 2.9) * 0.3, 2.6 - (z - 2.9) * 0.7, z], [-1.2, -0.4, z], 0.1, rust, 4).log([2.3 - (z - 2.9) * 0.3, 2.3 - (z - 2.9) * 0.7, z], [1.2, -0.4, z], 0.1, rust, 4)
  k.box(2.6, 1.6, 2.2, wh, { p: [0, 3.85, 0.6] }).box(2.8, 0.14, 2.5, '#bfbbae', { p: [0, 4.7, 0.6] })
  for (let i = 0; i < 3; i++) k.box(0.5, 0.42, 0.05, '#2b3a44', { p: [-0.8 + i * 0.8, 4.05, -0.52] })
  k.cyl(0.45, 0.5, 1.5, 9, RED, { p: [0.2, 5.4, 1.1], r: [0.12, 0, 0] }).cyl(0.47, 0.47, 0.25, 9, '#23262b', { p: [0.2, 6.02, 1.18], r: [0.12, 0, 0] })
  k.log([0, 3.1, -3.4], [0.3, 7.2, -3.7], 0.1, '#6b5a4c').log([0.3, 7.2, -3.7], [2.6, 5.2, -2.4], 0.06, '#6b5a4c')
  return k.build()
}
function lighthouseGeo() {
  const k = new Kit()
  k.cyl(2.3, 2.7, 0.7, 12, ST, { p: [0, 0.3, 0] })
  for (let i = 0; i < 5; i++) k.cyl(1.72 - i * 0.12, 1.84 - i * 0.12, 1.55, 12, i % 2 ? '#c9443a' : '#efeadd', { p: [0, 1.4 + i * 1.55, 0] })
  for (let i = 0; i < 6; i++) k.box(0.6, 0.5 + (i * 7 % 5) * 0.22, 0.36, i % 2 ? '#efeadd' : '#d9d3c2', { p: [Math.cos(i * 1.047) * 1.05, 8.6, Math.sin(i * 1.047) * 1.05], r: [0, -i * 1.047, 0], j: 0.12 })
  k.cyl(1.35, 1.35, 0.14, 12, IRON, { p: [0, 8.45, 0] }).cyl(0.45, 0.5, 1.3, 8, '#cdeff2', { p: [0, 9.2, 0] }).cone(0.95, 0.75, 8, '#8c3f34', { p: [0.12, 10.25, 0], r: [0.12, 0, 0.16] })
  k.box(0.9, 1.6, 0.25, '#5b4638', { p: [0, 1.4, 1.75] }).box(0.5, 0.3, 0.06, '#d6a24a', { p: [0, 2.45, 1.74] })
  k.box(0.35, 0.6, 0.2, '#2b3a44', { p: [0, 4.6, 1.5] }).box(0.35, 0.6, 0.2, '#2b3a44', { p: [0, 7, 1.32] })
  for (let i = 0; i < 7; i++) k.ball(0.4, 0, i % 2 ? '#d9d3c2' : ST, { p: [2.6 + Math.cos(i * 2.1) * 1.1, 0.2, Math.sin(i * 1.7) * 1.9], j: 0.2 })
  k.box(2.2, 1.6, 1.8, '#d9d3c2', { p: [-2.9, 0.8, -0.4] }).quad([-4.1, 1.6, -1.4], [-1.7, 1.6, -1.4], [-1.7, 2.3, -0.4], [-4.1, 2.3, -0.4], '#8c3f34').quad([-4.1, 1.6, 0.6], [-1.7, 1.6, 0.6], [-1.7, 2.3, -0.4], [-4.1, 2.3, -0.4], '#7c372e')
  return k.build()
}
function statueGeo(i: number) {
  const k = new Kit(), c = i % 2 ? '#8f8d84' : '#7f7e78'
  k.box(1.5, 0.35, 1.2, '#6f6e69', { p: [0, 0.15, 0], j: 0.1 }).box(1.05, 1.7, 0.75, c, { p: [0, 1.1, 0], j: 0.1 }).box(0.92, 1.5, 0.8, c, { p: [0, 2.65, 0.03], j: 0.08 }).box(0.98, 0.2, 0.3, '#6b6a64', { p: [0, 3.0, 0.4] }).box(0.2, 0.62, 0.26, '#99978d', { p: [0, 2.62, 0.5] }).box(0.44, 0.1, 0.12, '#5c5b56', { p: [0, 2.16, 0.45] })
  k.box(0.14, 0.75, 0.3, c, { p: [0.53, 2.6, 0] }).box(0.14, 0.75, 0.3, c, { p: [-0.53, 2.6, 0] }).ball(0.45, 0, '#5d8f4b', { p: [0.2, 3.42, -0.05], s: [1.1, 0.35, 0.9] })
  return k.build()
}
function caveGeo() {
  const k = new Kit(), c = ['#7a7c82', '#8c8f96', '#6b6d73']
  for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; k.ball(1.25, 0, c[i % 3], { p: [Math.cos(a) * 2.7, Math.sin(a) * 2.9 + 0.1, 0], s: [1, 1.05, 1.5], j: 0.35 }) }
  for (let i = 0; i < 7; i++) k.ball(1.9, 0, c[i % 3], { p: [Math.cos(i * 0.9) * 2.6, 1.6 + (i % 3) * 1.1, -2.6 - (i % 2) * 1.2], j: 0.5 })
  k.quad([-2.1, 0, -0.5], [2.1, 0, -0.5], [1.5, 2.7, -0.5], [-1.5, 2.7, -0.5], '#101418')
  k.cone(0.22, 0.8, 5, '#5b5d63', { p: [-0.7, 2.5, 0.2], r: [Math.PI, 0, 0] }).cone(0.16, 0.6, 5, '#5b5d63', { p: [0.5, 2.6, 0.1], r: [Math.PI, 0, 0] })
  return k.build()
}
function shipGeo() {
  const k = new Kit(), hull = '#16324a', red = '#d8412f', wh = '#f4f6f5'
  const sec = (z: number, w: number, top: number): [number, number, number][] => [[-w, top, z], [-w * 0.95, 0.4, z], [-w * 0.55, -2.4, z], [w * 0.55, -2.4, z], [w * 0.95, 0.4, z], [w, top, z]]
  const S = [[-27, 4.6, 5.2], [-24, 5.4, 4.8], [-10, 5.8, 4.3], [8, 5.8, 4.3], [19, 4.4, 5], [25, 2.1, 6.1], [29, 0.25, 7]].map(([z, w, t]) => sec(z, w, t))
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < 5; j++) k.quad(S[i][j], S[i][j + 1], S[i + 1][j + 1], S[i + 1][j], j === 1 || j === 2 || j === 3 ? red : hull)
  k.quad(S[0][0], S[0][5], S[0][4], S[0][1], hull)
  for (let i = 0; i < S.length - 1; i++) k.quad([S[i][0][0], S[i][0][1] - 0.6, S[i][0][2]], [S[i][5][0], S[i][5][1] - 0.6, S[i][5][2]], [S[i + 1][5][0], S[i + 1][5][1] - 0.6, S[i + 1][5][2]], [S[i + 1][0][0], S[i + 1][0][1] - 0.6, S[i + 1][0][2]], '#b98a5a')
  k.box(9.2, 2.6, 22, wh, { p: [0, 5.2, -9] }).box(8.2, 2.4, 17, wh, { p: [0, 7.7, -9.5] }).box(7, 2.2, 10, wh, { p: [0, 10, -6.5] }).box(7.6, 0.3, 10.8, '#dfe6e6', { p: [0, 11.2, -6.5] }).box(8.4, 1.9, 3, wh, { p: [0, 12.2, -3] }).box(8.5, 0.8, 3.1, '#1f3442', { p: [0, 12.4, -2.95] })
  for (const [y, n, z0, w] of [[5.4, 12, -19, 4.62], [7.9, 9, -17, 4.12]] as const) for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.box(0.08, 0.75, 0.95, '#ffd98a', { p: [s * w, y, z0 + i * 1.75] })
  k.cyl(1.5, 1.8, 5, 12, red, { p: [0, 13, -11], s: [1, 1, 1.35] }).cyl(1.54, 1.6, 0.9, 12, wh, { p: [0, 14, -11], s: [1, 1, 1.35] }).cyl(1.52, 1.52, 0.7, 12, '#23262b', { p: [0, 15.4, -11], s: [1, 1, 1.35] })
  k.log([0, 4, 16], [0, 13, 15], 0.22, wh, 6).log([0, 7, 15.6], [0, 11, 22], 0.13, wh, 5).log([0, 13, -3], [0, 17, -3.3], 0.13, wh, 5)
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(0.9, 0.7, 3, '#ff7a3c', { p: [s * 4.9, 6.8, -16 + i * 5] })
  for (let i = 0; i < 6; i++) k.box(2.2, 1.6, 2.4, ['#4fb3a5', '#e6b85c', '#c8776a'][i % 3], { p: [(i % 2 ? 1.2 : -1.2), 4.7, 3 + Math.floor(i / 2) * 2.7] })
  return k.build()
}

export class Landmarks {
  group = new THREE.Group()
  ship: THREE.Mesh
  boat: THREE.Mesh
  shipLight: THREE.Mesh
  magma: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>
  anchors: Partial<Record<RegionId, THREE.Vector3>> = {}
  constructor(g: Game) {
    const mat = lambert({}), I = g.isl, m = I.mirror
    const put = (geo: THREE.BufferGeometry, x: number, z: number, rot = 0, s = 1, dy = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, Math.max(I.height(x, z), -0.8) + dy, z); o.rotation.y = rot; o.scale.setScalar(s); o.castShadow = o.receiveShadow = true; this.group.add(o); return o }
    const w = I.center('wreck'), wk = put(wreckGeo(), w.x + 7.5 * m, w.z + 5.5, m * 2.2, 1.12, 0.1); wk.rotation.z = 0.2 * m; wk.rotation.x = -0.08
    const l = I.center('lighthouse'); put(lighthouseGeo(), l.x + 2.5 * m, l.z - 5, -m * 0.7, 1.05)
    const r = I.center('ruins'); for (let i = 0; i < 7; i++) { const o = put(statueGeo(i), r.x + (i - 3) * 2.7, r.z - 5.5 + Math.abs(i - 3) * 0.35, Math.PI + (i - 3) * 0.05, 0.95 + (i * 37 % 10) / 40); if (i === 5) o.rotation.z = 0.24 }
    const c = I.center('cave'); put(caveGeo(), c.x - 2.5 * m, c.z - 6, m * 0.35, 1.1)
    // 泉水潭边的石块与小瀑布
    // 火山口：平时黑洞洞的，山醒的时候会红
    const cr = I.crater(), vk = new Kit(), pt = (a: number, r: number, y: number): [number, number, number] => [Math.cos(a) * r * (1 + Math.sin(a * 5) * 0.06), y + Math.sin(a * 3 + 1) * 0.22, Math.sin(a) * r * (1 + Math.cos(a * 4) * 0.06)]
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832, b = ((i + 1) / 14) * 6.2832, q = i % 2 ? '#7f776b' : '#8b8375'; vk.quad(pt(b, 5.2, -5.4), pt(a, 5.2, -5.4), pt(a, 2.5, 0.5), pt(b, 2.5, 0.5), q).quad(pt(b, 2.5, 0.5), pt(a, 2.5, 0.5), pt(a, 1.9, 0.55), pt(b, 1.9, 0.55), '#a0978a').quad(pt(b, 1.9, 0.55), pt(a, 1.9, 0.55), pt(a, 1.2, 0.12), pt(b, 1.2, 0.12), '#2a2325') }
    vk.cyl(1.35, 1.35, 0.1, 12, '#171214', { p: [0, 0.16, 0] }); put(vk.build(), cr.x, cr.z)
    this.magma = new THREE.Mesh(new THREE.CircleGeometry(1.5, 14), new THREE.MeshBasicMaterial({ color: '#ff7a2a', transparent: true, opacity: 0 })); this.magma.rotation.x = -Math.PI / 2; this.magma.position.set(cr.x, cr.y + 0.32, cr.z); this.group.add(this.magma)
    const p = I.pond, rk = new Kit(); for (let i = 0; i < 15; i++) { const a = i * 0.42 + 0.2; if (i % 4 === 1) continue; rk.ball(0.5 + (i % 3) * 0.2, 0, i % 2 ? ST : '#7c7f87', { p: [Math.cos(a) * (p.r + 0.7), 0.1, Math.sin(a) * (p.r + 0.7)], j: 0.25 }) }
    for (let i = 0; i < 6; i++) rk.ball(1.1, 0, i % 2 ? ST : ST2, { p: [Math.cos(4.6 + i * 0.16 - 0.4) * (p.r + 1.3), 0.6 + (i % 3) * 0.75, Math.sin(4.6 + i * 0.16 - 0.4) * (p.r + 1.3)], j: 0.4 })
    for (let i = 0; i < 9; i++) { const a = i * 0.698; rk.cyl(0.35, 0.35, 0.03, 7, '#4b9a4a', { p: [Math.cos(a * 1.7) * (1.6 + (i % 3)), 0.06, Math.sin(a * 1.7) * (1.6 + (i % 3))] }); if (i % 3 === 0) rk.ball(0.14, 0, '#ff9ec4', { p: [Math.cos(a * 1.7) * (1.6 + (i % 3)), 0.15, Math.sin(a * 1.7) * (1.6 + (i % 3))], s: [1, 0.7, 1] }) }
    const pr = new THREE.Mesh(rk.build(), mat); pr.position.set(p.x, p.y, p.z); pr.castShadow = pr.receiveShadow = true; this.group.add(pr)
    // 营地：救生艇与铜牌、渗水坑
    const ca = I.center('camp'), bk = new Kit()
    const sc = (z: number, w2: number, h: number): [number, number, number][] => [[-w2, h, z], [-w2 * 0.6, 0, z], [w2 * 0.6, 0, z], [w2, h, z]]
    const bs = [[-1.9, 0.55, 0.62], [-0.6, 0.85, 0.55], [0.9, 0.8, 0.58], [2.1, 0.08, 0.85]].map(([z, a, h]) => sc(z, a, h))
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) bk.quad(bs[i][j], bs[i][j + 1], bs[i + 1][j + 1], bs[i + 1][j], j === 1 ? '#d9713a' : '#ff7a3c')
    bk.quad(bs[0][0], bs[0][1], bs[0][2], bs[0][3], '#e0682f').box(1.35, 0.07, 0.3, '#f1ede1', { p: [0, 0.42, -0.4] }).box(1.25, 0.07, 0.3, '#f1ede1', { p: [0, 0.44, 0.7] })
    const bz = this.shore(g, ca.x + 12 * m, ca.z + 9)
    const lb = put(bk.build(), bz.x, bz.z, 0.5 * m, 1.25, 0.05); lb.rotation.z = 0.14
    const sp = g.s.nodes.find(n => n.type === 'spring' && n.region === 'camp' && !n.well)
    if (sp) { const s2 = new Kit().cyl(0.85, 0.7, 0.1, 10, '#57b4cf', { p: [0, 0.08, 0] }); for (let i = 0; i < 9; i++) s2.ball(0.24, 0, i % 2 ? ST : '#b39c72', { p: [Math.cos(i * 0.7) * 0.95, 0.06, Math.sin(i * 0.7) * 0.95], j: 0.1 }); put(s2.build(), sp.x, sp.z) }
    // 大船与小艇
    const pm = plain()
    this.ship = new THREE.Mesh(shipGeo(), pm); this.ship.visible = false; this.ship.castShadow = false
    this.boat = new THREE.Mesh(bk.build(), pm); this.boat.scale.setScalar(1.5); this.boat.visible = false
    this.shipLight = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c4', fog: false })); this.shipLight.position.set(0, 17.2, -3.3); this.ship.add(this.shipLight)
    this.group.add(this.ship, this.boat)
    for (const id of REGION_IDS) { const q = I.center(id); this.anchors[id] = new THREE.Vector3(q.x, Math.max(0.5, I.height(q.x, q.z)) + (id === 'mountain' ? 7 : 4.5), q.z) }
  }
  private shore(g: Game, x: number, z: number) { let zz = z; while (g.isl.height(x, zz) > 0.45 && zz < 78) zz += 0.5; return { x, z: zz } }

  /** 第 58 天起，大船从南面海平线慢慢驶近 */
  updateShip(g: Game, time: number, arrive: number) {
    // 无尽模式里船每 60 天来一回：第 58 天露面，第 61 天驶远
    const s = g.s.t - g.cycle * 1440, t0 = 57 * 24 + 6, t1 = 59 * 24 + 7, gone = g.cycle > 0 && s < 34 ? s / 34 : -1
    const c = g.isl.center('camp')
    this.ship.visible = s >= t0 || arrive > 0 || gone >= 0
    if (!this.ship.visible) return
    const k = gone >= 0 ? 1 - gone : THREE.MathUtils.clamp((s - t0) / (t1 - t0), 0, 1)
    const far = 395, near = 178, z = THREE.MathUtils.lerp(far, near, Math.pow(k, 0.9)) - arrive * 74
    this.boat.visible = false
    const x = c.x + (70 * (1 - k) + 22) * g.isl.mirror - arrive * 14 * g.isl.mirror
    this.ship.position.set(x, 0.5 + Math.sin(time * 0.7) * 0.25, z)
    this.ship.rotation.set(Math.sin(time * 0.6) * 0.008, Math.PI + g.isl.mirror * (0.25 + arrive * 1.0), Math.sin(time * 0.5) * 0.015)
    this.boat.visible = arrive > 0.35
    if (this.boat.visible) { const b = THREE.MathUtils.clamp((arrive - 0.35) / 0.65, 0, 1); const bz = THREE.MathUtils.lerp(z - 10, c.z + 25, b), bx = THREE.MathUtils.lerp(x, c.x + 3, b); this.boat.position.set(bx, 0.02 + Math.sin(time * 1.6) * 0.09, bz); this.boat.rotation.set(Math.sin(time * 1.3) * 0.04, Math.PI, 0) }
  }
}
