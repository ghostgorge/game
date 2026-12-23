import * as THREE from 'three'
import type { Game } from '../core/game.ts'
import type { Building, BuildingId, RegionId } from '../core/types.ts'
import { BUILDINGS } from '../core/data/defs.ts'
import { Kit, lambert, plain } from './geo.ts'

const W = '#8f6b46', W2 = '#a07a52', D = '#6f5138', LEAF = '#7d9a4c', LEAF2 = '#97ad58', STR = '#d6b874', ST = '#8c8f96', ST2 = '#a3a6ab', CLOTH = '#efe6d2', RED = '#ff4b33', IRON = '#5f7480'

function thatch(k: Kit, w: number, d: number, y: number, h: number, c1 = STR, c2 = '#c4a35e') {
  const n = 4
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n + 0.05
    k.quad([-w / 2, y + h * (1 - t0) + 0.03 * i, s * d / 2 * t0], [w / 2, y + h * (1 - t0) + 0.03 * i, s * d / 2 * t0], [w / 2, y + h * (1 - t1), s * d / 2 * t1], [-w / 2, y + h * (1 - t1), s * d / 2 * t1], i % 2 ? c1 : c2)
  }
}

/** 每种建筑一个配方。拼装顺序就是施工时显露的顺序。 */
const RECIPES: Record<BuildingId, (lvl: number) => Kit> = {
  fire: () => {
    const k = new Kit()
    for (let i = 0; i < 9; i++) { const a = i * 0.698; k.ball(0.2, 0, i % 2 ? ST : ST2, { p: [Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72], j: 0.08 }) }
    k.log([-0.45, 0.08, -0.1], [0.42, 0.2, 0.12], 0.085, D).log([0.1, 0.08, -0.45], [-0.08, 0.24, 0.42], 0.085, W).log([-0.35, 0.08, 0.32], [0.3, 0.28, -0.3], 0.075, D)
    for (const a of [0.4, 2.2, 4.1]) { const x = Math.cos(a) * 2.35, z = Math.sin(a) * 2.35, dx = -Math.sin(a) * 0.65, dz = Math.cos(a) * 0.65; k.log([x - dx, 0.18, z - dz], [x + dx, 0.18, z + dz], 0.19, W2, 7) }
    return k
  },
  leanto: () => {
    const k = new Kit()
    k.box(2.2, 0.1, 1.5, STR, { p: [0, 0.08, 0.05] })
    k.log([-1.15, 0, 0.75], [-1.15, 1.5, 0.75], 0.07, W).log([1.15, 0, 0.75], [1.15, 1.5, 0.75], 0.07, W).log([-1.3, 1.48, 0.75], [1.3, 1.48, 0.75], 0.065, W2)
    for (let i = 0; i < 5; i++) k.log([-1.15 + i * 0.575, 1.52, 0.78], [-1.15 + i * 0.575, 0.05, -1.05], 0.04, W2, 4)
    for (let i = 0; i < 5; i++) { const t = i / 5, u = (i + 1.25) / 5; k.quad([-1.35, 0.08 + 1.5 * t, -1.1 + 1.9 * t], [1.35, 0.08 + 1.5 * t, -1.1 + 1.9 * t], [1.32, 0.16 + 1.5 * u, -1.12 + 1.9 * u], [-1.32, 0.16 + 1.5 * u, -1.12 + 1.9 * u], i % 2 ? LEAF : LEAF2) }
    k.box(0.75, 0.09, 1.2, '#c9d6c2', { p: [-0.5, 0.17, 0.1] }).box(0.75, 0.09, 1.2, '#e3c9a4', { p: [0.5, 0.17, 0.1] })
    return k
  },
  hut: () => {
    const k = new Kit()
    for (const x of [-1.35, 1.35]) for (const z of [-1.1, 1.1]) k.log([x, 0, z], [x, 2.25, z], 0.11, D, 6)
    k.box(3, 0.13, 2.5, W2, { p: [0, 0.5, 0] })
    for (let i = 0; i < 5; i++) k.log([-1.42, 0.7 + i * 0.3, -1.12], [1.42, 0.7 + i * 0.3, -1.12], 0.145, i % 2 ? W : W2, 6)
    for (const x of [-1.38, 1.38]) for (let i = 0; i < 5; i++) k.log([x, 0.7 + i * 0.3, -1.15], [x, 0.7 + i * 0.3, 1.15], 0.14, i % 2 ? W2 : W, 6)
    for (let i = 0; i < 5; i++) { k.log([-1.42, 0.7 + i * 0.3, 1.12], [-0.45, 0.7 + i * 0.3, 1.12], 0.14, i % 2 ? W : W2, 6); k.log([0.45, 0.7 + i * 0.3, 1.12], [1.42, 0.7 + i * 0.3, 1.12], 0.14, i % 2 ? W : W2, 6) }
    k.box(0.9, 0.1, 0.35, W, { p: [0, 0.32, 1.5] }).box(0.9, 0.1, 0.35, W, { p: [0, 0.14, 1.8] })
    k.log([-1.75, 3.12, 0], [1.75, 3.12, 0], 0.08, D)
    thatch(k, 3.7, 3.7, 2.02, 1.15)
    k.quad([-1.38, 2.1, -1.15], [-1.38, 2.1, 1.15], [-1.38, 3.1, 0], [-1.38, 3.1, 0], W).quad([1.38, 2.1, -1.15], [1.38, 2.1, 1.15], [1.38, 3.1, 0], [1.38, 3.1, 0], W)
    return k
  },
  collector: () => {
    const k = new Kit()
    k.cyl(0.42, 0.34, 0.62, 9, W, { p: [0, 0.31, 0] }).cyl(0.44, 0.44, 0.06, 9, IRON, { p: [0, 0.5, 0] }).cyl(0.37, 0.37, 0.03, 9, '#58b7d8', { p: [0, 0.62, 0] })
    for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]] as const) k.log([x, 0, z], [x, 1.5, z], 0.05, W2, 5)
    const c: [number, number, number] = [0, 0.86, 0]
    k.quad([-0.8, 1.5, -0.8], [0.8, 1.5, -0.8], c, c, CLOTH).quad([0.8, 1.5, -0.8], [0.8, 1.5, 0.8], c, c, '#e2d6bd').quad([0.8, 1.5, 0.8], [-0.8, 1.5, 0.8], c, c, CLOTH).quad([-0.8, 1.5, 0.8], [-0.8, 1.5, -0.8], c, c, '#e2d6bd')
    return k
  },
  bench: () => {
    const k = new Kit()
    for (const [x, z] of [[-0.75, -0.35], [0.75, -0.35], [0.75, 0.35], [-0.75, 0.35]] as const) k.log([x, 0, z], [x, 0.8, z], 0.07, D, 5)
    k.box(1.8, 0.12, 0.95, W2, { p: [0, 0.86, 0] })
    k.log([-0.85, 0.8, -0.42], [-0.85, 1.9, -0.42], 0.05, W).log([0.85, 0.8, -0.42], [0.85, 1.9, -0.42], 0.05, W).box(2.1, 0.06, 1.1, LEAF, { p: [0, 1.92, 0], r: [0.2, 0, 0] })
    k.box(0.3, 0.12, 0.2, IRON, { p: [0.45, 0.98, 0.1] }).log([-0.5, 0.95, 0.2], [-0.05, 0.95, 0.05], 0.03, W).box(0.14, 0.09, 0.09, ST, { p: [-0.02, 0.96, 0.04] }).box(0.36, 0.02, 0.26, CLOTH, { p: [-0.45, 0.93, -0.2], r: [0, 0.3, 0] })
    return k
  },
  depot: () => {
    const k = new Kit()
    k.box(2.4, 0.12, 2, W, { p: [0, 0.2, 0] })
    for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [1.1, 0.9], [-1.1, 0.9]] as const) k.log([x, 0, z], [x, 1.75, z], 0.075, D, 5)
    k.box(0.7, 0.55, 0.6, W2, { p: [-0.65, 0.54, -0.45] }).box(0.6, 0.45, 0.55, '#b58a58', { p: [-0.6, 1.02, -0.45], r: [0, 0.2, 0] }).cyl(0.3, 0.27, 0.65, 8, W, { p: [0.65, 0.58, -0.4] }).cyl(0.31, 0.31, 0.06, 8, IRON, { p: [0.65, 0.68, -0.4] })
    k.ball(0.3, 1, '#d8c49a', { p: [0.1, 0.48, 0.4], s: [1, 0.9, 0.8] }).ball(0.27, 1, '#cbb487', { p: [0.55, 0.46, 0.45], s: [1, 0.9, 0.8] })
    k.log([-1.3, 2.35, 0], [1.3, 2.35, 0], 0.06, D); thatch(k, 2.9, 2.7, 1.68, 0.78, LEAF2, LEAF)
    return k
  },
  trap: () => {
    const k = new Kit()
    for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.85, z = (i % 2) * 0.5 - 0.2; k.cyl(0.28, 0.33, 0.95, 8, i % 2 ? STR : '#b89a5e', { p: [x, 0.12, z], r: [1.57, 0, 0.3 * (i - 1)] }).cyl(0.35, 0.35, 0.05, 8, W, { p: [x, 0.12, z + 0.3], r: [1.57, 0, 0] }) }
    k.log([-1.3, -0.4, -0.6], [-1.3, 0.95, -0.6], 0.05, W).log([1.3, -0.4, -0.6], [1.3, 0.95, -0.6], 0.05, W).log([-1.3, 0.8, -0.6], [1.3, 0.8, -0.6], 0.02, CLOTH, 3).ball(0.13, 0, RED, { p: [1.3, 1, -0.6] })
    return k
  },
  rack: () => {
    const k = new Kit()
    for (const s of [-1, 1]) k.log([s * 0.95, 0, -0.45], [s * 0.95, 1.65, 0], 0.055, W).log([s * 0.95, 0, 0.45], [s * 0.95, 1.65, 0], 0.055, W)
    k.log([-1.1, 1.6, 0], [1.1, 1.6, 0], 0.05, W2).log([-1, 1.15, 0.14], [1, 1.15, 0.14], 0.035, W2)
    for (let i = 0; i < 6; i++) k.ball(0.15, 0, i % 2 ? '#c96f4a' : '#a8553c', { p: [-0.78 + i * 0.31, 1.36 - (i % 2) * 0.32, 0.05], s: [0.45, 1.25, 0.35] })
    for (let i = 0; i < 6; i++) k.ball(0.15, 0, ST, { p: [Math.cos(i) * 0.4, 0.07, Math.sin(i) * 0.4] })
    k.log([-0.3, 0.08, 0], [0.3, 0.13, 0.05], 0.06, D)
    return k
  },
  garden: () => {
    const k = new Kit()
    k.box(3, 0.1, 2.6, '#5f4632', { p: [0, 0.02, 0] })
    for (let i = 0; i < 4; i++) k.box(2.7, 0.17, 0.36, '#6f523a', { p: [0, 0.11, -0.97 + i * 0.65] })
    for (let i = 0; i < 4; i++) { const x = i < 2 ? -1.58 : 1.58; k.log([x, 0, i % 2 ? 1.35 : -1.35], [x, 0.65, i % 2 ? 1.35 : -1.35], 0.05, W) }
    k.log([-1.58, 0.45, -1.35], [1.58, 0.45, -1.35], 0.03, W2).log([-1.58, 0.45, 1.35], [1.58, 0.45, 1.35], 0.03, W2).log([-1.58, 0.45, -1.35], [-1.58, 0.45, 1.35], 0.03, W2)
    return k
  },
  infirmary: () => {
    const k = new Kit()
    k.box(2.5, 0.12, 2, W2, { p: [0, 0.12, 0] })
    for (const [x, z] of [[-1.15, -0.9], [1.15, -0.9], [1.15, 0.9], [-1.15, 0.9]] as const) k.log([x, 0, z], [x, 1.7, z], 0.07, W, 5)
    k.log([-1.25, 2.35, 0], [1.25, 2.35, 0], 0.06, W)
    k.quad([-1.4, 2.38, 0], [1.4, 2.38, 0], [1.4, 1.5, 1.2], [-1.4, 1.5, 1.2], '#f6f2e8').quad([-1.4, 2.38, 0], [1.4, 2.38, 0], [1.4, 1.5, -1.2], [-1.4, 1.5, -1.2], '#e6dfcf').quad([-1.15, 0.15, -0.95], [1.15, 0.15, -0.95], [1.15, 1.6, -0.95], [-1.15, 1.6, -0.95], '#efe9da')
    k.box(0.72, 0.28, 1.5, CLOTH, { p: [-0.6, 0.32, 0] }).box(0.72, 0.28, 1.5, CLOTH, { p: [0.6, 0.32, 0] }).box(0.6, 0.1, 0.3, '#ffffff', { p: [-0.6, 0.5, -0.5] }).box(0.6, 0.1, 0.3, '#ffffff', { p: [0.6, 0.5, -0.5] })
    k.box(0.52, 0.16, 0.05, RED, { p: [0, 1.95, 0.72], r: [-0.63, 0, 0] }).box(0.16, 0.52, 0.05, RED, { p: [0, 1.95, 0.72], r: [-0.63, 0, 0] })
    return k
  },
  hall: () => {
    const k = new Kit()
    k.box(3.1, 0.12, 0.85, W2, { p: [0, 0.78, 0] })
    for (const x of [-1.2, 1.2]) k.log([x, 0, -0.3], [x, 0.76, 0.1], 0.07, D).log([x, 0, 0.3], [x, 0.76, -0.1], 0.07, D)
    k.box(2.9, 0.09, 0.34, W, { p: [0, 0.44, 0.92] }).box(2.9, 0.09, 0.34, W, { p: [0, 0.44, -0.92] })
    for (const x of [-1.1, 1.1]) for (const z of [-0.92, 0.92]) k.box(0.12, 0.42, 0.26, D, { p: [x, 0.21, z] })
    for (let i = 0; i < 5; i++) k.cyl(0.13, 0.08, 0.08, 7, i % 2 ? '#e8d9b8' : '#8a5f3a', { p: [-1.15 + i * 0.57, 0.88, (i % 2 ? 0.2 : -0.2)] })
    for (const x of [-1.75, 1.75]) k.log([x, 0, 0], [x, 2.35, 0], 0.06, W)
    k.log([-1.75, 2.3, 0], [0, 1.95, 0], 0.015, CLOTH, 3).log([0, 1.95, 0], [1.75, 2.3, 0], 0.015, CLOTH, 3)
    const fl = [RED, '#ffd45c', '#ffffff', '#4fb3a5', RED, '#ffd45c', '#ffffff']
    fl.forEach((c, i) => { const x = -1.4 + i * 0.467, y = 1.95 + Math.abs(x) * 0.2; k.quad([x - 0.13, y, 0], [x + 0.13, y, 0], [x, y - 0.3, 0], [x, y - 0.3, 0], c) })
    return k
  },
  fence: () => {
    const k = new Kit(), n = 30, R = 13
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283
      if (i % 10 === 3) continue
      const c = Math.cos(a) * R, s = Math.sin(a) * R, t = 0.55
      k.log([c * 0.965, 0, s * 0.965], [c * 1.03, 1.35, s * 1.03], 0.085, W, 5).cone(0.09, 0.3, 5, STR, { p: [c * 1.037, 1.48, s * 1.037], r: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3] })
      k.log([Math.cos(a - 0.09) * R * 1.03, 0, Math.sin(a - 0.09) * R * 1.03], [Math.cos(a + 0.07) * R * 1.02, 1.0 + t * 0.2, Math.sin(a + 0.07) * R * 1.02], 0.06, W2, 4)
    }
    return k
  },
  well: () => {
    const k = new Kit()
    for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) { const a = (i + r * 0.5) * 0.628; k.box(0.46, 0.26, 0.26, (i + r) % 2 ? ST : ST2, { p: [Math.cos(a) * 0.78, 0.13 + r * 0.26, Math.sin(a) * 0.78], r: [0, -a + 1.57, 0], j: 0.05 }) }
    k.cyl(0.62, 0.62, 0.04, 10, '#2f7f9c', { p: [0, 0.4, 0] })
    k.log([-0.85, 0, 0], [-0.85, 1.9, 0], 0.07, W).log([0.85, 0, 0], [0.85, 1.9, 0], 0.07, W).log([-0.9, 1.45, 0], [0.9, 1.45, 0], 0.075, D).log([0, 1.45, 0], [0, 0.95, 0], 0.015, CLOTH, 3).cyl(0.15, 0.12, 0.22, 7, W2, { p: [0, 0.86, 0] })
    thatch(k, 2.3, 1.5, 1.85, 0.5, LEAF, LEAF2)
    return k
  },
  watch: () => {
    const k = new Kit(), H = 4.4
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.log([x, 0, z], [x * 0.62, H, z * 0.62], 0.09, D, 5)
    for (let i = 0; i < 3; i++) { const y = 0.6 + i * 1.3, q = 1 - (y / H) * 0.38, y2 = y + 1.2, q2 = 1 - (y2 / H) * 0.38; k.log([-q, y, q], [q2, y2, q2], 0.045, W2, 4).log([-q, y, -q], [q2, y2, -q2], 0.045, W2, 4) }
    k.box(1.9, 0.12, 1.9, W2, { p: [0, H, 0] })
    for (const [x, z] of [[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]] as const) k.log([x, H, z], [x, H + 1.6, z], 0.05, W)
    for (const s of [-1, 1]) k.log([-0.85, H + 0.6, s * 0.85], [0.85, H + 0.6, s * 0.85], 0.035, W).log([s * 0.85, H + 0.6, -0.85], [s * 0.85, H + 0.6, 0.85], 0.035, W)
    for (let i = 0; i < 9; i++) k.log([-0.28, 0.35 + i * 0.47, 1.05 - i * 0.045], [0.28, 0.35 + i * 0.47, 1.05 - i * 0.045], 0.03, W2, 4)
    k.cone(1.5, 0.85, 4, STR, { p: [0, H + 1.95, 0], r: [0, 0.785, 0] })
    k.quad([0, H + 2.35, 0], [0, H + 2.95, 0], [0.7, H + 2.8, 0], [0.7, H + 2.5, 0], RED).log([0, H + 2.2, 0], [0, H + 3, 0], 0.025, W)
    return k
  },
  beacon: lvl => {
    const k = new Kit()
    for (let r = 0; r < 3; r++) for (let i = 0; i < 11 - r; i++) { const a = (i + r * 0.5) * (6.283 / (11 - r)), q = 1.6 - r * 0.2; k.box(0.85, 0.4, 0.55, (i + r) % 2 ? ST : ST2, { p: [Math.cos(a) * q, 0.2 + r * 0.38, Math.sin(a) * q], r: [0, -a + 1.57, 0], j: 0.07 }) }
    k.cyl(1.35, 1.5, 0.2, 9, ST, { p: [0, 1.15, 0] })
    if (lvl === 1) k.log([-0.5, 1.3, -0.2], [0.5, 1.45, 0.2], 0.12, D).log([-0.2, 1.3, 0.5], [0.25, 1.5, -0.5], 0.12, W).log([0.4, 1.3, 0.4], [-0.4, 1.6, -0.35], 0.1, D)
    if (lvl >= 2) {
      const H = 6.6
      for (const [x, z] of [[-0.95, -0.95], [0.95, -0.95], [0.95, 0.95], [-0.95, 0.95]] as const) k.log([x, 1.2, z], [x * 0.55, H, z * 0.55], 0.11, D, 6)
      for (let i = 0; i < 4; i++) { const y = 1.5 + i * 1.2, q = 0.95 - ((y - 1.2) / 5.4) * 0.43, y2 = y + 1.1, q2 = 0.95 - ((y2 - 1.2) / 5.4) * 0.43; for (const s of [-1, 1]) k.log([-q, y, s * q], [q2, y2, s * q2], 0.05, W2, 4).log([s * q, y, q], [s * q2, y2, -q2], 0.05, W2, 4) }
      k.box(1.8, 0.14, 1.8, W2, { p: [0, H, 0] })
      for (const s of [-1, 1]) k.log([-0.85, H + 0.5, s * 0.85], [0.85, H + 0.5, s * 0.85], 0.035, W).log([s * 0.85, H + 0.5, -0.85], [s * 0.85, H + 0.5, 0.85], 0.035, W)
      if (lvl === 2) k.cyl(0.5, 0.35, 0.4, 8, IRON, { p: [0, H + 0.28, 0] })
      else { k.cyl(0.32, 0.4, 0.35, 8, IRON, { p: [0, H + 0.25, 0] }); for (let i = 0; i < 5; i++) k.cyl(0.42 - Math.abs(i - 2) * 0.07, 0.42 - Math.abs(i - 2) * 0.07, 0.15, 10, i % 2 ? '#cdeff2' : '#fff3c4', { p: [0, H + 0.52 + i * 0.17, 0] }); k.cone(0.8, 0.55, 8, RED, { p: [0, H + 1.75, 0] }); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; k.log([Math.cos(a) * 0.62, H, Math.sin(a) * 0.62], [Math.cos(a) * 0.62, H + 1.5, Math.sin(a) * 0.62], 0.035, IRON, 4) } }
    }
    return k
  },
}
const cache = new Map<string, THREE.BufferGeometry>()
export function buildingGeo(type: BuildingId, lvl = 1) { const key = type + lvl; let g = cache.get(key); if (!g) { g = RECIPES[type](lvl).build(); cache.set(key, g) } return g }

interface Entry { mesh: THREE.Mesh; lvl: number; pop: number; crops?: THREE.InstancedMesh; glow?: THREE.Mesh; site: THREE.Mesh; type: BuildingId }
const MAT = plain()

export class Structures {
  group = new THREE.Group()
  private map = new Map<number, Entry>()
  ghost: THREE.Mesh
  private ghostMat = new THREE.MeshBasicMaterial({ color: '#7dffcf', transparent: true, opacity: 0.5, depthWrite: false })
  ghostRing: THREE.Mesh
  beam: THREE.Group
  selected = -1
  private selRing: THREE.Mesh
  private taro = new Kit().quad([0, 0, 0], [0.16, 0.3, 0.05], [0.32, 0.42, 0], [0.16, 0.3, -0.12], '#4fa04a').quad([0, 0, 0], [-0.14, 0.34, 0.1], [-0.28, 0.45, 0.14], [-0.12, 0.3, -0.06], '#5cb556').quad([0, 0, 0], [0.05, 0.3, -0.16], [0.02, 0.44, -0.32], [-0.1, 0.3, -0.12], '#3f8f45').build()

  constructor() {
    this.ghost = new THREE.Mesh(new THREE.BufferGeometry(), this.ghostMat); this.ghost.visible = false
    this.ghostRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 48), new THREE.MeshBasicMaterial({ color: '#7dffcf', transparent: true, opacity: 0.8, depthWrite: false })); this.ghostRing.rotation.x = -Math.PI / 2; this.ghostRing.visible = false
    this.selRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: '#ff4b33', transparent: true, opacity: 0.9, depthWrite: false })); this.selRing.rotation.x = -Math.PI / 2; this.selRing.visible = false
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
  setGhost(type: BuildingId | null, x = 0, y = 0, z = 0, rot = 0, ok = true) {
    this.ghost.visible = this.ghostRing.visible = !!type
    if (!type) return
    this.ghost.geometry = buildingGeo(type); this.ghost.position.set(x, y, z); this.ghost.rotation.y = rot
    const c = ok ? '#7dffcf' : '#ff5a43'; this.ghostMat.color.set(c); (this.ghostRing.material as THREE.MeshBasicMaterial).color.set(c)
    this.ghostRing.position.set(x, y + 0.15, z); this.ghostRing.scale.setScalar(BUILDINGS[type].size * 0.62 + 0.4)
  }
  lane: ((x: number, z: number) => boolean) | null = null
  sync(g: Game, time: number, dt: number, night: number) {
    const live = new Set<number>()
    let beacon: Building | null = null
    for (const b of g.s.buildings) {
      live.add(b.id)
      let e = this.map.get(b.id)
      const y = g.isl.height(b.x, b.z)
      if (!e || e.lvl !== b.lvl) {
        if (e) this.drop(b.id)
        const mesh = new THREE.Mesh(buildingGeo(b.type, b.lvl).clone(), MAT)
        mesh.castShadow = mesh.receiveShadow = true
        mesh.position.set(b.x, y - 0.03, b.z); mesh.rotation.y = b.rot
        const r = BUILDINGS[b.type].size * 0.55
        const site = new THREE.Mesh(siteGeo(r), MAT); site.position.copy(mesh.position); site.rotation.y = b.rot; site.castShadow = true
        e = { mesh, lvl: b.lvl, pop: 0, site, type: b.type }
        if (b.type === 'garden') { e.crops = new THREE.InstancedMesh(this.taro, lambert({ sway: 0.25, mist: false }), 28); e.crops.castShadow = true; e.crops.frustumCulled = false; this.group.add(e.crops) }
        if (b.type === 'hut' || b.type === 'infirmary') { e.glow = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.35), new THREE.MeshBasicMaterial({ color: '#ffc766', transparent: true, opacity: 0 })); e.glow.position.set(0, b.type === 'hut' ? 1.25 : 0.95, b.type === 'hut' ? 1.02 : -0.9); mesh.add(e.glow) }
        this.group.add(mesh, site); this.map.set(b.id, e)
      }
      const ends = e.mesh.geometry.userData.ends as number[] | undefined ?? (buildingGeo(b.type, b.lvl).userData.ends as number[])
      const done = b.progress >= 1
      const cut = !!this.lane && this.lane(b.x, b.z); e.mesh.visible = !cut; if (e.crops) e.crops.visible = !cut
      e.site.visible = !done && b.type !== 'fence' && !cut
      e.mesh.geometry.setDrawRange(0, done ? Infinity : b.progress <= 0 ? 0 : ends[Math.min(ends.length - 1, Math.floor(b.progress * ends.length))])
      if (done && e.pop < 1) e.pop = Math.min(1, e.pop + dt * 2.4)
      const s = done ? 1 + Math.sin(e.pop * Math.PI) * 0.09 : 1
      e.mesh.scale.set(s, done && b.type !== 'fire' ? s : 1, s)
      // 快散架的房子会歪
      const lean = done && b.hp < 55 && b.type !== 'fire' ? (55 - b.hp) / 55 * 0.13 : 0
      e.mesh.rotation.z += (lean + (g.stormy && done ? Math.sin(time * 7 + b.id) * 0.012 : 0) - e.mesh.rotation.z) * Math.min(1, dt * 6)
      if (e.crops) {
        for (let i = 0; i < 28; i++) {
          const lx = -1.15 + (i % 7) * 0.38, lz = -0.97 + Math.floor(i / 7) * 0.65, c = Math.cos(b.rot), sn = Math.sin(b.rot)
          const sc = done ? 0.2 + b.t * 1.15 : 0.0001
          M.compose(P.set(b.x + lx * c + lz * sn, y + 0.18, b.z - lx * sn + lz * c), Q.setFromAxisAngle(UP, i * 1.7), S.setScalar(sc)); e.crops.setMatrixAt(i, M)
        }
        e.crops.instanceMatrix.needsUpdate = true
      }
      if (e.glow) (e.glow.material as THREE.MeshBasicMaterial).opacity = done ? night * (0.82 + Math.sin(time * 6 + b.id) * 0.06) : 0
      if (b.type === 'beacon') beacon = b
    }
    for (const id of [...this.map.keys()]) if (!live.has(id)) this.drop(id)
    const lit = beacon && beacon.lvl === 3 && beacon.progress >= 1
    this.beam.visible = !!lit && night > 0.12
    if (lit && beacon) { this.beam.position.set(beacon.x, g.isl.height(beacon.x, beacon.z) + 7.45, beacon.z); this.beam.rotation.y = time * 0.55 }
    const sel = g.s.buildings.find(b => b.id === this.selected)
    this.selRing.visible = !!sel
    if (sel) { this.selRing.position.set(sel.x, g.isl.height(sel.x, sel.z) + 0.16, sel.z); this.selRing.scale.setScalar(BUILDINGS[sel.type].size * 0.7 + 0.5) }
  }
  private drop(id: number) { const e = this.map.get(id)!; this.group.remove(e.mesh, e.site); e.mesh.geometry.dispose(); if (e.crops) this.group.remove(e.crops); this.map.delete(id) }
}
function siteGeo(r: number) {
  const k = new Kit()
  for (const [x, z] of [[-r, -r], [r, -r], [r, r], [-r, r]] as const) k.log([x, 0, z], [x, 0.95, z], 0.05, STR, 4).ball(0.08, 0, RED, { p: [x, 1, z] })
  for (const [a, b] of [[[-r, -r], [r, -r]], [[r, -r], [r, r]], [[r, r], [-r, r]], [[-r, r], [-r, -r]]] as const) k.log([a[0], 0.75, a[1]], [b[0], 0.75, b[1]], 0.018, CLOTH, 3)
  k.log([-r * 0.5, 0.08, r * 0.7], [r * 0.4, 0.1, r * 0.75], 0.08, W).log([-r * 0.4, 0.22, r * 0.72], [r * 0.45, 0.24, r * 0.68], 0.08, W2)
  return k.build()
}
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)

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
  anchors: Partial<Record<RegionId, THREE.Vector3>> = {}
  constructor(g: Game) {
    const mat = lambert({}), I = g.isl, m = I.mirror
    const put = (geo: THREE.BufferGeometry, x: number, z: number, rot = 0, s = 1, dy = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, Math.max(I.height(x, z), -0.8) + dy, z); o.rotation.y = rot; o.scale.setScalar(s); o.castShadow = o.receiveShadow = true; this.group.add(o); return o }
    const w = I.center('wreck'), wk = put(wreckGeo(), w.x + 7.5 * m, w.z + 5.5, m * 2.2, 1.12, 0.1); wk.rotation.z = 0.2 * m; wk.rotation.x = -0.08
    const l = I.center('lighthouse'); put(lighthouseGeo(), l.x + 2.5 * m, l.z - 5, -m * 0.7, 1.05)
    const r = I.center('ruins'); for (let i = 0; i < 7; i++) { const o = put(statueGeo(i), r.x + (i - 3) * 2.7, r.z - 5.5 + Math.abs(i - 3) * 0.35, Math.PI + (i - 3) * 0.05, 0.95 + (i * 37 % 10) / 40); if (i === 5) o.rotation.z = 0.24 }
    const c = I.center('cave'); put(caveGeo(), c.x - 2.5 * m, c.z - 6, m * 0.35, 1.1)
    // 泉水潭边的石块与小瀑布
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
    const bz = this.shore(g, ca.x + 9 * m, ca.z + 6)
    const lb = put(bk.build(), bz.x, bz.z, 0.5 * m, 1.25, 0.05); lb.rotation.z = 0.14
    const sp = g.s.nodes.find(n => n.type === 'spring' && n.region === 'camp' && !n.well)
    if (sp) { const s2 = new Kit().cyl(0.85, 0.7, 0.1, 10, '#57b4cf', { p: [0, 0.08, 0] }); for (let i = 0; i < 9; i++) s2.ball(0.24, 0, i % 2 ? ST : '#b39c72', { p: [Math.cos(i * 0.7) * 0.95, 0.06, Math.sin(i * 0.7) * 0.95], j: 0.1 }); put(s2.build(), sp.x, sp.z) }
    // 大船与小艇
    const pm = plain()
    this.ship = new THREE.Mesh(shipGeo(), pm); this.ship.visible = false; this.ship.castShadow = false
    this.boat = new THREE.Mesh(bk.build(), pm); this.boat.scale.setScalar(1.5); this.boat.visible = false
    this.shipLight = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c4', fog: false })); this.shipLight.position.set(0, 17.2, -3.3); this.ship.add(this.shipLight)
    this.group.add(this.ship, this.boat)
    for (const id of ['camp', 'wreck', 'cocos', 'spring', 'jungle', 'mangrove', 'mountain', 'cave', 'lighthouse', 'ruins'] as RegionId[]) { const q = I.center(id); this.anchors[id] = new THREE.Vector3(q.x, Math.max(0.5, I.height(q.x, q.z)) + (id === 'mountain' ? 7 : 4.5), q.z) }
  }
  private shore(g: Game, x: number, z: number) { let zz = z; while (g.isl.height(x, zz) > 0.45 && zz < 78) zz += 0.5; return { x, z: zz } }

  /** 第 58 天起，大船从南面海平线慢慢驶近 */
  updateShip(g: Game, time: number, arrive: number) {
    const s = g.s.t, t0 = 57 * 24 + 6, t1 = 59 * 24 + 7
    const c = g.isl.center('camp')
    this.ship.visible = s >= t0 || arrive > 0
    if (!this.ship.visible) return
    const k = THREE.MathUtils.clamp((s - t0) / (t1 - t0), 0, 1)
    const far = 395, near = 178, z = THREE.MathUtils.lerp(far, near, Math.pow(k, 0.9)) - arrive * 74
    const x = c.x + (70 * (1 - k) + 22) * g.isl.mirror - arrive * 14 * g.isl.mirror
    this.ship.position.set(x, 0.5 + Math.sin(time * 0.7) * 0.25, z)
    this.ship.rotation.set(Math.sin(time * 0.6) * 0.008, Math.PI + g.isl.mirror * (0.25 + arrive * 1.0), Math.sin(time * 0.5) * 0.015)
    this.boat.visible = arrive > 0.35
    if (this.boat.visible) { const b = THREE.MathUtils.clamp((arrive - 0.35) / 0.65, 0, 1); const bz = THREE.MathUtils.lerp(z - 10, c.z + 25, b), bx = THREE.MathUtils.lerp(x, c.x + 3, b); this.boat.position.set(bx, 0.02 + Math.sin(time * 1.6) * 0.09, bz); this.boat.rotation.set(Math.sin(time * 1.3) * 0.04, Math.PI, 0) }
  }
}
