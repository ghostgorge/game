import type { SkillId } from '../types.ts'

export interface PersonDef {
  id: string; name: string; role: string; age: number
  bio: string
  trait: string; traitDesc: string
  skills: Partial<Record<SkillId, number>>
  look: { skin: string; hair: string; top: string; bottom: string; style: 'short' | 'long' | 'bun' | 'bald' | 'cap' | 'bob' | 'beard' | 'tails'; h: number; f?: boolean }
  voice: { good: string; bad: string }
  end: string // 获救后的小传
}

export const PEOPLE: Record<string, PersonDef> = {
  lin: {
    id: 'lin', name: '林海', role: '大副', age: 38,
    bio: '救生艇是他掌的舵。上岸后第一件事是把每个人数了三遍。',
    trait: '沉着', traitDesc: '他在队里时，全员心情下跌速度 −20%',
    skills: { fish: 3, explore: 2 },
    look: { skin: '#c98d62', hair: '#1c1c22', top: '#f2f4f3', bottom: '#27405c', style: 'cap', h: 1.04 },
    voice: { good: '风向不错，稳住就行。', bad: '我不能先倒下。' },
    end: '林海重新拿到了船长证。他的第一条航线，每六十天经过一座没有名字的小岛。',
  },
  su: {
    id: 'su', name: '苏禾', role: '植物学研究生', age: 26,
    bio: '标本夹没舍得丢，跟着她一起漂上了岸。',
    trait: '识草木', traitDesc: '采集野果、纤维和草药的产量 +25%',
    skills: { gather: 3, care: 1 },
    look: { skin: '#f0c7a0', hair: '#4a2f20', top: '#7fb069', bottom: '#5b4a3a', style: 'tails', h: 0.96, f: true },
    voice: { good: '这种蕨类我只在图鉴上见过！', bad: '标本都受潮了……' },
    end: '苏禾的论文致谢写了整整一页，最后一行是：「以及岛上第七号石像旁的那株芋头。」',
  },
  zhou: {
    id: 'zhou', name: '周铁生', role: '木匠', age: 57,
    bio: '本来是去看刚出生的孙女。他说，船来之前，先把房子盖好。',
    trait: '老手艺', traitDesc: '他盖的建筑耐久 +25%；但体力消耗 +12%',
    skills: { craft: 3, wood: 2 },
    look: { skin: '#b97f56', hair: '#9a9a98', top: '#8c5a3c', bottom: '#3d3a38', style: 'beard', h: 0.98 },
    voice: { good: '这根梁，能用三十年。', bad: '腰不行了，歇口气。' },
    end: '周铁生给孙女打了一张小木床，床头刻着一座岛，和六十道很浅的刀痕。',
  },
  ya: {
    id: 'ya', name: '阿雅', role: '急诊护士', age: 31,
    bio: '倒了三年夜班，终于休上的年假，第二天船就沉了。',
    trait: '夜班体质', traitDesc: '由她守夜时几乎不损失体力',
    skills: { care: 3, cook: 1 },
    look: { skin: '#e2ab84', hair: '#20181c', top: '#e8736b', bottom: '#2f3b46', style: 'bun', h: 0.98, f: true },
    voice: { good: '体温都正常，难得。', bad: '药不够了，谁都别再受伤。' },
    end: '阿雅回到急诊科。新来的护士问她怎么从不慌，她说：「我在岛上值过六十天的班。」',
  },
  chen: {
    id: 'chen', name: '陈默', role: '登山摄影师', age: 34,
    bio: '话很少。相机进了水，他每天还是会举起来看一眼。',
    trait: '独行', traitDesc: '单独探索不增加风险；不受热闹场合的心情加成',
    skills: { explore: 3, wood: 1 },
    look: { skin: '#d9a273', hair: '#2b2320', top: '#e0a030', bottom: '#4b5548', style: 'short', h: 1.02 },
    voice: { good: '上面视野很好。', bad: '……没事。' },
    end: '那台进水的相机最后洗出了一张照片：海滩上所有人的背影，和远处一艘很小的船。',
  },
  mei: {
    id: 'mei', name: '梅姨', role: '早餐店老板', age: 52,
    bio: '凌晨三点起床起了二十年。岛上没有闹钟，她还是三点醒。',
    trait: '巧手', traitDesc: '同样的食材多做出 20% 的饭',
    skills: { cook: 3, care: 1 },
    look: { skin: '#eab78e', hair: '#3a2a2a', top: '#5d8fb8', bottom: '#6b4c5a', style: 'bob', h: 0.93, f: true },
    voice: { good: '锅里还有，都来添一碗。', bad: '巧妇也难为无米之炊哟。' },
    end: '梅姨的早餐店多了一道「荒岛鱼羹」，只在每月六十号供应——也就是，永远吃不到。',
  },
  luo: {
    id: 'luo', name: '罗杰', role: '轮机工', age: 45,
    bio: '沉船前最后一个离开机舱。总觉得是自己没修好那台泵。',
    trait: '拆解', traitDesc: '采石与打捞的产量 +35%',
    skills: { craft: 2, wood: 1, explore: 1 },
    look: { skin: '#9c6a48', hair: '#141214', top: '#3f6b66', bottom: '#2a2d33', style: 'bald', h: 1.06 },
    voice: { good: '废铁？这是宝贝。', bad: '要是那台泵没坏……' },
    end: '事故报告证明那台泵没有问题。罗杰把报告复印了一份，寄给了每一个一起在岛上待过的人。',
  },
  man: {
    id: 'man', name: '小满', role: '初中生', age: 14,
    bio: '一个人去找在外地工作的妈妈。口袋里有半包受潮的饼干。',
    trait: '小太阳', traitDesc: '吃得少 30%，全员心情基准 +4；但干活慢 15%',
    skills: { explore: 1, gather: 1 },
    look: { skin: '#f3cda8', hair: '#33241e', top: '#ffd45c', bottom: '#4d7ea8', style: 'long', h: 0.82, f: true },
    voice: { good: '我又捡到一个好看的贝壳！', bad: '我有点想妈妈了。' },
    end: '小满在码头上见到了妈妈。她从口袋里掏出一把贝壳，一共六十个，一天一个。',
  },
}
export const PEOPLE_IDS = Object.keys(PEOPLE)

/** 石湾的人：另一条救生艇上的幸存者。结盟以后可能搬过来，合村以后全都算自己人 */
const COVE: PersonDef[] = [
  { id: 'qin', name: '秦峥', role: '船上保安队长', age: 41, bio: '石湾那边都听他的。话硬，粥先给别人盛。', trait: '领头', traitDesc: '他在队里时，守备 +6', skills: { fish: 2, wood: 2, explore: 1 }, look: { skin: '#b9835a', hair: '#15151a', top: '#2f3a4a', bottom: '#23272f', style: 'short', h: 1.07 }, voice: { good: '队形不错。', bad: '别让他们看出来。' }, end: '秦峥把石湾那面旗叠好带走了。后来每年六十号，两边的人都会聚一次。' },
  { id: 'fang', name: '方圆', role: '小学老师', age: 33, bio: '在沙子上教人认字，涨潮就下课。', trait: '会讲课', traitDesc: '队里灵感 +8%', skills: { care: 2, gather: 2 }, look: { skin: '#ecc19a', hair: '#2b1d18', top: '#c8a2c8', bottom: '#40506b', style: 'bob', h: 0.97, f: true }, voice: { good: '今天这一课，叫「我们」。', bad: '粉笔用完了……' }, end: '方圆的班上多了一节课，讲潮汐、观星和怎么跟陌生人说第一句话。' },
  { id: 'gu', name: '顾阿公', role: '老渔民', age: 66, bio: '看一眼水色就知道底下有没有鱼。', trait: '识水', traitDesc: '他捕鱼的产量 +25%', skills: { fish: 4 }, look: { skin: '#a8734b', hair: '#d8d8d4', top: '#55707a', bottom: '#3a3f42', style: 'beard', h: 0.95 }, voice: { good: '水色正，有货。', bad: '海今天不高兴。' }, end: '顾阿公没坐大船的客舱，在船尾站了一路，说那边看得见水。' },
  { id: 'wei', name: '魏冬', role: '电焊工', age: 29, bio: '手上全是疤，每一道都能讲出来历。', trait: '火候', traitDesc: '他在高炉和工厂的产量 +30%', skills: { craft: 3, wood: 1 }, look: { skin: '#d19a6c', hair: '#201a18', top: '#8a4a2f', bottom: '#33363c', style: 'cap', h: 1.03 }, voice: { good: '这一炉，漂亮。', bad: '风门别乱动。' }, end: '魏冬用岛上带回来的铁打了一把椅子，坐上去有海浪的声音——他自己这么说。' },
  { id: 'ning', name: '宁宁', role: '舞蹈演员', age: 24, bio: '脚伤没好利索，还是会在月亮底下练功。', trait: '会跳舞', traitDesc: '聚餐的好心情多留 2 天', skills: { gather: 2, cook: 1 }, look: { skin: '#f2cfae', hair: '#1f1512', top: '#e07a9a', bottom: '#5a3f5a', style: 'bun', h: 1, f: true }, voice: { good: '跟着拍子，一二三。', bad: '脚踝又肿了。' }, end: '宁宁编了一支舞，叫《六十日》。最后一幕，台上所有人都朝着观众席挥手。' },
  { id: 'he', name: '贺老板', role: '建材商人', age: 48, bio: '口袋里还装着一把卷尺和半本账。', trait: '会算账', traitDesc: '他在队里时，交换多得 10%', skills: { craft: 1, wood: 2 }, look: { skin: '#dba57c', hair: '#3a3431', top: '#a88b4a', bottom: '#4a4038', style: 'bald', h: 0.99 }, voice: { good: '这买卖，值。', bad: '亏本的事我见多了。' }, end: '贺老板把那本账撕了，只留下最后一页，上面写着：两清。' },
  { id: 'tang', name: '唐糖', role: '兽医', age: 30, bio: '说人和动物差不多，都是疼了不肯讲。', trait: '敢下手', traitDesc: '她照护时，外伤好得快 40%', skills: { care: 3, explore: 1 }, look: { skin: '#e6b48c', hair: '#5a3524', top: '#6fae9a', bottom: '#38474a', style: 'tails', h: 0.96, f: true }, voice: { good: '尾巴摇起来了——开玩笑的。', bad: '按住，别动。' }, end: '唐糖的诊所门口挂着一块木牌，写着：野猪也看。' },
  { id: 'lei', name: '雷子', role: '快递员', age: 22, bio: '全岛的近路，他比猴子还熟。', trait: '腿快', traitDesc: '走路快 20%', skills: { explore: 2, wood: 2 }, look: { skin: '#c48b5e', hair: '#241c18', top: '#f2c230', bottom: '#2d3440', style: 'short', h: 1.01 }, voice: { good: '件件必达！', bad: '鞋底磨穿了。' }, end: '雷子送的第一单，是从码头到每个人家里的那份合影。' },
]
export const COVE_IDS = COVE.map(p => p.id)
for (const p of COVE) PEOPLE[p.id] = p

/** 无尽模式里后来的人：名字、长相、手艺随机拼出来，档案跟着存档走 */
const SUR = '赵钱孙李吴郑王冯陈蒋沈韩杨朱许何吕张孔曹严金魏陶姜谢邹苏潘葛范彭鲁马方任袁柳史唐薛雷贺汤罗安于傅康余元顾孟黄穆萧尹姚邵汪毛米成戴宋庞熊纪舒屈项祝董梁杜阮蓝季贾江童颜郭梅盛林钟徐邱骆高夏蔡田胡凌霍万'
const GIV = ['小北', '念安', '长风', '一帆', '晓月', '阿木', '子青', '海生', '明远', '秋实', '石头', '阿宽', '望舒', '小舟', '知夏', '大勇', '未名', '春来', '向晚', '平生', '南星', '观澜', '小河', '若谷', '东篱', '阿满', '云开', '行之', '听雨', '十七']
const JOBS: [string, Partial<Record<SkillId, number>>, string, string][] = [
  ['货轮水手', { fish: 2, wood: 2 }, '手稳', '捕鱼不怕浪'], ['泥瓦匠', { craft: 3 }, '砌得直', '盖房子的一把好手'], ['农技员', { gather: 3, cook: 1 }, '懂土', '看叶子就知道缺什么'], ['厨师学徒', { cook: 3 }, '舌头灵', '尝一口就知道少了什么'],
  ['药剂师', { care: 3 }, '心细', '药柜从来不会乱'], ['测绘员', { explore: 3, craft: 1 }, '方向感', '闭着眼也知道北在哪'], ['矿工', { wood: 3 }, '不怕黑', '下井比回家还熟'], ['修表匠', { craft: 3 }, '眼尖', '再小的齿轮也认得'],
  ['大学生', { gather: 1, explore: 1, care: 1 }, '学得快', '什么都不会，什么都肯学'], ['码头工人', { wood: 3, fish: 1 }, '力气大', '扛着东西也能唱歌'],
]
const STY = ['short', 'long', 'bun', 'cap', 'bob', 'tails'] as const
const SKIN = ['#f0c7a0', '#e2ab84', '#d9a273', '#c48b5e', '#a8734b', '#f3cda8'], HAIR = ['#1c1c22', '#2b2320', '#4a2f20', '#33241e', '#5a3524', '#6b6b6b'], TOP = ['#5d8fb8', '#e07a5f', '#81b29a', '#f2cc8f', '#8a6a9a', '#c25b56', '#4f7f6f', '#e0a030', '#6a7fc0'], BOT = ['#33363c', '#4a4038', '#27405c', '#5b4a3a', '#4b5548']
export function makeDrifter(r: () => number, taken: (name: string) => boolean): PersonDef {
  const p = <X,>(a: readonly X[]): X => a[Math.floor(r() * a.length)]
  let name = ''
  for (let i = 0; i < 30; i++) { name = SUR[Math.floor(r() * SUR.length)] + p(GIV); if (!taken(name)) break }
  const j = p(JOBS), style = p(STY), f = style === 'long' || style === 'bun' || style === 'bob' || style === 'tails'
  return {
    id: 'd' + Math.floor(r() * 1e9).toString(36), name, role: j[0], age: 19 + Math.floor(r() * 38), bio: `被海送来的${j[0]}。${j[3]}。`, trait: j[2], traitDesc: j[3], skills: { ...j[1] },
    look: { skin: p(SKIN), hair: p(HAIR), top: p(TOP), bottom: p(BOT), style, h: 0.93 + r() * 0.13, f }, voice: { good: '这里挺好的。', bad: '得再撑一撑。' }, end: `${name}把岛上学会的手艺带了回去，又教给了别人。`,
  }
}
export const DEFAULT_TEAM = ['lin', 'su', 'zhou', 'ya', 'chen']
