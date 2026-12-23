import type { Game } from './game.ts'
import type { JobId, Person } from './types.ts'
import { PEOPLE } from './data/people.ts'
import { BUILDINGS } from './data/defs.ts'
import { REGIONS } from './data/regions.ts'

export interface Advice { id: string; tone: 'bad' | 'warn' | 'plain'; text: string; act?: { k: 'build' | 'tech' | 'people' | 'map' | 'policy' | 'person'; id?: string } }

/** 顾问：把散在各处的隐藏状态汇成「现在最该操心的几件事」。只提示现象和方向，不替玩家做决定。 */
export function advise(g: Game): Advice[] {
  const s = g.s, live = g.alive(), out: Advice[] = [], n = live.length
  const add = (id: string, tone: Advice['tone'], text: string, act?: Advice['act']) => out.push({ id, tone, text, act })
  const wd = g.waterDays(), fd = g.foodDays()
  for (const p of live) {
    if (p.coma > 0) add('coma' + p.id, 'bad', `${PEOPLE[p.id].name}昏迷，还能撑 ${Math.ceil(p.coma)} 小时${live.some(q => q.job === 'care') ? '，正在抢救' : '，快安排人照护'}`, { k: 'person', id: p.id })
    else if (p.hp < 32) add('hp' + p.id, 'bad', `${PEOPLE[p.id].name}身体快撑不住了`, { k: 'person', id: p.id })
  }
  if (wd < 1) add('water', 'bad', '淡水不够撑过今天，马上派人打水', { k: 'people' })
  else if (wd < 2) add('water', 'warn', `淡水只够 ${wd.toFixed(1)} 天`, { k: 'people' })
  if (fd < 1) add('food', 'bad', '食物不够撑过今天', { k: 'people' })
  else if (fd < 2) add('food', 'warn', `食物只够 ${fd.toFixed(1)} 天`, { k: 'people' })
  if (s.fireOut && g.weatherId !== 'typhoon') add('fire', 'bad', '火灭了：没有木材', { k: 'people' })
  else if (s.stock.wood < 5) add('fire', 'warn', '柴火快烧完了', { k: 'people' })
  const next = s.weather.findIndex((w, i) => i >= g.day && w.seen && (w.id === 'storm' || w.id === 'typhoon') && i < g.day + 6)
  if (next >= 0) { const dd = next + 1 - g.day; add('storm', dd <= 2 ? 'warn' : 'plain', `${dd === 1 ? '明天' : dd + ' 天后'}有${s.weather[next].id === 'typhoon' ? '台风' : '风暴'}${g.beds() < n ? `，还有 ${n - g.beds()} 人没有铺位` : ''}`, { k: 'build', id: g.unlocked('hut') ? 'hut' : 'leanto' }) }
  if (live.some(p => g.sick(p) > 25) && !live.some(p => p.job === 'care')) add('care', 'warn', '有人病着，但没有人负责照护', { k: 'people' })
  if (g.beds() < n && next < 0) add('beds', g.day > 3 ? 'warn' : 'plain', `有 ${n - g.beds()} 人睡在露天，睡不好也容易着凉`, { k: 'build', id: 'leanto' })
  if (s.stock.fish + s.stock.meat + s.stock.veg > 6 && !live.some(p => p.job === 'cook')) add('cook', 'warn', '有生食没人做，鲜货放一天坏两成', { k: 'people' })
  if (s.buildings.some(b => b.progress < 1) && !live.some(p => p.job === 'craft')) add('site', 'warn', '工地没人开工，派一位工匠', { k: 'people' })
  const hurt = s.buildings.filter(b => b.progress >= 1 && b.hp < 40)
  if (hurt.length) add('repair', 'warn', `${BUILDINGS[hurt[0].type].name}快要散架了，需要工匠修理`, { k: 'people' })
  const idle = live.filter(p => p.job !== 'rest' && p.idleH > 2.5 && p.coma <= 0)
  if (idle.length) add('idle', 'plain', `${idle.map(p => PEOPLE[p.id].name).join('、')}没活可干`, { k: 'person', id: idle[0].id })
  if (live.length && live.every(p => p.job === 'rest')) add('jobs', 'warn', '所有人都闲着，先给大家分派岗位', { k: 'people' })
  if (!s.research && g.day >= 2) add('tech', 'plain', '还没选定要琢磨的手艺，灵感在白白攒着', { k: 'tech' })
  const low = live.filter(p => p.mor < 35)
  if (low.length) add('mor', 'warn', `${low.map(p => PEOPLE[p.id].name).join('、')}情绪很低，点开看看原因`, { k: 'person', id: low[0].id })
  if (g.strain > 4 && s.policies.hours === 2) add('strain', g.strain > 5.5 ? 'bad' : 'warn', '连着赶工太久了，大家又累又容易受伤，歇几天吧', { k: 'policy' })
  const full = (['wood', 'fiber', 'stone'] as const).filter(r => s.stock[r] >= g.capOf(r) - 1)
  if (full.length) add('cap', 'plain', '有资源堆满了，再采只能丢掉', { k: 'build', id: 'depot' })
  if (!g.regionOpen('spring') && g.day <= 4) add('spring', 'plain', `北边：${REGIONS.spring.tip}`, { k: 'map', id: 'spring' })
  const rank = { bad: 0, warn: 1, plain: 2 }
  return out.sort((a, b) => rank[a.tone] - rank[b.tone])
}

/**
 * 一套「过得去」的排班建议。玩家可以一键采用（后期减少微操），平衡测试的机器人也用它。
 * bias 用来模拟偏科的玩法。
 */
export function suggestJobs(g: Game, bias: Partial<Record<JobId, number>> = {}): Map<string, JobId> {
  const s = g.s, out = new Map<string, JobId>()
  const free: Person[] = []
  for (const p of g.alive()) {
    if (p.expedition) continue
    if (g.bedridden(p) || p.eng < 18 || (p.job === 'rest' && p.eng < 55 && p.idleH < 1 && g.day > 1) || p.mor < 22) out.set(p.id, 'rest')
    else free.push(p)
  }
  const st = s.stock, wd = g.waterDays(), fd = g.foodDays(), n = g.alive().length
  const sick = g.alive().filter(p => p.coma > 0 || g.sick(p) > 22 || p.hp < 45).length
  const raw = st.fish + st.meat + st.veg
  const sites = s.buildings.filter(b => b.progress < 1).length, hurt = s.buildings.filter(b => b.progress >= 1 && b.hp < 62).length
  const dem: Record<JobId, number> = {
    water: wd < 1 ? 12 : wd < 2 ? 6 : wd < 3.4 ? 2.6 : 0.2,
    gather: (fd < 2 ? 6 : fd < 4 ? 3 : 1) + (st.fiber < 8 ? 1.8 : 0) + (st.herb < 3 && g.regionOpen('spring') ? 1.6 : 0),
    fish: fd < 2 ? 5 : fd < 4 ? 2.8 : fd < 7 ? 1.4 : 0.3,
    hunt: g.jobOpen('hunt') ? (fd < 4 ? 2 : fd < 7 ? 1 : 0.2) : 0,
    wood: st.wood < 6 ? 6 : st.wood < 18 ? 3 : st.wood < 40 ? 1.9 : 0.4,
    stone: st.stone < 8 ? 1.9 : st.stone < 26 ? 1.2 : 0.2,
    salvage: g.jobOpen('salvage') && g.regionOpen('wreck') ? (st.scrap < 6 ? 1.7 : st.scrap < 20 ? 1 : 0.1) : 0,
    craft: (sites ? 5 : 0) + (hurt ? 3 : 0) + (g.built('bench').length ? 1.7 : 0.1),
    cook: (raw > 5 ? 6 : raw > 1 ? 2.4 : 0.2) + (g.built('garden').length ? 1.6 : 0),
    care: sick ? 5 + sick * 2 : 0.5,
    rest: 0.4,
  }
  // 快断粮时一切让路：先保住嘴，再谈工程和偏好
  const sat = g.alive().reduce((a, p) => a + p.sat, 0) / Math.max(1, n), famine = fd < 1 || sat < 45
  if (famine) { dem.gather = 9; dem.fish = 8.5; dem.hunt *= 2; dem.wood *= st.wood < 3 ? 1 : 0.4; dem.stone *= 0.2; dem.salvage *= 0.2; dem.craft *= 0.3; if (!g.alive().some(p => p.coma > 0)) dem.care *= 0.4 }
  else for (const k in bias) dem[k as JobId] *= bias[k as JobId]!
  if (g.stormy) for (const k of ['gather', 'fish', 'hunt', 'wood', 'stone', 'salvage', 'water'] as JobId[]) dem[k] *= 0.15
  while (free.length) {
    let best: [Person, JobId, number] | null = null
    for (const p of free) for (const j of Object.keys(dem) as JobId[]) {
      const skill = { gather: 'gather', water: 'wood', wood: 'wood', stone: 'wood', salvage: 'craft', fish: 'fish', hunt: 'fish', craft: 'craft', cook: 'cook', care: 'care', rest: null }[j] as keyof Person['xp'] | null
      const v = dem[j] * (skill ? 0.8 + 0.17 * g.level(p, skill) : 1) * (p.job === j ? 1.12 : 1)
      if (!best || v > best[2]) best = [p, j, v]
    }
    const [p, j] = best!
    out.set(p.id, j); free.splice(free.indexOf(p), 1)
    dem[j] *= { water: n > 6 ? 0.45 : 0.25, gather: famine ? 0.7 : 0.5, fish: famine ? 0.65 : 0.45, hunt: 0.6, wood: 0.45, stone: 0.3, salvage: 0.3, craft: sites ? 0.4 : 0.15, cook: 0.12, care: 0.15, rest: 0.6 }[j]
  }
  return out
}
