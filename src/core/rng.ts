/** 可存档的确定性随机数（mulberry32）。状态只有一个 32 位整数，直接随存档走。 */
export interface RngHolder { rng: number }

export function rand(h: RngHolder): number {
  h.rng = (h.rng + 0x6d2b79f5) | 0
  let t = h.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const range = (h: RngHolder, a: number, b: number) => a + (b - a) * rand(h)
export const irange = (h: RngHolder, a: number, b: number) => Math.floor(range(h, a, b + 1))
export const chance = (h: RngHolder, p: number) => rand(h) < p
export function pick<T>(h: RngHolder, arr: readonly T[]): T { return arr[Math.floor(rand(h) * arr.length)] }
export function weighted<T>(h: RngHolder, items: readonly T[], w: (t: T) => number): T | null {
  let sum = 0
  for (const i of items) sum += Math.max(0, w(i))
  if (sum <= 0) return null
  let r = rand(h) * sum
  for (const i of items) { r -= Math.max(0, w(i)); if (r <= 0) return i }
  return items[items.length - 1]
}
export function hashSeed(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}

/** 二维值噪声 + 分形叠加，地形与植被分布都用它 */
export function makeNoise(seed: number) {
  const hash = (x: number, y: number) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  const n2 = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y)
    const fx = x - xi, fy = y - yi
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
  const fbm = (x: number, y: number, oct = 4) => {
    let s = 0, a = 0.5, f = 1, t = 0
    for (let i = 0; i < oct; i++) { s += a * n2(x * f, y * f); t += a; a *= 0.5; f *= 2.03 }
    return s / t // 0..1
  }
  return { n2, fbm }
}
export function shuffle<T>(h: RngHolder, arr: readonly T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(h) * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
