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
export const DEFAULT_TEAM = ['lin', 'su', 'zhou', 'ya', 'chen']
