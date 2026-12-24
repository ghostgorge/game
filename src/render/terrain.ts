import * as THREE from 'three'
import { G, HALF, HN, SIZE } from '../core/island.ts'
import type { Island } from '../core/island.ts'
import type { Game } from '../core/game.ts'
import { REGION_IDS } from '../core/data/regions.ts'
import { patch, shared } from './geo.ts'

const C = (h: string) => new THREE.Color(h)
const PAL = { deep: C('#1c6f86'), under: C('#cfc08a'), wet: C('#d9c28c'), sand: C('#f3e0ad'), dry: C('#c9cf7a'), grass: C('#8dbf55'), lush: C('#5a9f46'), forest: C('#3f8446'), rock: C('#87888d'), rockHi: C('#b4b1a8'), mud: C('#8d8258') }

export type OverlayId = 'none' | 'soil' | 'lee' | 'trail' | 'region'

export class Terrain {
  mesh: THREE.Mesh
  mask: THREE.DataTexture
  private maskData = new Uint8Array(G * G * 4)
  private shown = new Float32Array(G * G) // 雾散开的动画值
  private over: THREE.DataTexture
  private overData = new Uint8Array(G * G * 4)
  private uOverK = { value: 0 }
  overlay: OverlayId = 'none'
  private isl: Island

  constructor(isl: Island) {
    this.isl = isl
    const n = SIZE, pos = new Float32Array(n * n * 18), col = new Float32Array(n * n * 18)
    let k = 0
    const c = new THREE.Color(), H = isl.h
    const face = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => {
      const ya = H[az * HN + ax], yb = H[bz * HN + bx], yc = H[cz * HN + cx]
      const x = (ax + bx + cx) / 3 - HALF, z = (az + bz + cz) / 3 - HALF, y = (ya + yb + yc) / 3
      const ux = bx - ax, uy = yb - ya, uz = bz - az, vx = cx - ax, vy = yc - ya, vz = cz - az
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      const s = Math.hypot(nx, nz) / Math.max(1e-4, Math.abs(ny)) // 坡度
      this.tint(c, x, y, z, s)
      const P = [ax - HALF, ya, az - HALF, bx - HALF, yb, bz - HALF, cx - HALF, yc, cz - HALF]
      for (let i = 0; i < 9; i++) { pos[k + i] = P[i] }
      for (let i = 0; i < 3; i++) { col[k + i * 3] = c.r; col[k + i * 3 + 1] = c.g; col[k + i * 3 + 2] = c.b }
      k += 9
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if ((i + j) & 1) { face(i, j, i, j + 1, i + 1, j); face(i + 1, j, i, j + 1, i + 1, j + 1) }
      else { face(i, j, i, j + 1, i + 1, j + 1); face(i, j, i + 1, j + 1, i + 1, j) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    this.mask = new THREE.DataTexture(this.maskData, G, G)
    this.over = new THREE.DataTexture(this.overData, G, G)
    for (const t of [this.mask, this.over]) { t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true }
    shared.uMask.value = this.mask
    const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { terrain: true }, { uOver: { value: this.over }, uOverK: this.uOverK })
    this.mesh = new THREE.Mesh(g, mat)
    this.mesh.receiveShadow = true
    this.mesh.castShadow = false
  }

  private tint(c: THREE.Color, x: number, y: number, z: number, s: number) {
    const I = this.isl, n = I.noise.fbm(x * 0.16 + 7, z * 0.16 + 3, 3), cell = I.cellOf(x, z), soil = I.soil[cell], r = REGION_IDS[I.region[cell]]
    if (y < -0.05) c.copy(PAL.under).lerp(PAL.deep, Math.min(1, (-y) / 3.4))
    else if (y < 0.32) c.copy(PAL.wet)
    else {
      const e = y + (n - 0.5) * 1.5
      if (e < 1.25) c.copy(PAL.sand)
      else if (e < 1.7) c.copy(PAL.dry)
      else c.copy(PAL.grass).lerp(PAL.lush, THREE.MathUtils.clamp(soil * 1.5 - 0.3 + (n - 0.5), 0, 1))
      if ((r === 'jungle' || r === 'spring') && e >= 1.6) c.lerp(PAL.forest, 0.55 * THREE.MathUtils.clamp(n * 1.6 - 0.2, 0, 1))
      if (r === 'mangrove' && y < 1.6) c.lerp(PAL.mud, 0.6)
      const rock = THREE.MathUtils.smoothstep(s, 0.85, 1.35) + THREE.MathUtils.smoothstep(y, 9.5, 13) * 0.8
      if (rock > 0 && y > 1) c.lerp(y > 14 ? PAL.rockHi : PAL.rock, Math.min(1, rock))
    }
    const k = 0.95 + (((Math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1 + 1) % 1) * 0.1
    c.multiplyScalar(k)
  }

  /** 每帧推进迷雾消散；踩踏图每秒刷新几次就够 */
  update(g: Game, dt: number, tick: boolean) {
    let dirty = tick
    const I = this.isl, open = REGION_IDS.map(id => (this.showAll || g.regionOpen(id) ? 1 : 0))
    for (let c = 0; c < G * G; c++) {
      const want = I.h.length && open[I.region[c]] ? 1 : 0
      const v = this.shown[c]
      if (v !== want) { this.shown[c] = v < want ? Math.min(1, v + dt * 0.55) : 0; dirty = true }
    }
    if (dirty) {
      const D = this.maskData, tr = g.s.trail
      for (let c = 0; c < G * G; c++) { D[c * 4] = tr[c]; D[c * 4 + 1] = this.shown[c] * 255; D[c * 4 + 2] = I.road.has(c) ? 255 : 0; D[c * 4 + 3] = 255 }
      this.mask.needsUpdate = true
    }
    const k = this.overlay === 'none' ? 0 : 0.66
    this.uOverK.value += (k - this.uOverK.value) * Math.min(1, dt * 7)
    if (tick && this.overlay === 'trail') this.paint(g)
  }
  showAll = false // 标题画面：整座岛都看得见
  reveal(g: Game) { for (let c = 0; c < G * G; c++) this.shown[c] = this.showAll || g.regionOpen(REGION_IDS[this.isl.region[c]]) ? 1 : 0; this.update(g, 0, true) }

  setOverlay(id: OverlayId, g: Game) { if (id !== 'none') { this.overlay = id; this.paint(g) } else this.overlay = 'none' }
  private paint(g: Game) {
    const I = this.isl, D = this.overData, c = new THREE.Color()
    const lo = C('#e8d9a0'), hi = C(this.overlay === 'soil' ? '#2f6b2a' : this.overlay === 'lee' ? '#1d5f8f' : '#d1382a')
    const regs = ['#f0c987', '#c8776a', '#e6b85c', '#4fb3a5', '#3f8f4e', '#7a8f55', '#8b8d99', '#7a6ea8', '#d6704b', '#c79ad0', '#5f86c8'].map(C)
    for (let k = 0; k < G * G; k++) {
      const p = I.cellPos(k), land = I.height(p.x, p.z) > -0.2
      const v = this.overlay === 'soil' ? I.soil[k] : this.overlay === 'lee' ? I.lee[k] : g.s.trail[k] / 200
      if (this.overlay === 'region') c.copy(regs[I.region[k]]); else c.copy(lo).lerp(hi, Math.min(1, v))
      D[k * 4] = c.r * 255; D[k * 4 + 1] = c.g * 255; D[k * 4 + 2] = c.b * 255
      D[k * 4 + 3] = land ? (this.overlay === 'trail' ? Math.min(1, v * 3) * 255 : 255) : 0
    }
    this.over.needsUpdate = true
  }
}

/** 水下深度图：给海水着色器用 */
export function depthTexture(isl: Island): THREE.DataTexture {
  const D = new Uint8Array(HN * HN)
  for (let i = 0; i < HN * HN; i++) D[i] = Math.max(0, Math.min(255, ((isl.h[i] + 8) / 12) * 255))
  const t = new THREE.DataTexture(D, HN, HN, THREE.RedFormat)
  t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true
  return t
}
