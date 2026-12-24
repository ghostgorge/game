import type { Cost, TechId } from '../types.ts'

export type Branch = '矿冶' | '交通' | '生计' | '营造' | '守望'
export interface TechDef {
  id: TechId; name: string; branch: Branch
  col: number; row: number // 技能树上的位置：列 = 由浅到深，行 = 一条链
  need: TechId[]
  desc: string; insight: number; cost: Cost
  eureka: string; ek: [counter: string, n: number]
}
export const BRANCHES: Record<Branch, { rows: [number, number]; icon: string; line: string }> = {
  矿冶: { rows: [0, 2], icon: 'tech_axe', line: '石斧 → 采矿 → 冶炼 → 工厂 → 蒸汽' },
  交通: { rows: [3, 4], icon: 'tech_cart', line: '背篓 → 手推车 → 修路 → 四轮车；独木舟 → 帆船 → 汽船' },
  生计: { rows: [5, 8], icon: 'tech_pots', line: '捕鱼、种田、储藏、医药' },
  营造: { rows: [9, 9], icon: 'tech_carpentry', line: '榫卯 → 加固 → 砖石 → 抗震 → 楼房' },
  守望: { rows: [10, 11], icon: 'tech_weatherlore', line: '观天 → 地听 → 海堤 → 导流渠；议事 → 学堂' },
}
export const COLS = ['上岸', '安营', '成村', '建镇', '兴业', '远望']

const T = (id: TechId, name: string, branch: Branch, row: number, col: number, need: TechId[], insight: number, cost: Cost, desc: string, eureka: string, ek: [string, number]): TechDef => ({ id, name, branch, row, col, need, insight, cost, desc, eureka, ek })
/** ek：完成某个具体行为就顿悟，所需灵感减半。很多顿悟来自吃过的亏。 */
const LIST: TechDef[] = [
  T('axe', '石斧', '矿冶', 0, 0, [], 8, { stone: 4, fiber: 3 }, '伐木产量 +45%', '累计砍下 25 份木材', ['got_wood', 25]),
  T('iron', '铁器', '矿冶', 0, 2, ['axe'], 26, { scrap: 10, wood: 8 }, '所有野外产量 +20%', '累计打捞 15 份废铁', ['got_scrap', 15]),
  T('steel', '精钢工具', '矿冶', 0, 4, ['iron', 'smelting'], 44, { ingot: 10, wood: 10 }, '野外产量再 +25%，施工 +25%', '累计炼出 30 份铁锭', ['got_ingot', 30]),
  T('mining', '石镐与采矿', '矿冶', 1, 1, ['axe'], 14, { wood: 6, stone: 8 }, '采石 +30%；能挖矿脉，解锁矿场', '探明黑石山', ['reg_mountain', 1]),
  T('smelting', '冶炼', '矿冶', 1, 2, ['mining'], 24, { stone: 14, ore: 4 }, '解锁高炉：矿石加木材炼成铁锭', '累计挖到 12 份矿石', ['got_ore', 12]),
  T('industry', '机械', '矿冶', 1, 3, ['smelting'], 36, { ingot: 8, scrap: 6 }, '解锁工厂：铁锭加工成机件', '累计炼出 12 份铁锭', ['got_ingot', 12]),
  T('steam', '蒸汽机', '矿冶', 1, 4, ['industry'], 50, { ingot: 12, parts: 4 }, '矿场、工厂能升到蒸汽级；高炉与工厂产量 +25%', '累计造出 10 份机件', ['got_parts', 10]),
  T('electric', '发电', '矿冶', 1, 5, ['steam'], 64, { parts: 12, ingot: 12 }, '点亮路灯：入夜干活不再打折，心情 +5', '累计造出 30 份机件', ['got_parts', 30]),
  T('spear', '长矛', '矿冶', 2, 1, ['axe'], 12, { wood: 6, stone: 4, fiber: 3 }, '解锁狩猎与鹿砦；守备 +8', '在密林见过野猪，或遭遇一次夜袭', ['boar_seen', 1]),
  T('walls', '城防', '矿冶', 2, 3, ['spear', 'masonry'], 30, { stone: 16, ingot: 2 }, '鹿砦能升成石墙箭塔；守备 +8', '挡下或挨过 3 次夜袭', ['raids', 3]),

  T('baskets', '背篓', '交通', 3, 0, [], 10, { fiber: 10 }, '一次能多背 50% 的东西', '全队累计走完 1500 米', ['walked', 1500]),
  T('cart', '手推车', '交通', 3, 1, ['baskets'], 14, { wood: 10, fiber: 4 }, '解锁车棚：木料、石头、矿石改用车推', '营地里有 5 座建筑', ['built', 5]),
  T('roads', '铺路', '交通', 3, 2, ['cart'], 20, { stone: 12 }, '能修路：路上走得快，车只在路上跑得起来', '全队累计走完 9000 米', ['walked', 9000]),
  T('wagon', '四轮车', '交通', 3, 3, ['roads', 'smelting'], 32, { wood: 16, ingot: 4 }, '车棚能升成四轮车行，运得更多、跑得更快', '修通第一条路', ['roads', 1]),
  T('truck', '蒸汽货车', '交通', 3, 5, ['wagon', 'steam'], 58, { parts: 10, ingot: 10 }, '车棚能升成货运站，跑一趟只要从前的零头', '修通三条路', ['roads', 3]),
  T('raft', '独木舟', '交通', 4, 1, ['baskets'], 16, { wood: 14, fiber: 6 }, '解锁码头：划船去外海的小岛', '探明沉船礁', ['reg_wreck', 1]),
  T('sail', '帆船', '交通', 4, 3, ['raft', 'roads'], 34, { wood: 16, fiber: 16 }, '码头能造帆船：更远的航线，路上时间减半', '出海归来 2 次', ['voyages', 2]),
  T('steamer', '汽船', '交通', 4, 5, ['sail', 'steam'], 62, { parts: 12, ingot: 12 }, '码头能造汽船：抵达远洋航线', '出海归来 5 次', ['voyages', 5]),

  T('net', '抛网', '生计', 5, 0, [], 11, { fiber: 12 }, '捕鱼产量 +45%', '累计捕到 25 份鱼', ['got_fish', 25]),
  T('traps', '编笼', '生计', 5, 1, ['net'], 14, { fiber: 8 }, '解锁鱼笼：不用人守的渔获', '有一处鱼群被捕到不足四成', ['fish_low', 1]),
  T('aqua', '围海养殖', '生计', 5, 3, ['traps'], 30, { fiber: 14, wood: 10 }, '鱼笼能升成网箱；鱼群恢复 +40%', '累计捕到 120 份鱼', ['got_fish', 120]),
  T('pots', '陶罐', '生计', 6, 0, [], 9, { stone: 6, wood: 4 }, '打水一次多背 75%，水存量上限 +25', '累计打回 30 份水', ['got_water', 30]),
  T('wells', '掘井', '生计', 6, 1, ['pots'], 20, { stone: 8 }, '解锁水井：旱季也有水', '淡水曾经见底，或经历过旱季', ['dry_seen', 1]),
  T('irrigation', '引水灌溉', '生计', 6, 2, ['wells', 'farming'], 24, { stone: 10, wood: 8 }, '芋田能开水渠，水井能架风车；旱季不减产', '收过 3 茬芋头', ['harvests', 3]),
  T('greenhouse', '温室', '生计', 6, 4, ['irrigation', 'industry'], 42, { ingot: 8, stone: 10 }, '芋田能盖成玻璃温室：风暴和火山灰都不怕', '收过 10 茬芋头', ['harvests', 10]),
  T('smoking', '熏制', '生计', 7, 0, [], 11, { wood: 4 }, '解锁熏架：鲜货变成不会坏的干粮', '眼看着 8 份食物烂掉', ['spoiled', 8]),
  T('farming', '垦殖', '生计', 7, 1, ['pots'], 15, { fiber: 4, wood: 4 }, '解锁芋田：慢，但稳', '找到清泉谷的黑土', ['reg_spring', 1]),
  T('herbal', '草药学', '生计', 8, 0, [], 12, { herb: 3 }, '治疗效率 +50%，解锁医疗棚', '治好第一位病人', ['healed', 1]),
  T('raincoat', '蓑衣', '生计', 8, 1, ['herbal'], 12, { fiber: 12 }, '雨天干活不减速，着凉 −65%', '有人淋雨着了凉', ['ail_cold', 1]),
  T('medicine', '医术', '生计', 8, 2, ['raincoat'], 24, { herb: 8 }, '医疗棚能升成诊所；得病的机会 −35%', '治好 6 次伤病', ['healed', 6]),
  T('surgery', '外科', '生计', 8, 4, ['medicine', 'industry'], 44, { herb: 10, ingot: 6 }, '诊所能升成医院；昏迷的人能多撑一天', '治好 16 次伤病', ['healed', 16]),

  T('carpentry', '榫卯', '营造', 9, 0, [], 16, { wood: 8, stone: 2 }, '解锁木屋：真正扛得住风暴', '营地里有 4 座建筑', ['built', 4]),
  T('reinforce', '捆扎加固', '营造', 9, 1, ['carpentry'], 18, { fiber: 14, wood: 6 }, '所有建筑的风暴损伤 −45%', '有建筑被吹垮、震垮或冲垮', ['ruined', 1]),
  T('masonry', '砖石', '营造', 9, 2, ['carpentry'], 24, { stone: 18, wood: 8 }, '多数建筑能升到第二级，木屋能翻盖成砖瓦房', '累计采下 60 份石料', ['got_stone', 60]),
  T('quakeproof', '抗震地基', '营造', 9, 3, ['masonry', 'reinforce'], 30, { stone: 20, ingot: 2 }, '地震对建筑的损伤 −55%', '经历过一次地震', ['hit_quake', 1]),
  T('highrise', '楼房', '营造', 9, 4, ['quakeproof', 'smelting'], 46, { stone: 24, ingot: 10 }, '砖瓦房能加盖成楼，议事厅能升成钟楼广场', '营地里有 16 座建筑', ['built', 16]),

  T('weatherlore', '观天', '守望', 10, 0, [], 13, { wood: 4, fiber: 2 }, '解锁瞭望台，天气预报多看 1 天', '挺过第一场风暴', ['storms', 1]),
  T('beaconry', '灯塔原理', '守望', 10, 1, ['weatherlore'], 20, { scrap: 2 }, '解锁求救信标', '亲眼见到旧灯塔', ['reg_lighthouse', 1]),
  T('seismology', '地听', '守望', 10, 2, ['weatherlore'], 22, { scrap: 4, wood: 6 }, '提前 2 天测准地震、海啸和火山；瞭望台能升成观测站', '熬过第一场灾害', ['strikes', 1]),
  T('levee', '海堤', '守望', 10, 3, ['seismology', 'masonry'], 28, { stone: 20, wood: 10 }, '解锁海堤：把浪挡在营地外面', '被海啸淹过，或台风浪打上来过', ['flooded', 1]),
  T('drainage', '导流渠', '守望', 10, 4, ['levee'], 36, { stone: 26, ingot: 4 }, '火山熔岩与灰雨的损失 −60%，海啸 −15%', '亲眼见过火山冒烟', ['hit_eruption', 1]),
  T('community', '同桌吃饭', '守望', 11, 0, [], 11, { wood: 4 }, '解锁长桌，可以办聚餐', '有人的心情跌破 35', ['mor_low', 1]),
  T('council', '议事会', '守望', 11, 2, ['community'], 22, { wood: 12, fiber: 6 }, '多住得下 4 个人，争端 −40%', '营地里住过 8 个人', ['pop', 8]),
  T('school', '学堂', '守望', 11, 3, ['council'], 32, { wood: 14, stone: 14 }, '灵感 +35%，练手艺快 30%；工作台能升成研究所', '掌握 16 门手艺', ['techs', 16]),
]
export const TECHS = Object.fromEntries(LIST.map(t => [t.id, t])) as Record<TechId, TechDef>
export const TECH_IDS = LIST.map(t => t.id)
export const TREE_COLS = COLS.length, TREE_ROWS = Math.max(...LIST.map(t => t.row)) + 1
/** 学某门手艺还差的全部前置，由浅到深排好 */
export function chainTo(id: TechId, has: (t: TechId) => boolean): TechId[] {
  const out: TechId[] = []
  const walk = (t: TechId) => { for (const n of TECHS[t].need) if (!has(n)) walk(n); if (!has(t) && !out.includes(t)) out.push(t) }
  walk(id)
  return out
}
