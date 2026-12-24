import type { BuildingId } from '../types.ts'
/** 床位表：建筑局部坐标（x 向右、z 朝门口），a 是头指向的角度（0 = 头朝 +z），h 是床面高度。模拟和渲染共用这一张，人才会正好躺在床上。 */
export interface BedSpot { x: number; z: number; a: number; h: number }
const OPEN: Partial<Record<BuildingId, BedSpot[]>> = {
  leanto: [{ x: -0.52, z: 0.12, a: Math.PI, h: 0.25 }, { x: 0.52, z: 0.12, a: Math.PI, h: 0.25 }],
  infirmary: [{ x: -0.62, z: 0.02, a: Math.PI, h: 0.5 }, { x: 0.62, z: 0.02, a: Math.PI, h: 0.5 }],
}
/** 二级以上的住处都有墙有顶，人进屋就看不见了 */
export const bedInside = (t: BuildingId, lvl: number) => t === 'hut' || lvl >= 2
export function bedSpot(t: BuildingId, lvl: number, slot: number): BedSpot {
  if (bedInside(t, lvl)) return { x: ((slot % 3) - 1) * 0.6, z: -0.1 + Math.floor(slot / 3) * 0.4 - 0.4, a: Math.PI, h: 0.4 }
  const l = OPEN[t] ?? OPEN.leanto!
  return l[slot % l.length]
}
