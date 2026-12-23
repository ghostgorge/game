import type { Game } from './game.ts'
import { DIARY, REGION_IDS } from './data/regions.ts'
import { PEOPLE } from './data/people.ts'
import { JOBS } from './data/defs.ts'
import type { JobId } from './types.ts'

export interface Ending {
  win: boolean; score: number; rank: string; title: string; line: string
  parts: { label: string; got: number; max: number; note: string }[]
  people: { id: string; alive: boolean; tag: string; text: string }[]
  extra: string[]
}
const TAGS: Partial<Record<JobId | 'explore', string>> = { gather: '采集能手', water: '挑水的人', wood: '伐木工', stone: '采石匠', salvage: '拾荒大师', fish: '渔夫', hunt: '猎人', craft: '建造者', cook: '掌勺人', care: '守护者', rest: '思想家', explore: '探路者' }

/** 多条评价路线：没有一条路能同时拿满，结局称号取最突出的那条 */
export function evaluate(g: Game): Ending {
  const s = g.s, live = g.alive(), total = s.people.length, win = s.over === 'win'
  const mor = live.length ? live.reduce((a, p) => a + p.mor, 0) / live.length : 0
  const lost = s.people.filter(p => !p.alive).length
  const camp = s.buildings.filter(b => b.progress >= 1 && b.type !== 'fire').reduce((a, b) => a + (b.type === 'hut' ? 2 : 1) * (b.hp > 50 ? 1 : 0.6), 0)
  const deep = REGION_IDS.filter(r => (s.explored[r] ?? 0) >= 2).length, open = REGION_IDS.filter(r => r !== 'camp' && g.regionOpen(r)).length
  const parts = [
    { label: '同伴', got: Math.max(0, Math.round(40 * (live.length / Math.max(5, total)) - lost * 3)), max: 40, note: `${live.length} 人登船${lost ? `，${lost} 人留在了岛上` : ''}` },
    { label: '心气', got: Math.round(15 * Math.min(1, mor / 78)), max: 15, note: `平均心情 ${Math.round(mor)}` },
    { label: '营地', got: Math.round(15 * Math.min(1, camp / 15)), max: 15, note: `${s.buildings.filter(b => b.progress >= 1).length} 座建筑` },
    { label: '足迹', got: Math.round(9 * open / 9 + 6 * deep / 6), max: 15, note: `探明 ${open}/9 处，日记 ${s.diary.length}/${DIARY.length} 页` },
    { label: '信标', got: g.beaconLevel() * 5, max: 15, note: g.beaconLevel() ? `第 ${g.beaconLevel()} 阶` : '没有建' },
  ]
  let score = parts.reduce((a, p) => a + p.got, 0)
  if (!win) score = Math.round(Math.min(35, (g.day / 60) * 35))
  if (win && s.difficulty === 'hard') score = Math.min(100, Math.round(score * 1.08))
  const rank = !win ? 'F' : score >= 90 ? 'S' : score >= 76 ? 'A' : score >= 60 ? 'B' : score >= 44 ? 'C' : 'D'
  let title = '回家的人', line = '六十天，一天不多，一天不少。'
  if (!win) { title = `第 ${g.day} 天`; line = '船依然会在第六十天来。只是滩上没有人向它挥手。' }
  else if (lost === 0 && score >= 90) { title = '一个都没少'; line = '船长数了两遍人数，然后摘下了帽子。' }
  else if (g.beaconLevel() >= 3) { title = '新的守塔人'; line = '船还在三十海里外，就看见了你们的光。' }
  else if (deep >= 5) { title = '岛的朋友'; line = '你们比任何海图都更了解这座岛。沈渡的日记被带上了船。' }
  else if (camp >= 14) { title = '安家的人'; line = '水手们上岸后愣了一下：这哪里是难民，这是个村子。' }
  else if (mor >= 72 && lost === 0) { title = '一家人'; line = '上船的时候，没有人愿意第一个走。' }
  else if (live.length === 1) { title = '最后一个'; line = '你把其他人的名字，一个一个念给了船长听。' }
  else if (lost >= 3) { title = '沉默的甲板'; line = '船开出去很远，还有人站在船尾，看着那几座小小的坟。' }
  const extra: string[] = []
  if (s.flags.photo) extra.push(s.flags.photo === 1 ? '陈默的那张合影，后来挂在了每个人家里。' : '船靠岸前，陈默按下了最后一次快门。')
  if (s.counters.turtles) extra.push('据说很多年后，有人在那片沙滩上见过几十只成年的海龟。')
  if (s.counters.whale) extra.push('返航途中，一头鲸跟着船游了很久。')
  if (s.flags.raft_ok) extra.push('乘筏子离开的人站在船头，第一个跳进水里游了过来。')
  else if (s.flags.rafted) extra.push('那只筏子再也没有消息。船长答应会一直留意。')
  if (s.diary.length === DIARY.length) extra.push('沈渡的七页日记被完整地带了回去。七号灯塔重新出现在了海图上。')
  const people = s.people.map(p => {
    const h = Object.entries(p.hours).filter(([k]) => k !== 'rest').sort((a, b) => b[1] - a[1])[0]
    const tag = h && h[1] > 5 ? TAGS[h[0] as JobId] ?? '同伴' : '同伴'
    return { id: p.id, alive: p.alive, tag: p.alive ? tag : `第 ${p.diedDay} 天 · ${p.cause}`, text: p.alive ? (win ? PEOPLE[p.id].end : '') : `${PEOPLE[p.id].name}埋在能看见海的地方。${h ? `大家记得，做${h[0] === 'explore' ? '探索' : JOBS[h[0] as JobId].name}这件事，没有人比得过他。`.replace('他', PEOPLE[p.id].look.f ? '她' : '他') : ''}` }
  })

  return { win, score, rank, title, line, parts, people, extra }
}
