import type { Game } from './game.ts'
import type { HazardId, Person } from './types.ts'
import { chance, irange, range, weighted } from './rng.ts'
import { PEOPLE } from './data/people.ts'
import { MORE } from './events2.ts'

export interface Ctx { g: Game; who: Person[]; data: Record<string, number | string> }
/** hint 是可读性的关键：把可能的后果说清楚方向，但不说死数值 */
export interface Choice { label: string; hint: string; need?: () => boolean; run: () => string }
export interface EventDef {
  title: string
  art: 'sea' | 'camp' | 'jungle' | 'people' | 'night' | 'fire' | 'storm' | 'sick' | 'ship' | 'quake' | 'wave' | 'volcano' | 'beast' | 'cove' | 'town' | 'ore'
  omen?: HazardId // 灾害前兆：界面会附上眼下的防范情况
  w: (g: Game) => number // 0 = 当前不会发生
  once?: boolean
  gap?: number // 同一事件的最短间隔天数
  who?: (g: Game) => Person[] | null
  init?: (g: Game) => Record<string, number | string> // 触发时掷一次骰子存进 data；choices 会反复求值，不能在里面随机
  text: (c: Ctx) => string
  choices: (c: Ctx) => Choice[]
}
const nm = (p?: Person) => (p ? PEOPLE[p.id].name : '有人')
const S = (g: Game) => g.s.stock

export const EVENTS: Record<string, EventDef> = {
  crate: {
    title: '漂来的木箱', art: 'sea', gap: 9, w: () => 1.2,
    text: () => '早上退潮后，沙滩上多了一只钉得死死的木箱，箱角印着半个褪色的船徽。',
    choices: ({ g }) => [
      { label: '撬开看看', hint: '多半有用，也可能空欢喜', run: () => {
        const k = irange(g.s, 0, 4)
        if (k === 0) { g.gain('ration', 10); return '是一箱压缩饼干，只受潮了一点点。' }
        if (k === 1) { g.gain('scrap', 6); g.gain('wood', 4); return '一箱机器零件。对别人是废品，对你们不是。' }
        if (k === 2) { g.gain('herb', 6); return '急救包！纱布和药粉都还能用。' }
        if (k === 3) { g.mood(null, '木箱里的惊喜', 10, 4); return '满满一箱圣诞装饰。没有一件有用，可所有人都笑了，把彩带挂在了篝火边。' }
        g.gain('wood', 5); return '空的。拆了当柴，也不算白捡。'
      } },
      { label: '直接拆了当木料', hint: '稳拿木材和纤维', run: () => { g.gain('wood', 9); g.gain('fiber', 4); return '没人知道里面本来有什么。木料倒是实打实的。' } },
    ],
  },
  stranger: {
    title: '海上漂来一个人', art: 'sea', gap: 11, w: g => (g.s.reserve.length && g.day >= 5 && g.day <= 44 && g.alive().length < g.room() ? 1.9 : 0),
    text: ({ g }) => { const id = g.s.reserve[0]; const d = PEOPLE[id]; return `一块舱门板随着潮水漂近，上面趴着一个人，还有气。\n是${d.name}——同一条船上的${d.role}，${d.age} 岁。` },
    choices: ({ g }) => {
      const id = g.s.reserve[0], d = PEOPLE[id]
      return [
        { label: `把${d.name}抬回营地`, hint: `多一双手，也多一张嘴。特长「${d.trait}」：${d.traitDesc}`, run: () => { const p = g.joinPerson(id); g.ail(p, 'cold', 30); g.mood(null, '又救回一个人', 8, 4); g.think(p, '……我还以为只剩我了。', 'plain', 8); return `${d.name}醒来第一句话是问：「还有谁在？」` } },
        { label: '留下水和食物，给他指路去椰林湾', hint: '−6 水 −6 食物；大家心里会过不去', need: () => S(g).water >= 6 && g.foodTotal() >= 6, run: () => { g.use('water', 6); let n = 6; for (const f of ['ration', 'fruit', 'meal', 'fish'] as const) { n -= g.use(f, n); if (n <= 0) break } g.s.reserve = g.s.reserve.filter(r => r !== id); g.s.flags['left_' + id] = g.day; g.mood(null, '没有收留他', -9, 5); return '他点点头，没有说什么，沿着海岸慢慢走远了。那天晚上火边很安静。' } },
      ]
    },
  },
  tracks: {
    title: '营地外的蹄印', art: 'jungle', gap: 8, w: g => (g.day >= 6 && !g.built('fence').length ? 1.3 : 0),
    text: () => '泥地上一圈新鲜的蹄印，绕着放食物的地方转了三圈，又退回了林子里。它们今晚还会来。',
    choices: ({ g }) => [
      { label: '挖一个陷阱', hint: '−6 木材 −3 纤维；六成把握抓到大家伙', need: () => S(g).wood >= 6 && S(g).fiber >= 3, run: () => { g.use('wood', 6); g.use('fiber', 3); g.count('boar_seen'); if (chance(g.s, 0.62)) { g.gain('meat', 14); return '半夜一声闷响。天亮时，坑里躺着一头足够吃好几天的野猪。' } return '陷阱被绕开了。它们比想象中聪明。' } },
      { label: '把火烧旺，熬过今晚', hint: '−8 木材，稳妥', need: () => S(g).wood >= 8, run: () => { g.use('wood', 8); return '火光照到了林子边缘。有几双眼睛亮了一下，然后消失了。' } },
      { label: '不管它', hint: '可能没事，可能损失一批食物', run: () => { g.count('boar_seen'); if (chance(g.s, 0.6)) { let l = 0; for (const f of ['fruit', 'fish', 'meat', 'meal', 'veg'] as const) { const n = S(g)[f] * 0.3; S(g)[f] -= n; l += n } return `天亮时，食物堆被拱得乱七八糟，少了 ${Math.round(l)} 份。` } return '一夜平安。运气也是一种资源。' } },
    ],
  },
  quarrel: {
    title: '吵起来了', art: 'people', gap: 7, w: g => { const m = g.alive().reduce((a, p) => a + p.mor, 0) / g.alive().length; return g.alive().length >= 3 ? (m < 45 ? 2.4 : m < 58 ? 1 : 0.25) : 0 },
    who: g => { const a = g.pickPeople(2, p => p.id !== 'man'); return a.length === 2 ? a : null },
    text: ({ who }) => `${nm(who[0])}和${nm(who[1])}为了谁多分了一勺饭吵了起来，声音越来越大，其他人都停下了手里的活。`,
    choices: ({ g, who: [a, b] }) => [
      { label: `站在${nm(a)}这边`, hint: `${nm(a)}舒坦，${nm(b)}会记着`, run: () => { g.mood(a, '有人替我说话', 10, 4); g.mood(b, '被当众驳了面子', -16, 5); return `${nm(b)}摔了碗走开了。` } },
      { label: `站在${nm(b)}这边`, hint: `${nm(b)}舒坦，${nm(a)}会记着`, run: () => { g.mood(b, '有人替我说话', 10, 4); g.mood(a, '被当众驳了面子', -16, 5); return `${nm(a)}一整天没再开口。` } },
      { label: '让他们俩一起去收拾沙滩', hint: '两人耗掉半天体力，关系或许能修好', run: () => { a.eng = Math.max(5, a.eng - 25); b.eng = Math.max(5, b.eng - 25); if (chance(g.s, 0.72)) { g.mood(a, '不打不相识', 12, 6); g.mood(b, '不打不相识', 12, 6); g.gain('wood', 5); return '回来时两个人抬着同一根木头，谁也不提早上的事。' } g.mood(a, '还在生气', -8, 3); g.mood(b, '还在生气', -8, 3); return '两个人各捡各的，走了两条路回来。' } },
    ],
  },
  birthday: {
    title: '今天是个日子', art: 'people', gap: 12, w: g => (g.day > 7 ? 0.9 : 0),
    who: g => { const p = g.pickPeople(1, p => !g.s.flags['bday_' + p.id]); return p.length ? p : null },
    text: ({ who }) => `${nm(who[0])}盯着木头上的刻痕看了很久，小声说了一句：「按日子算，今天是我生日。」`,
    choices: ({ g, who: [p] }) => [
      { label: '煮一锅好的，大家一起过', hint: '−7 食物，所有人心情大涨', need: () => g.foodTotal() >= 9, run: () => { g.s.flags['bday_' + p.id] = 1; let n = 7; for (const f of ['meal', 'fruit', 'veg', 'ration', 'fish'] as const) { n -= g.use(f, n); if (n <= 0) break } g.mood(null, '岛上的生日', 9, 4); g.mood(p, '他们记得我的生日', 20, 6); return `没有蛋糕，椰子壳里插了一根小树枝。${nm(p)}闭着眼许了很久的愿。` } },
      { label: '拍拍肩膀，说声生日快乐', hint: '不花什么，也算有心', run: () => { g.s.flags['bday_' + p.id] = 1; g.mood(p, '一句生日快乐', 6, 3); return `${nm(p)}笑了笑，说：「回去再补。」` } },
    ],
  },
  mushroom: {
    title: '一窝蘑菇', art: 'jungle', gap: 14, w: g => (g.phase === 'rain' || g.weatherId === 'rain' ? 1.6 : 0.4),
    who: g => g.pickPeople(1),
    text: ({ g, who }) => g.person('su')?.alive ? `${nm(who[0])}捧回来一窝蘑菇。苏禾看了一眼就把其中三朵挑出来扔进了火里：「剩下的可以吃。」` : `${nm(who[0])}捧回来一大窝蘑菇，颜色好看得有点过分。`,
    choices: ({ g, who: [p] }) => g.person('su')?.alive ? [
      { label: '听苏禾的，下锅', hint: '安全，加餐', run: () => { g.gain('meal', 9); g.mood(null, '一锅鲜汤', 5, 2); return '汤鲜得让人想起家里的厨房。' } },
    ] : [
      { label: '煮了吃', hint: '+9 熟食，但有人可能中毒', run: () => { g.gain('meal', 9); if (chance(g.s, 0.45)) { g.ail(p, 'poison', 55); return '第一口很鲜。半小时以后就不鲜了。' } return '没事！而且真的很好吃。' } },
      { label: '扔掉', hint: '不冒这个险', run: () => { g.mood(p, '白跑一趟', -4, 2); return '荒岛第一课：不认识的东西，不进嘴。' } },
    ],
  },
  bottle: {
    title: '漂流瓶', art: 'sea', gap: 20, w: g => (g.day >= 5 ? 0.8 : 0),
    text: () => '浪把一只玻璃瓶推到脚边。瓶口封着蜡，里面卷着一张发黄的纸。',
    choices: ({ g }) => [
      { label: '念给大家听', hint: '不知道写了什么，但总归是外面的声音', run: () => { g.mood(null, '瓶子里的信', 10, 4); return '「捡到它的人：我今年九岁，我想知道海的另一边有没有人。如果有，请你今天也要开心。」念完以后，很久没有人说话，但每个人都在笑。' } },
      { label: '把纸反过来，写上求救，扔回去', hint: '也许有人会看到……增加灵感', run: () => { g.addInsight(7); g.s.flags.bottle = g.day; return '瓶子重新漂了出去。有人开始认真地算洋流的方向。' } },
    ],
  },
  turtle: {
    title: '海龟上岸', art: 'night', gap: 30, once: true, w: g => (g.day >= 8 ? 0.9 : 0),
    text: () => '月光下，一只很老的海龟爬上沙滩，挖了坑，产下一百多枚蛋，然后头也不回地游走了。',
    choices: ({ g }) => [
      { label: '把蛋都挖出来', hint: '+16 食物；有人会看不下去', run: () => { g.gain('meal', 16); g.mood(null, '那一窝龟蛋', -7, 5); return '吃得很饱。没有人提起那只海龟。' } },
      { label: '只拿十几枚，把坑埋好', hint: '+6 食物', run: () => { g.gain('meal', 6); g.mood(null, '留了一些给大海', 3, 4); return '坑重新填平了，上面压了一圈石头。' } },
      { label: '一枚不动，轮流守着', hint: '不拿食物，换来一些更长久的东西', run: () => { g.mood(null, '守着那窝龟蛋', 9, 8); g.s.queue.push({ id: 'hatch', day: g.day + 16 }); return '有人在旁边插了块牌子：「第八号住户」。' } },
    ],
  },
  hatch: {
    title: '第八号住户搬家', art: 'night', w: () => 0,
    text: () => '沙子自己动了起来。先是一只，然后是几十只，巴掌大的小海龟跌跌撞撞地朝着月光跑。',
    choices: ({ g }) => [{ label: '给它们清出一条路', hint: '', run: () => { g.mood(null, '小海龟都下海了', 16, 7); g.count('turtles'); return '所有人排成两列，赶走海鸟，直到最后一只被浪接走。它们离开这座岛，只用了四分钟。' } }],
  },
  whale: {
    title: '搁浅的鲸', art: 'sea', once: true, w: g => (g.day >= 16 && g.day <= 50 ? 0.7 : 0),
    text: () => '一头小鲸搁浅在浅滩上，喷出来的水雾越来越低。潮水要到傍晚才涨。',
    choices: ({ g }) => [
      { label: '宰了它', hint: '一大批肉和油；这件事会压在心里', run: () => { g.gain('meat', 34); g.gain('ration', 6); g.mood(null, '那头鲸的眼睛', -12, 6); return '肉多得吃不完。那天夜里，好几个人都没睡着。' } },
      { label: '泼水、挖沟，陪它等到涨潮', hint: '全员耗掉大量体力；没有任何实际好处', run: () => { for (const p of g.alive()) p.eng = Math.max(6, p.eng - 30); g.mood(null, '它游走了', 18, 8); g.count('whale'); return '傍晚，水没过了它的背。它在湾口停了一下，像是回了个头。' } },
    ],
  },
  rats: {
    title: '老鼠', art: 'camp', gap: 10, w: g => (g.foodTotal() > 45 ? 1.8 : 0),
    text: ({ g }) => `存粮多了，老鼠也跟着来了。${g.foodTotal() > 70 ? '粮堆底下已经有了一整个家族。' : '夜里能听见它们在咬绳子。'}`,
    choices: ({ g }) => [
      { label: '搭架子把食物吊起来', hint: '−8 木材 −6 纤维，根治', need: () => S(g).wood >= 8 && S(g).fiber >= 6, run: () => { g.use('wood', 8); g.use('fiber', 6); g.s.eventLog.rats = g.day + 60; return '食物都离了地。老鼠仰着头看了两晚，搬走了。' } },
      { label: '趁早多吃一点', hint: '损失 15% 存粮，心情略好', run: () => { for (const f of ['fruit', 'fish', 'meat', 'veg', 'meal', 'ration'] as const) S(g)[f] *= 0.85; g.mood(null, '敞开吃了一顿', 5, 2); return '与其喂老鼠，不如喂自己。' } },
      { label: '随它去', hint: '损失约三成，可能有人生病', run: () => { for (const f of ['fruit', 'fish', 'meat', 'veg', 'meal'] as const) S(g)[f] *= 0.7; const p = g.pickPeople(1)[0]; if (p && chance(g.s, 0.4)) g.ail(p, 'fever', 40); return '第二天早上，袋子轻了一大截。' } },
    ],
  },
  radio: {
    title: '收音机', art: 'camp', once: true, w: g => (g.day >= 9 && g.s.stock.scrap >= 4 ? 1.3 : 0),
    who: g => { const p = g.alive().filter(p => p.coma <= 0).sort((a, b) => b.xp.craft - a.xp.craft); return p.slice(0, 1) },
    text: ({ who }) => `打捞上来的箱子里有一台泡过水的收音机。${nm(who[0])}拆开看了看：「少几个零件。也不是不能修。」`,
    choices: ({ g, who: [p] }) => [
      { label: '拿 6 份废铁给它修', hint: '修好后能听天气；手艺越好越有把握', need: () => S(g).scrap >= 6, run: () => { g.use('scrap', 6); if (chance(g.s, 0.5 + g.level(p, 'craft') * 0.13)) { g.addItem('radio'); return '「……东南沿海，明日多云……」沙沙声里传出人说话的声音，有人当场哭了。' } g.gain('scrap', 3); g.addInsight(5); return '冒了一股烟。不过至少弄明白了线圈是怎么绕的。' } },
      { label: '拆了当零件', hint: '+5 废铁', run: () => { g.gain('scrap', 5); return '物尽其用。' } },
    ],
  },
  light: {
    title: '海上有光', art: 'night', gap: 16, w: g => (g.day >= 17 && g.day <= 45 ? 1 : 0),
    text: () => '半夜，守在滩上的人喊了起来：海平线上有一点光，很慢地在动。',
    choices: ({ g }) => [
      { label: '把能烧的都点上', hint: `−16 木材；${g.beaconLevel() ? '信标会大大增加被看见的机会' : '看见的机会不大'}`, need: () => S(g).wood >= 16, run: () => {
        g.use('wood', 16)
        if (chance(g.s, 0.18 + g.beaconLevel() * 0.24)) { g.gain('ration', 16); g.gain('herb', 6); g.gain('scrap', 6); g.mood(null, '他们看见我们了', 16, 7); return '那点光停住了。天亮时，一只橙色的空投箱漂在湾里，上面用油漆写着：「坚持住，船期不变。」' }
        g.mood(null, '光走远了', -9, 3); return '火烧了一整夜。那点光没有停。'
      } },
      { label: '按住大家，不浪费柴火', hint: '船期就在那儿，不会变', run: () => { g.mood(null, '看着那点光走远', -4, 3); return '没有人说话。那点光用了二十分钟才消失。' } },
    ],
  },
  homesick: {
    title: '想家', art: 'night', gap: 9, w: g => (g.alive().some(p => p.mor < 48) ? 1.6 : 0.5),
    who: g => { const a = g.alive().filter(p => p.coma <= 0).sort((x, y) => x.mor - y.mor); return a.slice(0, 1) },
    text: ({ who }) => `${nm(who[0])}一个人坐在礁石上，叫了三声才回过头，眼睛是红的。`,
    choices: ({ g, who: [p] }) => [
      { label: '坐下来陪着聊聊', hint: '耽误一个上午，但值得', run: () => { p.eng = Math.max(5, p.eng - 8); g.mood(p, '有人陪我坐了一会儿', 18, 5); return `聊的都是小事：楼下的早点摊、没还的书、忘了关的灯。${nm(p)}最后说：「走吧，干活。」` } },
      { label: '让大家今天都早点收工', hint: '全员心情好一些，体力恢复一些；今天少干半天', run: () => { for (const q of g.alive()) q.eng = Math.min(100, q.eng + 10); g.mood(null, '偷来的半天', 8, 3); for (const r of ['wood', 'fruit'] as const) g.use(r, 3); return '下午没人干活。有人教大家用椰子壳打保龄球。' } },
      { label: '给他找点活干，忙起来就好了', hint: '不耽误事；他可能会更难受', run: () => { g.mood(p, '没人听我说', -8, 4); return `${nm(p)}点点头，拿起工具走了。` } },
    ],
  },
  monkeys: {
    title: '猴子', art: 'jungle', gap: 12, w: g => (g.s.stock.fruit > 10 ? 1 : 0),
    text: () => '一群猴子蹲在棚顶，每只手里都拿着你们的果子，吃得很有礼貌。',
    choices: ({ g }) => [
      { label: '赶走它们', hint: '能保住大半果子，有人可能被抓伤', run: () => { S(g).fruit *= 0.85; const p = g.pickPeople(1)[0]; if (p && chance(g.s, 0.3)) { g.ail(p, 'injury', 26); return `果子保住了，${nm(p)}的胳膊上多了三道印子。` } return '它们骂骂咧咧地走了。' } },
      { label: '喂它们，看看它们从哪儿来', hint: '−6 野果；也许会带来点线索', run: () => { g.use('fruit', 6); g.addInsight(6); if (chance(g.s, 0.5)) { g.gain('herb', 3); return '跟着猴群走了一段，发现它们专门啃一种草叶子——是能止血的草药。' } return '猴子吃饱走了。大家花了一下午学它们怎么开椰子。' } },
    ],
  },
  wildfire: {
    title: '山火', art: 'fire', once: true, w: g => (g.phase === 'dry' && (g.day - 1) % 15 >= 5 ? 3 : 0),
    text: () => '林子那边升起一道灰柱，风里全是焦味。火正往这边走，走得不快，但没有要停的意思。',
    choices: ({ g }) => [
      { label: '所有人去扑火', hint: '保住林子；很累，可能烧伤', run: () => { for (const p of g.alive()) p.eng = Math.max(4, p.eng - 34); const p = g.pickPeople(1)[0]; if (p && chance(g.s, 0.55)) g.ail(p, 'injury', range(g.s, 30, 50)); g.mood(null, '我们把火扑灭了', 9, 5); return '用湿树枝打了六个小时。天黑时，最后一处火星被踩灭了。' } },
      { label: '砍出一条隔离带', hint: '−14 木材 −14 水，保住营地和大半林子', need: () => S(g).wood >= 14 && S(g).water >= 14, run: () => { g.use('wood', 14); g.use('water', 14); burn(g, 0.25); return '火烧到隔离带前停住了，不甘心地冒着烟。' } },
      { label: '守住营地，让它烧', hint: '林子会损失一大片，几天内木材和野果都会少', run: () => { burn(g, 0.6); g.mood(null, '焦黑的林子', -8, 6); return '火从山脚烧到海边才停。整整两天，天是橙色的。' } },
    ],
  },
  plague: {
    title: '好几个人都在咳嗽', art: 'sick', once: true, w: g => (g.phase === 'rain' && (g.day - 1) % 15 >= 6 ? 3 : 0),
    who: g => g.pickPeople(2),
    text: ({ who }) => `先是${nm(who[0])}，然后是${nm(who[1])}。湿衣服、湿床铺、湿柴火，病气在棚子里转了一圈又一圈。`,
    choices: ({ g, who }) => [
      { label: '熬一大锅草药汤，每人两碗', hint: '−8 草药，基本能压下去', need: () => S(g).herb >= 8, run: () => { g.use('herb', 8); for (const p of who) g.ail(p, 'cold', 25); return '苦得所有人的脸皱成一团。两天后，咳嗽声稀了。' } },
      { label: '把病人隔开，其他人照常', hint: '两人发热，但不会传开；他们会觉得孤单', run: () => { for (const p of who) { g.ail(p, 'fever', 46); g.mood(p, '一个人躺着', -10, 4) } return '隔着一块帆布，外面的人每隔一会儿就喊一声他们的名字。' } },
      { label: '扛一扛就过去了', hint: '可能会传给更多人', run: () => { for (const p of who) g.ail(p, 'fever', 50); for (const p of g.alive()) if (!who.includes(p) && chance(g.s, 0.4)) g.ail(p, 'fever', 36); return '没有扛过去。' } },
    ],
  },
  shark: {
    title: '背鳍', art: 'sea', gap: 18, w: g => (g.alive().some(p => p.job === 'fish') ? 1.1 : 0),
    text: () => '捕鱼的人连滚带爬地跑回沙滩：一片灰色的背鳍正在浅水里慢慢画圈。',
    choices: ({ g }) => [
      { label: '这几天离水远点', hint: '4 天内捕鱼产量减半', run: () => { g.s.flags.shark = g.s.t + 96; return '海是它的，暂时。' } },
      { label: '用长矛和绳子对付它', hint: '需要长矛；收获很大，也很危险', need: () => g.has('spear'), run: () => { const p = g.pickPeople(1, p => p.id !== 'man')[0]; if (chance(g.s, 0.62)) { g.gain('fish', 18); g.mood(null, '我们打败了一条鲨鱼', 10, 5); return '它翻起肚皮的时候，沙滩上爆发出一阵欢呼。' } if (p) g.ail(p, 'injury', 62); g.s.flags.shark = g.s.t + 72; return `绳子断了。${nm(p)}被拖出去十几米才松手。` } },
    ],
  },
  raft: {
    title: '有人想走', art: 'people', once: true, w: g => (g.day >= 22 && g.day <= 42 && g.alive().length >= 5 ? (g.alive().some(p => p.mor < 45) ? 2.6 : 0.8) : 0),
    who: g => { const a = g.alive().filter(p => p.coma <= 0 && p.id !== 'man').sort((x, y) => x.mor - y.mor); return a.slice(0, 1) },
    text: ({ who }) => `${nm(who[0])}在后滩偷偷扎了一只筏子。被发现以后也不躲：「我不想再等了。给我三天的水，我去把船带回来。」`,
    choices: ({ g, who: [p] }) => [
      { label: '拆了筏子，好好谈一次', hint: '人留下了；心里那道坎要慢慢过', run: () => { g.gain('wood', 10); g.mood(p, '走不了了', -14, 5); g.mood(null, '谁都没有走', 5, 4); return '谈到半夜。最后两个人一起把筏子拆了，烧了一堆很旺的火。' } },
      { label: '给他水和干粮，送他走', hint: `−14 水 −10 食物，${nm(p)}会离开营地，去向难料`, need: () => S(g).water >= 14 && g.foodTotal() >= 10, run: () => {
        g.use('water', 14); let n = 10; for (const f of ['ration', 'meal', 'fruit', 'fish'] as const) { n -= g.use(f, n); if (n <= 0) break }
        g.s.people = g.s.people.filter(q => q !== p); g.s.flags.rafted = g.day; g.s.flags['raft_ok'] = chance(g.s, 0.55) ? 1 : 0; g.s.flags['raft_' + p.id] = 1
        g.mood(null, `${nm(p)}出海了`, -8, 6)
        if (g.s.flags.raft_ok) g.s.queue.push({ id: 'raftback', day: g.day + irange(g.s, 9, 12) })
        return `${nm(p)}没有回头。筏子越来越小，最后和浪头分不清了。`
      } },
    ],
  },
  raftback: {
    title: '一架飞机', art: 'sea', w: () => 0,
    text: () => '引擎声从云里钻出来。一架小飞机绕着岛转了两圈，扔下三只降落伞。',
    choices: ({ g }) => [{ label: '跑过去！', hint: '', run: () => { g.gain('ration', 20); g.gain('herb', 10); g.gain('scrap', 8); g.gain('water', 20); g.mood(null, '有人替我们把话带到了', 22, 10); return '箱子里除了吃的和药，还有一张字条：「你们的人到了。船按期来，一个都别少。」是他的字迹。' } }],
  },
  broken: {
    title: '斧头断了', art: 'camp', gap: 12, w: g => (g.day >= 7 ? 0.9 : 0),
    text: () => '最趁手的那把斧头从柄上断开了，接着是锅，接着是鱼线。东西好像约好了一起坏。',
    choices: ({ g }) => [
      { label: '停下来，全都修好', hint: '−6 木材 −4 纤维 −1 废铁', need: () => S(g).wood >= 6 && S(g).fiber >= 4 && S(g).scrap >= 1, run: () => { g.use('wood', 6); g.use('fiber', 4); g.use('scrap', 1); g.addInsight(3); return '修完以后比原来还顺手。' } },
      { label: '凑合着用', hint: '3 天内所有人干活慢 15%', run: () => { g.s.flags.toolbroke = g.s.t + 72; return '砍一刀要喘两口气。' } },
    ],
  },
  moon: {
    title: '月亮很圆', art: 'night', gap: 26, w: g => (g.weatherId === 'sunny' && g.day > 10 ? 0.9 : 0),
    text: () => '今晚的月亮大得像挂在桅杆上。有人搬出了椰子壳，有人开始敲。',
    choices: ({ g }) => [
      { label: '唱到半夜', hint: '心情大涨；明天大家会困', run: () => { g.mood(null, '那个月圆的晚上', 13, 5); for (const p of g.alive()) p.eng = Math.max(8, p.eng - 14); return '最后一首歌谁都不会，但谁都跟着哼了。' } },
      { label: '早点睡，明天还有活', hint: '体力恢复好一些', run: () => { for (const p of g.alive()) p.eng = Math.min(100, p.eng + 10); return '月亮自己亮了一夜。' } },
    ],
  },
  eve: {
    title: '海的颜色变了', art: 'storm', w: () => 0,
    text: ({ g }) => `没有风，也没有鸟。海面平得像一块铁，天边压着一道从没见过的黑线。\n台风明天就到，会刮整整两天。现在结实的铺位有 ${g.sturdyBeds()} 个，你们有 ${g.alive().length} 个人。`,
    choices: ({ g }) => [
      { label: '留在营地，加固每一根绳子', hint: g.sturdyBeds() >= g.alive().length ? '−10 木材 −8 纤维；木屋够住，值得一守' : '−10 木材 −8 纤维；铺位不够，会有人暴露在风里', need: () => S(g).wood >= 10 && S(g).fiber >= 8, run: () => { g.use('wood', 10); g.use('fiber', 8); for (const b of g.s.buildings) b.hp = Math.min(130, b.hp + 30); return '所有能捆的都捆上了。剩下的，交给木头和绳子。' } },
      { label: '带上干粮，撤进回声洞', hint: g.item('refuge') ? '人最安全；营地没人看着，食物和建筑听天由命' : '需要先「清理洞厅」', need: () => g.item('refuge'), run: () => { if (!g.s.flags.refuge) g.toggleRefuge(); return '最后一个人离开前，回头看了看火堆，把它埋好了。' } },
      { label: '该做的都做了，睡吧', hint: '什么都不花', run: () => '夜里，第一阵风来敲门了。' },
    ],
  },
  horizon: {
    title: '天边的黑点', art: 'ship', w: () => 0,
    text: () => '有人揉了三次眼睛才敢喊出声。海平线上，一个黑点，后面拖着一缕很细的烟。\n船期没有变。再守两天。',
    choices: ({ g }) => [{ label: '把好消息告诉每一个人', hint: '', run: () => { g.mood(null, '船来了', 25, 5); g.s.flags.ship = 1; return '没有人哭，也没有人喊。大家排成一排，看了很久很久。' } }],
  },
  p_zhou: {
    title: '周师傅的怀表', art: 'people', once: true, w: g => (g.person('zhou')?.alive && g.day > 12 ? 0.8 : 0), who: g => [g.person('zhou')!],
    text: () => '周铁生的怀表停了。那是出门前孙女抓过的东西，表盖上还有一个很小的牙印。他拆开看了看，又合上了。',
    choices: ({ g, who: [p] }) => [
      { label: '用 2 份废铁试着给他修', hint: '小事一桩，但对他不是', need: () => S(g).scrap >= 2, run: () => { g.use('scrap', 2); g.mood(p, '表又走了', 22, 12); return '滴答，滴答。他听了一会儿，说：「比原来还准。」' } },
      { label: '告诉他，回去再修也不迟', hint: '一句安慰', run: () => { g.mood(p, '停了的表', -4, 4); return '他点点头，把表放回贴身的口袋里。' } },
    ],
  },
  p_chen: {
    title: '最后一张胶卷', art: 'people', once: true, w: g => (g.person('chen')?.alive && g.day > 14 ? 0.8 : 0), who: g => [g.person('chen')!],
    text: () => '陈默终于开口：相机里还剩最后一张。他问大家，想拍什么。',
    choices: ({ g, who: [p] }) => [
      { label: '拍一张合影', hint: '所有人心情上涨', run: () => { g.s.flags.photo = 1; g.mood(null, '那张合影', 9, 10); g.mood(p, '他们让我站中间', 14, 10); return '他设了定时，跑进人群里，站得有点僵。咔嚓。' } },
      { label: '留着，等船来那天拍', hint: '给第 60 天留一个念想', run: () => { g.s.flags.photo = 2; g.addInsight(4); g.mood(p, '还有一张没拍', 8, 20); return '他把相机包好，挂在了最高的那根梁上。' } },
    ],
  },
  p_man: {
    title: '小满不见了', art: 'jungle', once: true, w: g => (g.person('man')?.alive && g.day > 8 ? 1 : 0), who: g => [g.person('man')!],
    text: () => '吃早饭的时候少了一个人。小满的鞋印往林子里去了。',
    choices: ({ g, who: [p] }) => [
      { label: '所有人放下活去找', hint: '全员消耗体力，一定能找回来', run: () => { for (const q of g.alive()) q.eng = Math.max(6, q.eng - 18); g.gain('herb', 4); g.mood(p, '他们都来找我了', 15, 6); return '她蹲在一棵树下，怀里抱着一捧草药：「阿雅姐说快不够了。」' } },
      { label: '派一个人去就好', hint: '省力；可能有点风险', run: () => { const q = g.pickPeople(1, x => x !== p)[0]; if (chance(g.s, 0.3)) { g.ail(p, 'injury', 34); return `${nm(q)}在一条土沟里找到了她，脚踝肿得老高。` } g.gain('fruit', 6); return `${nm(q)}把她牵了回来，她口袋里装满了野果。` } },
    ],
  },
  p_luo: {
    title: '那台泵', art: 'night', once: true, w: g => (g.person('luo')?.alive && g.day > 10 ? 0.8 : 0), who: g => [g.person('luo')!],
    text: () => '罗杰喝了点发酵的椰子水，第一次说起那天的机舱：「要是我早十分钟发现那台泵……」',
    choices: ({ g, who: [p] }) => [
      { label: '「你最后一个出来，是因为你在救人。」', hint: '说出大家都知道的事', run: () => { g.mood(p, '有人替他说出来了', 20, 10); return '他低着头，过了很久，说：「谢谢。」' } },
      { label: '静静听完', hint: '有时候这就够了', run: () => { g.mood(p, '说出来了', 10, 6); g.addInsight(3); return '火烧完了一轮，他站起来添了柴。' } },
    ],
  },
}

Object.assign(EVENTS, MORE)

function burn(g: Game, k: number) {
  for (const n of g.s.nodes) {
    if (!['jungle', 'spring'].includes(n.region) || !['tree', 'bush', 'reed'].includes(n.type)) continue
    if (chance(g.s, k)) { n.amt = 0; if (n.type === 'tree') n.dead = irange(g.s, 9, 14); g.fx.push({ k: 'node', id: n.id }) }
  }
}

export function fireEvent(g: Game, id: string, who?: string[]): boolean {
  const d = EVENTS[id]
  let ppl = who?.map(w => g.person(w)).filter((p): p is Person => !!p?.alive) ?? null
  if (!ppl && d.who) { ppl = d.who(g); if (!ppl?.length) return false }
  g.s.event = { id, who: (ppl ?? []).map(p => p.id), data: d.init?.(g) ?? {} }
  g.s.eventLog[id] = g.day
  g.fx.push({ k: 'sound', id: 'event' })
  return true
}

/** 每天 8 点掷一次骰子；台风前夜与「天边的黑点」是固定剧情 */
export function tryDailyEvent(g: Game) {
  const s = g.s, day = g.day
  if (!g.alive().length) return
  if (s.weather[day]?.id === 'typhoon' && s.weather[day - 1].id !== 'typhoon' && !s.flags.refuge) { fireEvent(g, 'eve'); return }
  if (g.dayInCycle === 58) { fireEvent(g, 'horizon'); return }
  const q = s.queue.find(q => q.day <= day)
  if (q && !g.stormy) { s.queue = s.queue.filter(x => x !== q); if (fireEvent(g, q.id, q.who)) return }
  if (day < 3 || g.stormy || g.dayInCycle > 57) return
  if (!chance(s, 0.36 + 0.16 * (day - s.lastEventDay - 1))) return
  const pool = Object.keys(EVENTS).filter(id => {
    const d = EVENTS[id], last = s.eventLog[id]
    return !(last !== undefined && (d.once || day - last < (d.gap ?? 8)))
  })
  for (let i = 0; i < 4; i++) {
    const id = weighted(s, pool, id => EVENTS[id].w(g))
    if (id && fireEvent(g, id)) { s.lastEventDay = day; return }
  }
}

