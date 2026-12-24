import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { placeSomewhere, PROFILES, runBot } from '../src/core/bot.ts'
import { bedInside, bedSpot } from '../src/core/data/beds.ts'
import { TECHS, TECH_IDS } from '../src/core/data/defs.ts'
import { chainTo } from '../src/core/data/techs.ts'
import { LEVELS } from '../src/core/data/levels.ts'
import { DEFAULT_TEAM } from '../src/core/data/people.ts'
import { REGION_IDS } from '../src/core/data/regions.ts'
import { HAZARDS, readiness, resolveStrike } from '../src/core/disaster.ts'
import { evaluate } from '../src/core/ending.ts'
import { Game } from '../src/core/game.ts'
import { ally, breakOff, gift, strikeRival, takeDeal } from '../src/core/rival.ts'
import { buildPost, buildRoad, connected, postYield, startVoyage } from '../src/core/travel.ts'
import type { BuildingId, HazardId, ResId } from '../src/core/types.ts'

const make = (seedText = '第二版', mode: 'sixty' | 'endless' = 'sixty') => Game.create({ seedText, difficulty: 'normal', team: [...DEFAULT_TEAM], mode })
const rich = (g: Game) => { for (const k of Object.keys(g.s.stock) as ResId[]) g.s.stock[k] = 400 }
const openAll = (g: Game) => { for (const r of REGION_IDS) g.s.explored[r] = Math.max(1, g.s.explored[r] ?? 0) as 1; g.isl.refresh(); g.refreshMods() }
const put = (g: Game, type: BuildingId, lvl = 1) => {
  const n = g.s.nextId; assert.equal(placeSomewhere(g, type), null, `${type} 应当盖得起来`)
  const b = g.s.buildings.find(x => x.type === type && x.id >= n)!; b.lvl = lvl; b.progress = 1; b.hp = 100; g.syncBuildings(); return b
}
const sane = (g: Game) => {
  for (const [k, v] of Object.entries(g.s.stock)) assert.ok(Number.isFinite(v) && v >= -1e-6, `${k} = ${v}`)
  for (const p of g.s.people) for (const k of ['sat', 'hyd', 'eng', 'hp', 'mor', 'x', 'z'] as const) assert.ok(Number.isFinite(p[k]), `${p.id}.${k} = ${p[k]}`)
}

test('睡在草棚里的人正好躺在床位上，朝向与床一致', () => {
  const g = make('床位'); g.s.tech = [...TECH_IDS]; rich(g)
  const list = [put(g, 'leanto'), put(g, 'leanto'), put(g, 'leanto')]; list[1].rot = 1.3; list[2].rot = -2.2
  while (g.hour < 23.5) { g.step(); if (g.s.event) g.choose(0) }
  const abed = g.alive().filter(p => p.task.k === 'sleep' && p.task.b > 0)
  assert.ok(abed.length >= 4, `应当有人睡在棚里，实际 ${abed.length}`)
  for (const p of abed) {
    const b = g.s.buildings.find(b => p.task.k === 'sleep' && b.id === p.task.b)!, q = bedSpot(b.type, g.lv(b), p.slot), c = Math.cos(b.rot), n = Math.sin(b.rot)
    assert.ok(Math.hypot(p.x - (b.x + q.x * c + q.z * n), p.z - (b.z - q.x * n + q.z * c)) < 0.02, `${p.id} 没躺在床位上`)
    assert.ok(Math.abs(Math.sin(p.face - b.rot - q.a)) < 1e-6, `${p.id} 与床不平行`)
  }
  const spots = abed.map(p => p.task.k === 'sleep' && `${p.task.b}/${p.slot}`); assert.equal(new Set(spots).size, spots.length, '两个人睡了同一张床')
})

test('睡在地上的人不会压到火堆、圆木或彼此', () => {
  const g = make('露天'); while (g.hour < 23.8) { g.step(); if (g.s.event) g.choose(0) }
  const f = g.firePos(), down = g.alive().filter(p => p.task.k === 'sleep')
  assert.ok(down.length >= 4)
  for (const p of down) {
    // 头和脚都要离开坐人的那圈圆木（半径约 2.1）
    for (const k of [-0.9, 0, 0.9]) { const d = Math.hypot(p.x + Math.sin(p.face) * k - f.x, p.z + Math.cos(p.face) * k - f.z); assert.ok(d > 2.4, `${p.id} 离火堆只有 ${d.toFixed(2)} 米`) }
    for (const o of down) if (o !== p) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > 0.8, `${p.id} 与 ${o.id} 叠在一起`)
  }
  assert.ok(bedInside('leanto', 2) && !bedInside('leanto', 1))
})

test('第一版的存档能读进来，接着玩到船来', () => {
  const g = Game.load(readFileSync(new URL('./fixtures/save-v1.json', import.meta.url), 'utf8'))
  assert.equal(g.s.mode, 'sixty'); assert.ok(g.s.rival && g.s.outposts && g.s.roads && g.s.dooms)
  for (const b of g.s.buildings) assert.ok(b.lvl >= 1 && b.lvl <= LEVELS[b.type].length)
  runBot(g, PROFILES.steady, 61); assert.ok(g.s.over, '应当有结局'); sane(g)
})

test('每种灾害都能结算：有防备的损失更小，结算两次不会重复扣', () => {
  for (const id of Object.keys(HAZARDS) as HazardId[]) {
    const run = (guarded: boolean) => {
      const g = make('灾害' + id); rich(g); openAll(g); g.s.tech = guarded ? [...TECH_IDS] : []
      const T: BuildingId[] = ['hut', 'hut', 'garden', 'depot', 'leanto', 'leanto']; const keep = g.s.tech; g.s.tech = [...TECH_IDS]; for (const t of T) put(g, t)
      if (guarded) { put(g, 'fence', 3); put(g, 'watch', 2) } g.s.tech = keep
      g.s.strike = { id, sev: 1, prep: {} } as never
      const hp0 = g.s.buildings.reduce((a, b) => a + b.hp, 0), r = resolveStrike(g)!
      assert.ok(r.title && r.losses.length && g.s.strike === null, `${id} 没有结算完`)
      assert.equal(resolveStrike(g), null); sane(g)
      return hp0 - g.s.buildings.reduce((a, b) => a + b.hp, 0)
    }
    const bare = run(false), safe = run(true)
    assert.ok(safe <= bare, `${id}：有防备损失 ${safe.toFixed(0)}，没防备 ${bare.toFixed(0)}`)
  }
})

test('防备清单里每一条要么已经做到，要么指得出去哪里补', () => {
  const g = make(); for (const id of Object.keys(HAZARDS) as HazardId[]) for (const r of readiness(g, id)) assert.ok(r.label && r.note && (r.ok || r.act), `${id}：${r.label} 没有下一步`)
  g.s.tech = [...TECH_IDS]; for (const id of Object.keys(HAZARDS) as HazardId[]) assert.ok(readiness(g, id).some(r => r.ok))
})

test('点最深的一门手艺，会按前置顺序一路学下去', () => {
  const g = make('链路'), goal = [...TECH_IDS].sort((a, b) => TECHS[b].col - TECHS[a].col)[0], chain = chainTo(goal, t => g.has(t))
  chain.forEach((t, i) => { for (const n of TECHS[t].need) assert.ok(g.has(n) || chain.indexOf(n) < i, `${t} 排在前置 ${n} 之前`) })
  assert.equal(g.planTo(goal), null); rich(g)
  for (let i = 0; i < 24 * 40 && !g.has(goal); i++) { g.s.insight = 60; rich(g); for (const p of g.s.people) { p.sat = p.hyd = p.eng = p.hp = 90 } for (let k = 0; k < 20 && !g.s.over; k++) { g.step(); if (g.s.event) g.choose(0); if (g.s.strike) g.resolveStrike() } }
  assert.ok(g.has(goal), `还没学到 ${goal}，已会 ${g.s.tech.length} 门，剩 ${g.s.plan?.join()}`)
})

test('据点、修路：产出变多，路修通后围墙不会把人关在外面', () => {
  const g = make('修路'); g.s.tech = [...TECH_IDS]; rich(g); openAll(g)
  assert.equal(buildPost(g, 'spring'), null); const before = postYield(g, 'spring')[0][1]
  assert.equal(buildRoad(g, 'spring'), null); const r = g.s.roads[0]; r.n = r.cells.length; g.isl.refresh()
  assert.ok(connected(g, 'spring')); assert.ok(postYield(g, 'spring')[0][1] > before * 1.3)
  put(g, 'fence', 3); const c = g.isl.center('spring')
  const p = g.alive()[0]; p.x = c.x; p.z = c.z; p.job = 'rest'; p.nodePin = -1
  for (let i = 0; i < 20 * 9; i++) { g.step(); if (g.s.event) g.choose(0) }
  assert.ok(Math.hypot(p.x - g.firePos().x, p.z - g.firePos().z) < 14, '有围墙时人应当回得了营地')
})

test('出海：带人出发、按时回来、人和货都对得上', () => {
  const g = make('出海'); g.s.tech = [...TECH_IDS]; rich(g); openAll(g)
  put(g, 'dock', 3)
  const crew = g.alive().slice(0, 2).map(p => p.id); assert.equal(startVoyage(g, 'shoal', crew), null)
  g.s.voyage!.stage = 'sea'; g.s.voyage!.t0 = g.s.t; g.s.voyage!.t1 = g.s.t + 6; assert.equal(g.home().length, g.alive().length - 2)
  for (let i = 0; i < 24 * 20 && g.s.voyage; i++) { g.step(); if (g.s.event) g.choose(0) }
  assert.equal(g.s.voyage, null); assert.equal(g.s.sailed.shoal, 1); assert.equal(g.home().length, g.alive().length); sane(g)
})

test('石湾：送礼、结盟、交换、翻脸、动手都走得通', () => {
  const g = make('石湾'); rich(g); g.s.tech = [...TECH_IDS]; openAll(g); g.s.rival.met = true
  const r0 = g.s.rival.rel; assert.equal(gift(g), null); assert.ok(g.s.rival.rel > r0)
  g.s.rival.rel = 80; assert.equal(ally(g), null); assert.equal(g.s.rival.stance, 'ally')
  g.s.rival.deals = [{ give: 'wood', gn: 5, get: 'stone', tn: 5, done: false }]; const st = g.s.stock.stone
  g.s.stock.stone = 10; assert.equal(takeDeal(g, 0), null); assert.ok(g.s.stock.stone > 10); assert.ok(takeDeal(g, 0)); g.s.stock.stone = st
  assert.equal(breakOff(g), null); assert.equal(g.s.rival.stance, 'foe'); strikeRival(g); assert.equal(g.s.rival.won + g.s.rival.lost, 1); sane(g)
})

test('每一局都不一样：不同的种子，脾气、灾害日程、藏的东西都会变', () => {
  const seen = { traits: new Set<string>(), dooms: new Set<string>(), finds: new Set<string>() }, n = 24
  for (let i = 0; i < n; i++) { const g = make('变化' + i); seen.traits.add([...g.s.traits].sort().join()); seen.dooms.add(g.s.dooms.map(d => `${d.id}${Math.floor(d.t / 24)}`).join()); seen.finds.add(JSON.stringify(g.s.finds)) }
  assert.ok(seen.traits.size >= n * 0.7, `脾气组合只有 ${seen.traits.size} 种`); assert.ok(seen.dooms.size >= n * 0.9, `灾害日程只有 ${seen.dooms.size} 种`); assert.ok(seen.finds.size >= n * 0.9)
})

test('无尽模式过得了第 60 天，天气和章节接着往后排', () => {
  const g = make('无尽', 'endless'); runBot(g, PROFILES.steady, 75)
  assert.ok(!g.s.over && g.day >= 75, `停在第 ${g.day} 天`); assert.equal(g.cycle, 1); assert.ok(g.s.weather.length >= 75 && g.phase); sane(g)
  const e = evaluate(g); assert.ok(e.endless && e.score > 0)
})
