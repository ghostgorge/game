import type { Game } from './game.ts'
import type { JobId, Person } from './types.ts'
import { PEOPLE } from './data/people.ts'
import { chance, pick } from './rng.ts'

type Line = [string, Person['thoughtTone']]
const JOB: Record<JobId, string[]> = {
  gather: ['这丛果子下周还能再结一轮。', '蕉麻要挑老的砍，搓绳才结实。', '小心，叶子背面有刺。'],
  water: ['每一趟都在算步子。', '水面上有自己的脸，瘦了。', '要是能一次多背点就好了。'],
  wood: ['这棵长得真直。', '听声音，快倒了。', '木头是热的，太阳晒了一天。'],
  stone: ['敲下去，虎口发麻。', '这块石头像只乌龟。', '石头里有红线，是铁。'],
  make: ['火色正好，别动风门。', '铁水比太阳还亮。', '这个齿轮，咬上了。'],
  salvage: ['这颗螺丝还能用。', '船名只剩后半个字了。'],
  fish: ['别出声，它们在往这边游。', '给它们留点小的。', '浪花里有银光。'],
  hunt: ['脚印是新的。', '风向不对，它们闻得到。'],
  craft: ['量两遍，锯一遍。', '还差一根横梁。', '这个榫头，严丝合缝。'],
  cook: ['再撒一点海盐。', '锅底有点糊，凑合吃。', '香味能把人从林子里叫回来。'],
  care: ['伤口别沾水。', '今天谁脸色不好？', '说说话，比吃药管用。'],
  rest: ['听一会儿浪吧。', '云跑得比昨天快。', '这会儿家里该吃晚饭了。'],
}

/** 头顶的想法：把隐藏变量翻译成人话。有难处先说难处，没难处才闲聊；同一句话不会两个人同时说。 */
export function thoughtFor(g: Game, p: Person): Line {
  const s = g.s, v = PEOPLE[p.id].voice, bad: Line[] = [], idle: Line[] = []
  if (p.hyd < 35) bad.push(['嗓子要冒烟了。', 'bad'], ['舌头贴着上颚，撕不下来。', 'bad'])
  if (p.sat < 35) bad.push([s.policies.ration === 0 ? '半份饭，越吃越饿。' : '肚子在叫。', 'bad'], ['梦见红烧肉了。', 'bad'])
  if (p.eng < 28) bad.push(['手都抬不起来了。', 'bad'], ['站着都能睡着。', 'bad'])
  if (p.sleptOut) bad.push(['昨晚后背全是露水。', 'bad'], ['沙子里有虫，一夜没合眼。', 'bad'])
  if (g.sick(p) > 25) bad.push(['头重脚轻的。', 'bad'], ['别管我，忙你们的。', 'bad'])
  const dom = Math.max(p.diet.fruit, p.diet.fish, p.diet.meat, p.diet.veg)
  if (dom > 0.74) bad.push([p.diet.fish === dom ? '又是鱼……' : p.diet.fruit === dom ? '再吃椰子我要变椰子了。' : p.diet.meat === dom ? '想吃口青的。' : '芋头、芋头、还是芋头。', 'bad'])
  if (p.job !== 'rest' && p.idleH > 2) bad.push(['好像没我的活儿。', 'bad'])
  if (s.policies.hours === 2 && p.mor < 55) bad.push(['天都黑了还在干。', 'bad'])
  if (p.mor < 40) bad.push([v.bad, 'bad'])

  const day = g.day, w = g.weatherId
  if (p.mor > 58) idle.push([v.good, 'good'], [v.good, 'good'])
  for (const t of JOB[p.job]) idle.push([t, 'plain'])
  if (w === 'rain' || w === 'heavy') idle.push(['集雨器在唱歌。', 'plain'], ['衣服拧得出水。', 'plain'])
  if (w === 'heat') idle.push(['沙子烫脚。', 'plain'])
  if (w === 'fog') idle.push(['五步外就看不见人了。', 'plain'])
  if (g.stormy) idle.push(['屋顶可千万撑住。', 'bad'])
  if (day <= 3) idle.push(['慢慢来，日子要一天一天过。', 'plain'], ['铜牌上说六十天。六十天。', 'plain'], ['谁带了火柴？', 'plain'])
  if (g.ashy) idle.push(['灰落在睫毛上，像雪。', 'bad'])
  if (g.era >= 1) idle.push([['', '有人管这儿叫「村里」了。', '石头路，踩着踏实。', '汽笛一响，就知道该吃饭了。'][g.era], 'good'])
  if (g.crowd()) idle.push(['转个身都能碰到人。', 'bad'])
  if (g.tension > 40) idle.push(['有些人说话越来越冲了。', 'bad'])
  if (s.rival.stance === 'ally') idle.push(['石湾那边的烟，今天也升起来了。', 'good'])
  if (s.rival.stance === 'foe') idle.push(['晚上得留个人盯着北边。', 'bad'])
  if (day >= 28 && day <= 32) idle.push(['过半了。', 'good'])
  if (g.dayInCycle >= 50) idle.push([`还有 ${60 - g.dayInCycle} 天。`, 'plain'], ['第一件事，洗个热水澡。', 'good'])
  if (g.dayInCycle >= 57) idle.push(['你们听，是不是汽笛？', 'good'])
  if (g.beaconLevel() > 0) idle.push(['有灯亮着，心里踏实。', 'good'])
  if (g.regionOpen('ruins')) idle.push(['那些石像，好像在看海。', 'plain'])
  const mate = g.alive().find(q => q.id !== p.id && q.coma <= 0 && Math.hypot(q.x - p.x, q.z - p.z) < 5)
  if (mate) idle.push([`${PEOPLE[mate.id].name}，搭把手。`, 'plain'])

  const taken = new Set(g.alive().filter(q => q !== p && s.t < q.thoughtUntil + 6).map(q => q.thought))
  const fresh = (a: Line[]) => { const f = a.filter(l => !taken.has(l[0]) && l[0] !== p.thought); return f.length ? f : a }
  return pick(s, fresh(bad.length && !chance(s, 0.25) ? bad : idle))
}
