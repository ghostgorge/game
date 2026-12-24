import type { Game } from './game.ts'
import { DIARY, REGION_IDS } from './data/regions.ts'
import { PEOPLE } from './data/people.ts'
import { JOBS } from './data/defs.ts'
import { ERAS } from './data/levels.ts'
import { CHARTERS, TRAITS } from './data/traits.ts'
import type { JobId } from './types.ts'

export interface Ending {
  win: boolean; score: number; rank: string; title: string; line: string
  endless: boolean
  parts: { label: string; got: number; max: number; note: string }[] // max=0：无尽模式的累加分，没有上限
  people: { id: string; alive: boolean; tag: string; text: string }[]
  extra: string[]
}
const TAGS: Partial<Record<JobId | 'explore', string>> = { gather: '采集能手', water: '挑水的人', wood: '伐木工', stone: '采石匠', make: '炉前工', salvage: '拾荒大师', fish: '渔夫', hunt: '猎人', craft: '建造者', cook: '掌勺人', care: '守护者', rest: '思想家', explore: '探路者' }

/** 多条评价路线：没有一条路能同时拿满，结局称号取最突出的那条 */
export function evaluate(g: Game): Ending {
  const s = g.s, live = g.alive(), total = s.people.length, win = s.over === 'win'
  const mor = live.length ? live.reduce((a, p) => a + p.mor, 0) / live.length : 0
  const lost = s.people.filter(p => !p.alive).length
  const endless = s.mode === 'endless'
  // 建筑按等级计：一座三级的楼抵三座草棚，快塌的打六折
  const camp = s.buildings.filter(b => g.lv(b) >= 1 && b.type !== 'fire').reduce((a, b) => a + g.lv(b) * (b.hp > 45 ? 1 : 0.6), 0)
  const deep = REGION_IDS.filter(r => (s.explored[r] ?? 0) >= 2).length, regs = REGION_IDS.length - 1, open = REGION_IDS.filter(r => r !== 'camp' && g.regionOpen(r)).length
  const built = s.buildings.filter(b => g.lv(b) >= 1).length
  const parts = endless ? [
    { label: '岁月', got: g.day * 5, max: 0, note: `撑过 ${g.day} 天，送走 ${s.counters.ships ?? 0} 班船` },
    { label: '人丁', got: live.length * 22 + (s.counters.homed ?? 0) * 12 - lost * 8, max: 0, note: `${live.length} 人在岛上${s.counters.homed ? `，${s.counters.homed} 人回了家` : ''}${lost ? `，埋了 ${lost} 人` : ''}` },
    { label: '时代', got: g.era * 130, max: 0, note: ERAS[g.era].name },
    { label: '建设', got: Math.round(camp * 7) + (s.counters.roads ?? 0) * 18 + Object.keys(s.outposts).length * 14, max: 0, note: `${built} 座建筑，${s.counters.roads ?? 0} 条路，${Object.keys(s.outposts).length} 处据点` },
    { label: '手艺', got: s.tech.length * 9, max: 0, note: `${s.tech.length} 门` },
    { label: '劫难', got: (s.counters.strikes ?? 0) * 25 + (s.counters.shield ?? 0) * 15, max: 0, note: `熬过 ${s.counters.strikes ?? 0} 场灾害，${s.counters.shield ?? 0} 场几乎无损` },
    { label: '足迹', got: open * 8 + deep * 10 + (s.counters.voyages ?? 0) * 6, max: 0, note: `探明 ${open} 处，出海 ${s.counters.voyages ?? 0} 次` },
  ] : [
    { label: '同伴', got: Math.max(0, Math.round(30 * (live.length / Math.max(5, total)) - lost * 3)), max: 30, note: `${live.length} 人登船${lost ? `，${lost} 人留在了岛上` : ''}` },
    { label: '心气', got: Math.round(10 * Math.min(1, mor / 78)), max: 10, note: `平均心情 ${Math.round(mor)}` },
    { label: '建设', got: Math.min(28, g.era * 5 + Math.round(13 * Math.min(1, camp / 36))), max: 28, note: `${ERAS[g.era].name}，${built} 座建筑` },
    { label: '手艺', got: Math.round(12 * Math.min(1, s.tech.length / 32)), max: 12, note: `${s.tech.length} 门` },
    { label: '足迹', got: Math.round(5 * open / regs + 5 * deep / 6), max: 10, note: `探明 ${open}/${regs} 处，日记 ${s.diary.length}/${DIARY.length} 页` },
    { label: '信标', got: Math.round(g.beaconLevel() * 10 / 3), max: 10, note: g.beaconLevel() ? `第 ${g.beaconLevel()} 阶` : '没有建' },
  ]
  let score = parts.reduce((a, p) => a + p.got, 0)
  if (!endless) {
    if (!win) score = Math.round(Math.min(35, (g.day / 60) * 35))
    if (win && s.difficulty === 'hard') score = Math.round(score * 1.08)
    if (win && s.difficulty === 'easy') score = Math.round(score * 0.94)
    score = Math.min(100, score)
  } else score = Math.round(score * (s.difficulty === 'hard' ? 1.25 : s.difficulty === 'easy' ? 0.75 : 1))
  const rank = endless ? (score >= 2400 ? 'S' : score >= 1700 ? 'A' : score >= 1150 ? 'B' : score >= 700 ? 'C' : score >= 350 ? 'D' : 'F') : !win ? 'F' : score >= 88 ? 'S' : score >= 74 ? 'A' : score >= 60 ? 'B' : score >= 46 ? 'C' : 'D'
  let title = '回家的人', line = '六十天，一天不多，一天不少。'
  if (endless) {
    title = win ? ['离岛的人', '村长', '镇长', '造岛的人'][g.era] : `第 ${g.day} 天`
    line = win ? ['船开走以后，草棚还在风里晃了很久。', '回头看，村口的烟还没散。', '船长说，海图上该给这个镇子写个名字了。', '入夜以后，整座岛的灯从船尾一直亮到看不见的地方。'][g.era] : ['岛又变回了岛。', '火塘凉了，可石头还在那里。', '钟再也没有人敲。后来的船员说，这里曾经有过一座镇子。', '烟囱不再冒烟。很多年以后，有人在藤蔓底下找到了整整一条街。'][g.era]
  }
  else if (!win) { title = `第 ${g.day} 天`; line = '船依然会在第六十天来。只是滩上没有人向它挥手。' }
  else if (g.era >= 3) { title = '造岛的人'; line = '汽船鸣笛的时候，岸上的汽笛也响了。船长以为自己开错了地方。' }
  else if (lost === 0 && score >= 88) { title = '一个都没少'; line = '船长数了两遍人数，然后摘下了帽子。' }
  else if (g.beaconLevel() >= 3) { title = '新的守塔人'; line = '船还在三十海里外，就看见了你们的光。' }
  else if (deep >= 5) { title = '岛的朋友'; line = '你们比任何海图都更了解这座岛。沈渡的日记被带上了船。' }
  else if (g.era >= 2) { title = '镇长'; line = '石头路一直修到了码头。来接人的水手，先在集市上逛了一圈。' }
  else if (camp >= 18) { title = '安家的人'; line = '水手们上岸后愣了一下：这哪里是难民，这是个村子。' }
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
  if (s.rival.merged) extra.push('石湾的人和你们一起上了船。两面旗子缝成了一面。')
  else if (s.rival.stance === 'ally') extra.push('石湾的人站在另一条舷梯上。两边的火堆，是同时熄掉的。')
  else if (s.rival.stance === 'foe') extra.push(s.rival.won > s.rival.lost ? '石湾的人坐在船的另一头。秦峥走过来，递了一支没点着的烟。' : '石湾的人坐在船的另一头。整段航程，两边没有说过一句话。')
  if (s.lastStrike && (s.counters.strikes ?? 0) >= 3) extra.push(`这六十天里，地动、海啸、山火和兽群来过 ${s.counters.strikes} 回。营地还在。`)
  if (s.traits.length) extra.push(`岛的脾气：${s.traits.map(t => TRAITS[t].name).join('、')}${s.charters.length ? `。立过的约：${s.charters.map(c => CHARTERS[c].name).join('、')}` : ''}。`)
  const people = s.people.map(p => {
    const h = Object.entries(p.hours).filter(([k]) => k !== 'rest').sort((a, b) => b[1] - a[1])[0]
    const tag = h && h[1] > 5 ? TAGS[h[0] as JobId] ?? '同伴' : '同伴'
    return { id: p.id, alive: p.alive, tag: p.alive ? tag : `第 ${p.diedDay} 天 · ${p.cause}`, text: p.alive ? (win ? PEOPLE[p.id].end : '') : `${PEOPLE[p.id].name}埋在能看见海的地方。${h ? `大家记得，做${h[0] === 'explore' ? '探索' : JOBS[h[0] as JobId].name}这件事，没有人比得过他。`.replace('他', PEOPLE[p.id].look.f ? '她' : '他') : ''}` }
  })

  return { win, endless, score, rank, title, line, parts, people, extra }
}
