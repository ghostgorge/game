import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PROFILES, runBot } from '../src/core/bot.ts'
import { BUILDINGS, TECHS, TECH_IDS } from '../src/core/data/defs.ts'
import { DEFAULT_TEAM, PEOPLE, PEOPLE_IDS } from '../src/core/data/people.ts'
import { REGIONS, REGION_IDS } from '../src/core/data/regions.ts'
import { suggestJobs } from '../src/core/advisor.ts'
import { evaluate } from '../src/core/ending.ts'
import { EVENTS } from '../src/core/events.ts'
import { Game } from '../src/core/game.ts'
import type { BuildingId, JobId } from '../src/core/types.ts'

const make = (seedText = '测试岛', difficulty: 'easy' | 'normal' | 'hard' = 'normal') => Game.create({ seedText, difficulty, team: [...DEFAULT_TEAM] })
/** 推进到某一天；遇到事件就选第一个能选的 */
const same = (a: Game, b: Game) => { const x = a.save(), y = b.save(); let i = 0; while (i < x.length && x[i] === y[i]) i++; return x === y ? '' : `第 ${i} 字符起不同：${x.slice(i - 40, i + 40)}` }
const until = (g: Game, day: number) => runBot(g, PROFILES.steady, day)

test('同一个种子，同样的操作，得到逐字节相同的结果', () => {
  const a = make('潮汐'), b = make('潮汐'), c = make('别的岛')
  for (const g of [a, b, c]) until(g, 20)
  assert.equal(same(a, b), '')
  assert.notEqual(same(a, c), '')
})

test('存档再读档，后续走向与没存过档完全一致', () => {
  const a = make('潮汐'); until(a, 14)
  const b = Game.load(a.save())
  assert.equal(same(a, b), '')
  for (const g of [a, b]) until(g, 30)
  assert.equal(same(a, b), '')
})

test('船在第 60 天早上七点到，活着就算赢', () => {
  const g = make('潮汐')
  g.s.t = 59 * 24 + 6.5
  for (const p of g.s.people) { p.sat = p.hyd = p.hp = 100 }
  g.s.event = null
  for (let i = 0; i < 200 && !g.s.over; i++) { g.step(); if (g.s.event) g.choose(0) }
  assert.equal(g.s.over, 'win'); assert.equal(g.day, 60)
  assert.ok(g.hour >= 7 && g.hour < 7.2)
  assert.ok(evaluate(g).win)
})

test('放着不管一定会输：没有无压力空转', () => {
  for (const seed of ['一', '二', '三']) {
    const g = make(seed); runBot(g, PROFILES.neglect)
    assert.equal(g.s.over, 'lose', seed)
    assert.ok(evaluate(g).score <= 35)
  }
})

test('任意种子的岛上，所有区域都走得到，营地都盖得下第一批房子', () => {
  for (let i = 0; i < 24; i++) {
    const g = make('岛' + i), camp = g.isl.center('camp')
    for (const id of REGION_IDS) {
      const s = g.regionSpot(id), d = g.isl.distance(camp.x, camp.z, s.x, s.z)
      assert.ok(Number.isFinite(d) && d < 400, `岛${i} ${REGIONS[id].name} ${d}`)
    }
    const f = g.firePos()
    for (const b of ['leanto', 'collector', 'bench'] as BuildingId[]) {
      let ok = 0
      for (let r = 3; r < 20; r += 1.5) for (let a = 0; a < 6.28; a += 0.4) if (g.site(b, f.x + Math.cos(a) * r, f.z + Math.sin(a) * r).ok) ok++
      assert.ok(ok >= 5, `岛${i} ${b} 只有 ${ok} 处能盖`)
    }
  }
})

test('每个事件的每个选项都能执行，执行后数值仍然有效', () => {
  const base = make('事件'); until(base, 24)
  while (base.s.event) base.choose(0)
  const snap = base.save()
  for (const id of Object.keys(EVENTS)) {
    for (let i = 0; i < 5; i++) {
      const g = Game.load(snap); g.fx = []
      for (const r of ['wood', 'fiber', 'stone', 'scrap', 'herb', 'water', 'fruit', 'fish'] as const) g.s.stock[r] = 30
      const who = g.alive().slice(0, 2).map(p => p.id)
      const ctx = { g, who: who.map(w => g.person(w)!), data: EVENTS[id].init?.(g) ?? {} }
      const list = EVENTS[id].choices(ctx)
      assert.ok(list.length >= 1 && EVENTS[id].text(ctx).length > 4, id)
      if (i >= list.length) break
      g.s.event = { id, who, data: ctx.data } as Game['s']['event']
      if (list[i].need && !list[i].need!()) continue
      const out = g.choose(i)
      assert.ok(out.length > 0 || g.s.over, `${id} 选项 ${i} 没有结果文案`)
      assert.equal(g.s.event, null)
      for (const v of Object.values(g.s.stock)) assert.ok(Number.isFinite(v) && v >= 0, `${id}/${i} 库存 ${v}`)
      for (const p of g.s.people) for (const k of ['hp', 'sat', 'hyd', 'eng', 'mor'] as const) assert.ok(p[k] >= 0 && p[k] <= 100, `${id}/${i} ${p.id}.${k}=${p[k]}`)
      for (let n = 0; n < 60 && !g.s.over; n++) { g.step(); if (g.s.strike) g.resolveStrike(); if (g.s.event) break }
    }
  }
})

test('一无所有的时候，每个事件也至少有一个选项点得动', () => {
  const g = make('空手'); until(g, 12); while (g.s.event) g.choose(0)
  for (const r in g.s.stock) g.s.stock[r as 'wood'] = 0
  for (const id of Object.keys(EVENTS)) {
    const who = g.alive().slice(0, 2), data = EVENTS[id].init?.(g) ?? {}
    assert.ok(EVENTS[id].choices({ g, who, data }).some(c => !c.need || c.need()), id)
  }
})

test('随机打法跑完全程，所有数值始终在合法范围', () => {
  for (const seed of ['甲', '乙', '丙', '丁']) {
    const g = make(seed)
    for (let d = 2; d <= 60 && !g.s.over; d += 3) {
      runBot(g, PROFILES.random, d)
      for (const [k, v] of Object.entries(g.s.stock)) assert.ok(Number.isFinite(v) && v >= -1e-6, `${seed} 第${d}天 ${k}=${v}`)
      for (const p of g.s.people) { assert.ok(Number.isFinite(p.x + p.z + p.hp + p.mor)); assert.ok(p.hp >= 0 && p.hp <= 100) }
    }
  }
})

test('食物见底时，“按建议排”会把多数人派去找吃的，且至少一人打水', () => {
  const g = make('断粮'); until(g, 8); while (g.s.event) g.choose(0)
  for (const f of ['fruit', 'fish', 'meat', 'veg', 'meal', 'ration'] as const) g.s.stock[f] = 0
  g.s.stock.water = 6
  for (const p of g.alive()) { p.expedition = null; p.eng = 90; p.mor = 60; p.job = 'craft'; p.ail = []; p.hp = 90 }
  const jobs = [...suggestJobs(g).values()], food: JobId[] = ['gather', 'fish', 'hunt']
  assert.ok(jobs.filter(j => food.includes(j)).length * 2 >= jobs.length, jobs.join())
  assert.ok(jobs.includes('water'), jobs.join())
})

test('减半口粮会挨饿，但不会把有存粮的营地直接饿死', () => {
  const g = make('减半'); g.s.policies.ration = 0
  for (let d = 2; d < 14; d++) {
    for (const [id, j] of suggestJobs(g)) g.assign(id, j)
    g.s.stock.meal = 40; g.s.stock.water = 40
    while (g.day < d) { g.step(); if (g.s.event) g.choose(0) }
  }
  assert.equal(g.alive().filter(p => p.cause === '饥饿').length + g.s.people.filter(p => !p.alive && p.cause === '饥饿').length, 0)
  assert.ok(g.alive().every(p => p.hp > 40), g.alive().map(p => p.hp | 0).join())
})

test('手艺树没有环，前置都存在；建筑需要的手艺都学得到', () => {
  for (const t of TECH_IDS) {
    for (const n of TECHS[t].need) assert.ok(TECHS[n].col < TECHS[t].col, `${t} 的前置 ${n} 应该在更浅的一列`)
  }
  for (const b of Object.values(BUILDINGS)) if ((b as { tech?: string }).tech) assert.ok(TECH_IDS.includes((b as { tech?: string }).tech as never))
})

test('任选五人都能开局', () => {
  for (let i = 0; i < PEOPLE_IDS.length; i++) {
    const team = [...PEOPLE_IDS, ...PEOPLE_IDS].slice(i, i + 5)
    const g = Game.create({ seedText: '队' + i, difficulty: 'normal', team })
    assert.deepEqual(g.s.people.map(p => p.id), team)
    assert.ok(team.every(id => PEOPLE[id].end.length > 0))
    until(g, 4)
  }
})
