import { makeNoise, rand } from './rng.ts'
import type { RngHolder } from './rng.ts'
import { REGIONS, REGION_IDS } from './data/regions.ts'
import { NODES } from './data/defs.ts'
import type { NodeType, RegionId, ResNode } from './types.ts'

export const SIZE = 160 // 世界边长（米）
export const HALF = SIZE / 2
export const HN = SIZE + 1 // 高度图采样点数（1 米一格）
export const G = 100 // 寻路网格边长
export const CELL = SIZE / G
const HEAP = new Int32Array(G * G * 8), KEY = new Float64Array(G * G * 8)

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** 由种子完全决定的岛屿：高度、区域、土壤、寻路代价。不进存档。 */
export class Island {
  readonly seed: number
  readonly mirror: number // ±1：按种子左右镜像，同一套地貌记忆不能照搬
  readonly h: Float32Array
  readonly region: Uint8Array // 每格所属区域下标
  readonly walk: Uint8Array
  readonly soil: Float32Array // 0..1 肥力
  readonly lee: Float32Array // 0..1 背风程度
  readonly noise: ReturnType<typeof makeNoise>
  readonly pond: { x: number; z: number; r: number; y: number }
  private fields = new Map<number, Float32Array>()
  private blocked = new Set<number>()
  trailRef: number[] | null = null
  road = new Set<number>() // 已铺好的路
  roadCost = 0.67 // 走路上一格的代价，车越好越低

  constructor(seed: number) {
    this.seed = seed
    this.mirror = seed & 1 ? -1 : 1
    this.noise = makeNoise(seed)
    const sp = this.center('spring')
    this.pond = { x: sp.x, z: sp.z, r: 5.2, y: 3.05 }
    this.h = new Float32Array(HN * HN)
    for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) this.h[j * HN + i] = this.shape(i - HALF, j - HALF)
    this.region = new Uint8Array(G * G)
    this.walk = new Uint8Array(G * G)
    this.soil = new Float32Array(G * G)
    this.lee = new Float32Array(G * G)
    this.buildGrid()
  }

  center(id: RegionId) { const r = REGIONS[id]; return { x: r.x * this.mirror, z: r.z } }

  private shape(wx: number, z: number): number {
    const x = wx * this.mirror
    const { fbm } = this.noise
    const ang = Math.atan2(z, x)
    // 海岸线：低频噪声让轮廓有海湾和岬角
    const R = 57 + (fbm(Math.cos(ang) * 1.6 + 5, Math.sin(ang) * 1.6 + 5, 3) - 0.5) * 20 + 5 * Math.cos(ang * 2 + 0.4)
    const d = Math.hypot(x, z) / R
    let y = d < 1 ? 5.4 * Math.pow(1 - Math.pow(d, 2.4), 1.25) : -7 * smooth(1, 1.45, d) - (d - 1) * 5
    const inland = smooth(1, 0.6, d)
    y += (fbm(x * 0.055 + 20, z * 0.055 + 20, 4) - 0.48) * 5.5 * inland
    // 黑石山
    const md = Math.hypot((x - 9) / 1.15, z + 25)
    const ridge = 1 - Math.abs(fbm(x * 0.09 + 3, z * 0.09 + 9, 3) * 2 - 1)
    y += Math.exp(-Math.pow(md / 12.5, 2)) * (13 + ridge * 11)
    const flat = (cx: number, cz: number, r: number, ty: number, k = 1) => {
      const q = Math.hypot(x - cx, z - cz) / r
      y = lerp(y, ty + (fbm(x * 0.12, z * 0.12, 2) - 0.5) * 0.7, k * smooth(1, 0.45, q))
    }
    flat(4, 36, 15, 1.5)
    flat(-30, 34, 13, 1.3, 0.9)
    flat(-11, 7, 14, 3.5, 0.95)
    flat(22, 10, 12, 4.2, 0.6)
    flat(-45, 1, 15, 0.35, 0.95)
    flat(-20, -24, 10, 5.2, 0.9)
    flat(10, -13, 9, 7.5, 0.7)
    flat(45, -12, 13, 5.2, 0.95)
    flat(26, -39, 13, 5.6, 0.95)
    flat(-5, -46, 11, 1.7, 0.92)
    // 通往沉船礁的沙嘴
    const t = clamp(((x - 14) * 20 + (z - 38) * 6) / 436, 0, 1)
    const sd = Math.hypot(x - (14 + 20 * t), z - (38 + 6 * t))
    if (sd < 9) y = lerp(y, 0.5 - t * 0.35, smooth(9, 3.4, sd))
    if (Math.hypot(x - 34, z - 42) < 9) y = lerp(y, 0.25, smooth(9, 3, Math.hypot(x - 34, z - 42)))
    // 泉水潭
    const pd = Math.hypot(x + 11, z - 7)
    if (pd < 7.5) y = Math.min(y, lerp(1.4, 3.4, smooth(3.2, 6.6, pd)))
    // 近岸坡度放缓，形成沙滩
    if (y > -1.4 && y < 1.2) y = y > 0 ? y * 0.75 + 0.02 : y * 0.62
    return y
  }

  /** 双线性采样地表高度 */
  height(x: number, z: number): number {
    const fx = clamp(x + HALF, 0, SIZE - 0.001), fz = clamp(z + HALF, 0, SIZE - 0.001)
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j
    const a = this.h[j * HN + i], b = this.h[j * HN + i + 1], c = this.h[(j + 1) * HN + i], d = this.h[(j + 1) * HN + i + 1]
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
  }
  slope(x: number, z: number): number {
    return Math.hypot(this.height(x + 0.9, z) - this.height(x - 0.9, z), this.height(x, z + 0.9) - this.height(x, z - 0.9)) / 1.8
  }
  cellOf(x: number, z: number): number {
    return clamp(Math.floor((z + HALF) / CELL), 0, G - 1) * G + clamp(Math.floor((x + HALF) / CELL), 0, G - 1)
  }
  cellPos(c: number) { return { x: ((c % G) + 0.5) * CELL - HALF, z: (Math.floor(c / G) + 0.5) * CELL - HALF } }
  regionAt(x: number, z: number): RegionId { return REGION_IDS[this.region[this.cellOf(x, z)]] }
  inPond(x: number, z: number, pad = 0) { return Math.hypot(x - this.pond.x, z - this.pond.z) < this.pond.r + pad }

  private buildGrid() {
    const cs = REGION_IDS.map(id => this.center(id))
    const camp = this.center('camp')
    for (let c = 0; c < G * G; c++) {
      const { x, z } = this.cellPos(c)
      const y = this.height(x, z)
      // 区域：带扰动的最近中心
      const wx = x + (this.noise.fbm(x * 0.07 + 50, z * 0.07, 2) - 0.5) * 16
      const wz = z + (this.noise.fbm(x * 0.07, z * 0.07 + 50, 2) - 0.5) * 16
      let best = 0, bd = 1e9
      for (let i = 0; i < cs.length; i++) {
        let d = Math.hypot(wx - cs[i].x, wz - cs[i].z)
        if (REGION_IDS[i] === 'wreck') d *= 1.35
        if (REGION_IDS[i] === 'camp') d *= 0.92
        if (d < bd) { bd = d; best = i }
      }
      this.region[c] = best
      const s = this.slope(x, z)
      const steep = Math.hypot(x - camp.x, z - camp.z) < 60 ? 1.15 : 1.25
      this.walk[c] = y > -0.32 && s < steep && !this.inPond(x, z, -0.6) ? 1 : 0
      const pd = Math.hypot(x - this.pond.x, z - this.pond.z)
      const damp = smooth(26, 6, pd)
      const sand = smooth(0.9, 2.4, y)
      const high = smooth(10, 6, y)
      this.soil[c] = clamp((0.12 + 0.5 * sand * (0.55 + this.noise.fbm(x * 0.08 + 90, z * 0.08, 3)) + 0.42 * damp) * high * (0.3 + 0.7 * sand), 0, 1)
      // 背风：季风来自西南，上风向 24 米内地势越高越背风
      let shield = 0
      for (let k = 1; k <= 8; k++) shield = Math.max(shield, (this.height(x - 2.1 * k * this.mirror, z + 2.1 * k) - y) / (2 + k * 0.5))
      this.lee[c] = clamp(0.28 + shield * 0.9 + (REGION_IDS[best] === 'jungle' || REGION_IDS[best] === 'spring' ? 0.18 : 0) - smooth(1.4, 0.6, y) * 0.2, 0, 1)
    }
    this.connect()
  }

  /** 保证每个区域中心都能从营地走到：走不通就沿直线凿一条小路 */
  private connect() {
    const start = this.cellOf(this.center('camp').x, this.center('camp').z)
    for (let pass = 0; pass < 3; pass++) {
      const f = this.computeField(start)
      let ok = true
      for (const id of REGION_IDS) {
        const c0 = this.center(id)
        const target = this.nearestWalk(id === 'spring' ? c0.x + 7 * this.mirror : c0.x, c0.z)
        if (f[target] < 1e8) continue
        ok = false
        const from = this.center(REGIONS[id].near[0] ?? 'camp')
        for (let k = 0; k <= 80; k++) {
          const x = lerp(from.x, c0.x, k / 80), z = lerp(from.z, c0.z, k / 80)
          if (this.inPond(x, z, 0)) continue
          const c = this.cellOf(x, z)
          for (const o of [0, 1, G, G + 1]) if (c + o < G * G && this.height(x, z) > -0.6) this.walk[c + o] = 1
        }
      }
      if (ok) break
    }
    // 走不到的孤立格子一律视为不可走
    const f = this.computeField(start)
    for (let c = 0; c < G * G; c++) if (f[c] > 1e8) this.walk[c] = 0
  }

  nearestWalk(x: number, z: number): number {
    const c0 = this.cellOf(x, z)
    if (this.walk[c0]) return c0
    const cx = c0 % G, cz = Math.floor(c0 / G)
    let best = c0, bd = 1e9
    for (let r = 1; r < 16 && best === c0; r++)
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue
        const a = cx + i, b = cz + j
        if (a < 0 || b < 0 || a >= G || b >= G || !this.walk[b * G + a]) continue
        const d = i * i + j * j
        if (d < bd) { bd = d; best = b * G + a }
      }
    return best
  }

  private stamp = ''
  setBlocked(cells: Set<number>) {
    // 只有障碍或道路真的变了才清缓存：升级、完工都会走到这里，寻路又是全局最热的函数
    let h = cells.size * 31 + this.road.size * 7919; for (const c of cells) h = (h + Math.imul(c, 2654435761)) | 0
    const k = h + '/' + this.roadCost
    this.blocked = cells
    if (k !== this.stamp) { this.stamp = k; this.refresh() }
  }
  /** 两点之间能不能直接走过去：短距离不必动用寻路场 */
  clear(x0: number, z0: number, x1: number, z1: number): boolean {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.8)
    for (let i = 1; i < n; i++) { const c = this.cellOf(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); if (!this.walk[c] || this.blocked.has(c)) return false }
    return true
  }
  /** 小路被踩出来后代价会变，隔一阵清一次缓存 */
  refresh() { this.fields.clear(); this.costs = null }

  private costs: Float32Array | null = null
  private costMap(): Float32Array {
    if (this.costs) return this.costs
    const m = new Float32Array(G * G)
    for (let c = 0; c < G * G; c++) m[c] = CELL * (Math.min(1 - (this.trailRef ? 0.3 * (this.trailRef[c] ?? 0) / 255 : 0), this.road.has(c) ? this.roadCost : 1) + (this.blocked.has(c) ? 9 : 0))
    return (this.costs = m)
  }

  /** 以 target 为终点的距离场（Dijkstra，定长二叉堆）。寻路是全局最热的函数，刻意写得朴素。 */
  private computeField(target: number): Float32Array {
    const dist = new Float32Array(G * G).fill(1e9), walk = this.walk, cost = this.costMap()
    const heap = HEAP, key = KEY
    let n = 0
    const push = (c: number, d: number) => {
      let i = n++
      while (i > 0) { const p = (i - 1) >> 1; if (key[p] <= d) break; heap[i] = heap[p]; key[i] = key[p]; i = p }
      heap[i] = c; key[i] = d
    }
    dist[target] = 0; push(target, 0)
    while (n > 0) {
      const c = heap[0], d = key[0]
      n--
      if (n > 0) {
        const lc = heap[n], ld = key[n]
        let i = 0
        for (;;) {
          let l = 2 * i + 1
          if (l >= n) break
          if (l + 1 < n && key[l + 1] < key[l]) l++
          if (key[l] >= ld) break
          heap[i] = heap[l]; key[i] = key[l]; i = l
        }
        heap[i] = lc; key[i] = ld
      }
      if (d > dist[c] + 1e-3) continue // dist 是 Float32，比较要留舍入余量
      const cx = c % G, cz = (c / G) | 0
      const w = cx > 0 && walk[c - 1] === 1, e = cx < G - 1 && walk[c + 1] === 1, u = cz > 0 && walk[c - G] === 1, s = cz < G - 1 && walk[c + G] === 1
      const go = (m: number, k: number) => { const nd = d + k * cost[m]; if (nd < dist[m] - 1e-3) { dist[m] = nd; push(m, nd) } }
      if (w) go(c - 1, 1)
      if (e) go(c + 1, 1)
      if (u) go(c - G, 1)
      if (s) go(c + G, 1)
      if (w && u && walk[c - G - 1] === 1) go(c - G - 1, 1.4142)
      if (e && u && walk[c - G + 1] === 1) go(c - G + 1, 1.4142)
      if (w && s && walk[c + G - 1] === 1) go(c + G - 1, 1.4142)
      if (e && s && walk[c + G + 1] === 1) go(c + G + 1, 1.4142)
    }
    return dist
  }
  field(target: number): Float32Array {
    let f = this.fields.get(target)
    if (!f) {
      if (this.fields.size > 260) this.fields.clear()
      f = this.computeField(target)
      this.fields.set(target, f)
    }
    return f
  }
  /** 两点间的步行距离（米） */
  distance(x0: number, z0: number, x1: number, z1: number): number {
    return this.field(this.nearestWalk(x1, z1))[this.nearestWalk(x0, z0)]
  }
  /** 从 (x,z) 朝目标走一步的方向上的下一个格心 */
  next(x: number, z: number, target: number): { x: number; z: number } | null {
    const f = this.field(target)
    const c = this.walk[this.cellOf(x, z)] ? this.cellOf(x, z) : this.nearestWalk(x, z)
    const cx = c % G, cz = (c / G) | 0
    let best = c, bd = f[c]
    if (bd > 1e8) return null
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const a = cx + i, b = cz + j
      if (a < 0 || b < 0 || a >= G || b >= G) continue
      const n = b * G + a
      if (i && j && (!this.walk[cz * G + a] || !this.walk[b * G + cx])) continue
      if (f[n] < bd) { bd = f[n]; best = n }
    }
    return this.cellPos(best)
  }

  /** 朝海的方向：码头、海堤盖下去时默认就对着浪 */
  seaward(x: number, z: number): number {
    let best = 0, bv = 1e9
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; let v = 0; for (const r of [2.5, 4.5, 7, 10]) v += this.height(x + Math.sin(a) * r, z + Math.cos(a) * r); if (v < bv) { bv = v; best = a } }
    return best
  }
  /** 山顶的火山口 */
  crater(): { x: number; z: number; y: number } {
    let b = 0; for (let i = 1; i < HN * HN; i++) if (this.h[i] > this.h[b]) b = i
    return { x: (b % HN) - HALF, z: Math.floor(b / HN) - HALF, y: this.h[b] }
  }
  private lavaCache: { x: number; z: number }[][] | null = null
  /** 熔岩会走的沟：从火山口沿最陡的方向往下，直到海边。盖房子避开它就烧不到 */
  lava(): { x: number; z: number }[][] {
    if (this.lavaCache) return this.lavaCache
    const c = this.crater()
    return (this.lavaCache = [1.35, 2.5].map(a0 => {
      let a = this.mirror > 0 ? a0 : Math.PI - a0, x = c.x + Math.cos(a) * 1.5, z = c.z + Math.sin(a) * 1.5
      const out = [{ x, z }]
      for (let i = 0; i < 70; i++) {
        let best = a, bv = 1e9
        for (let k = -4; k <= 4; k++) { const q = a + k * 0.2, v = this.height(x + Math.cos(q) * 2.4, z + Math.sin(q) * 2.4) + Math.abs(k) * 0.05; if (v < bv) { bv = v; best = q } }
        a = best; x += Math.cos(a) * 1.3; z += Math.sin(a) * 1.3
        out.push({ x, z })
        if (this.height(x, z) < -0.3 || this.inPond(x, z, 0) || Math.hypot(x, z) > 74) break
      }
      return out
    }))
  }
  /** 旧存档没有矿脉：按同样的规矩补撒几处 */
  addNodes(h: RngHolder, nodes: ResNode[], type: NodeType, region: RegionId, count: number) {
    const ri = REGION_IDS.indexOf(region), cells: number[] = [], d = NODES[type]
    for (let c = 0; c < G * G; c++) if (this.walk[c] && this.region[c] === ri) cells.push(c)
    let id = nodes.reduce((a, n) => Math.max(a, n.id), 0) + 1
    for (let t = 0; t < 500 && count > 0 && cells.length; t++) {
      const p = this.cellPos(cells[Math.floor(rand(h) * cells.length)])
      if (this.height(p.x, p.z) < 0.7 || this.inPond(p.x, p.z, 2.2) || nodes.some(n => Math.hypot(n.x - p.x, n.z - p.z) < 2.4)) continue
      nodes.push({ id: id++, type, x: p.x, z: p.z, wx: p.x, wz: p.z, region, max: d.max, regen: d.regen, amt: d.max, dead: 0 }); count--
    }
  }

  /** 撒资源点。开局调用一次，结果进存档。 */
  scatter(h: RngHolder): ResNode[] {
    const nodes: ResNode[] = []
    const camp = this.center('camp')
    const cellsBy: number[][] = REGION_IDS.map(() => [])
    for (let c = 0; c < G * G; c++) if (this.walk[c]) cellsBy[this.region[c]].push(c)
    const far = (x: number, z: number, d: number) => nodes.every(n => Math.hypot(n.x - x, n.z - z) > d)
    let id = 0
    const add = (type: NodeType, x: number, z: number, region: RegionId, wx = x, wz = z) => {
      const d = NODES[type]
      const max = d.max * (type === 'spring' && region === 'camp' ? 0.22 : 1)
      const regen = d.regen * (type === 'spring' && region === 'camp' ? 0.24 : 1)
      nodes.push({ id: id++, type, x, z, wx, wz, region, max, regen, amt: type === 'fish' || type === 'boar' ? max * 0.85 : max, dead: 0 })
    }
    REGION_IDS.forEach((rid, ri) => {
      const want = REGIONS[rid].nodes
      const cells = cellsBy[ri]
      for (const [type, base] of Object.entries(want) as [NodeType, number][]) {
        // 营地附近保持公平，别处每局丰歉不同
        const count = rid === 'camp' || type === 'spring' || type === 'boar' || base < 3 ? base : Math.max(2, Math.round(base * (0.72 + rand(h) * 0.6)))
        if (type === 'spring') {
          for (let k = 0; k < count; k++) {
            if (rid === 'camp') { const w = this.cellPos(this.nearestWalk(camp.x - 11 * this.mirror, camp.z - 8)); add('spring', w.x, w.z, rid) }
            else {
              const a = (k / count) * Math.PI * 2 + 0.5
              const p = this.cellPos(this.nearestWalk(this.pond.x + Math.cos(a) * 7, this.pond.z + Math.sin(a) * 7))
              add('spring', this.pond.x + Math.cos(a) * 5, this.pond.z + Math.sin(a) * 5, rid, p.x, p.z)
            }
          }
          continue
        }
        let placed = 0
        for (let tries = 0; tries < 900 && placed < count && cells.length; tries++) {
          const c = cells[Math.floor(rand(h) * cells.length)]
          const p = this.cellPos(c)
          let x = p.x + (rand(h) - 0.5) * CELL, z = p.z + (rand(h) - 0.5) * CELL
          const y = this.height(x, z)
          const relax = tries > 500
          if (type === 'fish') {
            // 站在岸边，鱼群在几米外的浅水里
            const a = rand(h) * Math.PI * 2, fx = x + Math.cos(a) * 4.6, fz = z + Math.sin(a) * 4.6
            if (y > 0.8 || this.height(fx, fz) > (relax ? -0.35 : -0.7) || !far(fx, fz, relax ? 5 : 9) || this.inPond(fx, fz, 4)) continue
            add('fish', fx, fz, rid, p.x, p.z); placed++; continue
          }
          const campD = Math.hypot(x - camp.x, z - camp.z)
          if (type !== 'drift' && campD < 8.5) continue
          if (this.inPond(x, z, 2.2)) continue
          if (type === 'drift' ? y > 0.8 || y < 0.02 : y < (type === 'palm' ? 0.5 : type === 'scrap' ? -0.2 : 0.7)) { if (!(relax && rid === 'mangrove' && y > 0.05)) continue }
          const gap = type === 'tree' ? 2.3 : type === 'vein' ? 3.2 : type === 'boar' ? 1.8 : type === 'palm' ? 3 : 2.8
          if (!far(x, z, relax ? gap * 0.7 : gap)) continue
          if (type === 'boar' && nodes.some(n => n.type === 'boar' && Math.hypot(n.x - x, n.z - z) < 10)) continue
          if (type === 'palm') { x += (rand(h) - 0.5) * 0.5; z += (rand(h) - 0.5) * 0.5 }
          add(type, x, z, rid, p.x, p.z); placed++
        }
      }
    })
    return nodes
  }
}
