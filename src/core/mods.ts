import type { State } from './types.ts'
import { CHARTERS, TRAITS } from './data/traits.ts'
import type { ModKey, Mods } from './data/traits.ts'
import { REGIONS } from './data/regions.ts'
import type { RegionId } from './types.ts'

export interface ModSource { from: string; mods: Mods }
/** 眼下生效的全部加成来源：岛的脾气、立下的约、探明的地方 */
export function modSources(s: State): ModSource[] {
  const out: ModSource[] = []
  for (const t of s.traits) if (TRAITS[t]) out.push({ from: TRAITS[t].name, mods: TRAITS[t].mods })
  for (const c of s.charters) if (CHARTERS[c]) out.push({ from: CHARTERS[c].name, mods: CHARTERS[c].mods })
  for (const r in s.explored) { const p = REGIONS[r as RegionId]?.perk; if (p) out.push({ from: `${REGIONS[r as RegionId].name}·${p.name}`, mods: p.mods }) }
  return out
}
export function calcMods(s: State): Record<string, number> {
  const m: Record<string, number> = {}
  for (const src of modSources(s)) for (const [k, v] of Object.entries(src.mods) as [ModKey, number][]) m[k] = k.startsWith('add') ? (m[k] ?? 0) + v : (m[k] ?? 1) * v
  return m
}
