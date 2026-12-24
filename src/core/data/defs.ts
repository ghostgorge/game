import type { AilmentId, BuildingId, Cost, JobId, NodeType, PhaseId, ResId, SkillId, TechId, WeatherId } from '../types.ts'
export { TECHS, TECH_IDS } from './techs.ts'
export type { TechDef } from './techs.ts'

export const RES: Record<ResId, { name: string; food?: boolean }> = {
  water: { name: '淡水' }, fruit: { name: '野果', food: true }, fish: { name: '鲜鱼', food: true }, meat: { name: '兽肉', food: true },
  veg: { name: '芋头', food: true }, meal: { name: '熟食', food: true }, ration: { name: '干粮', food: true },
  wood: { name: '木材' }, fiber: { name: '纤维' }, stone: { name: '石料' }, scrap: { name: '废铁' }, herb: { name: '草药' },
  ore: { name: '矿石' }, ingot: { name: '铁锭' }, parts: { name: '机件' },
}
export const RES_IDS = Object.keys(RES) as ResId[]
export const FOODS: ResId[] = ['fruit', 'fish', 'meat', 'veg', 'meal', 'ration']

export const SKILLS: Record<SkillId, string> = { gather: '采集', wood: '劳力', fish: '渔猎', craft: '工匠', cook: '炊事', care: '照护', explore: '探索' }
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[]

export interface JobDef { id: JobId; name: string; skill: SkillId | null; desc: string; heavy: number; injury: number; camp?: boolean }
/** heavy = 体力消耗倍率；injury = 每工时受伤概率 */
export const JOBS: Record<JobId, JobDef> = {
  gather: { id: 'gather', name: '采集', skill: 'gather', desc: '野果、纤维、草药，自动挑眼下最缺的', heavy: 0.85, injury: 0.0008 },
  water: { id: 'water', name: '打水', skill: 'wood', desc: '从渗水坑、泉眼或水井背水回来', heavy: 0.95, injury: 0.0005 },
  wood: { id: 'wood', name: '伐木', skill: 'wood', desc: '先捡漂流木，再砍树', heavy: 1.2, injury: 0.0035 },
  stone: { id: 'stone', name: '采掘', skill: 'wood', desc: '敲石料；学会采矿以后也挖矿石，自动挑眼下最缺的', heavy: 1.25, injury: 0.004 },
  salvage: { id: 'salvage', name: '打捞', skill: 'craft', desc: '拆沉船和灯塔上的废铁，拆完就没了', heavy: 1.05, injury: 0.005 },
  fish: { id: 'fish', name: '捕鱼', skill: 'fish', desc: '鱼群会被捕少，给它们留点种', heavy: 0.8, injury: 0.0012 },
  hunt: { id: 'hunt', name: '狩猎', skill: 'fish', desc: '一次一大块肉，也可能一身伤', heavy: 1.2, injury: 0.017 },
  craft: { id: 'craft', name: '工匠', skill: 'craft', desc: '施工、修理；修路；没活时在工作台琢磨手艺', heavy: 0.95, injury: 0.0012, camp: true },
  make: { id: 'make', name: '工人', skill: 'craft', desc: '在高炉炼铁、在工厂造机件；没料的时候去帮工匠', heavy: 1.1, injury: 0.003, camp: true },
  cook: { id: 'cook', name: '炊事', skill: 'cook', desc: '做饭、熏制干粮，闲时照料芋田', heavy: 0.65, injury: 0.0006, camp: true },
  care: { id: 'care', name: '照护', skill: 'care', desc: '治疗伤病；没有病人时陪大家说说话', heavy: 0.6, injury: 0, camp: true },
  rest: { id: 'rest', name: '休息', skill: null, desc: '在火堆边恢复体力、健康和心情', heavy: 0, injury: 0, camp: true },
}
export const JOB_IDS = Object.keys(JOBS) as JobId[]

export const NODES: Record<NodeType, { name: string; res: ResId | null; job: JobId; max: number; regen: number; rate: number; respawn: number }> = {
  // max 单点储量；regen 每日自然恢复；rate 每工时基础采集量；respawn 采空后几天再生（0=靠 regen）
  palm: { name: '椰子树', res: 'fruit', job: 'gather', max: 4, regen: 0.4, rate: 2.0, respawn: 0 },
  bush: { name: '野果丛', res: 'fruit', job: 'gather', max: 5, regen: 0.55, rate: 1.9, respawn: 0 },
  reed: { name: '蕉麻', res: 'fiber', job: 'gather', max: 6, regen: 0.7, rate: 2.6, respawn: 0 },
  herb: { name: '草药', res: 'herb', job: 'gather', max: 3, regen: 0.28, rate: 1.1, respawn: 0 },
  tree: { name: '树', res: 'wood', job: 'wood', max: 9, regen: 0, rate: 2.0, respawn: 18 },
  drift: { name: '漂流木', res: 'wood', job: 'wood', max: 5, regen: 0, rate: 5, respawn: 4 },
  rock: { name: '石堆', res: 'stone', job: 'stone', max: 26, regen: 0.15, rate: 1.7, respawn: 0 },
  scrap: { name: '残骸', res: 'scrap', job: 'salvage', max: 14, regen: 0, rate: 1.2, respawn: 0 },
  fish: { name: '鱼群', res: 'fish', job: 'fish', max: 22, regen: 0, rate: 1.15, respawn: 0 },
  spring: { name: '泉眼', res: 'water', job: 'water', max: 40, regen: 40, rate: 14, respawn: 0 },
  boar: { name: '野猪', res: 'meat', job: 'hunt', max: 34, regen: 0, rate: 1.7, respawn: 0 },
  vein: { name: '矿脉', res: 'ore', job: 'stone', max: 30, regen: 0.5, rate: 1.5, respawn: 0 },
}

export type BuildCat = '居住' | '吃喝' | '工业' | '交通' | '防护' | '公共'
export const CATS: BuildCat[] = ['居住', '吃喝', '工业', '交通', '防护', '公共']
export interface BuildingDef {
  id: BuildingId; cat: BuildCat; name: string; desc: string; cost: Cost; hours: number; size: number
  tech?: TechId; max?: number; beds?: number; era?: number // beds 只表示「能住人」，铺位数看 LEVELS
  storm: number // 0 = 不受风暴影响；具体数值看 LEVELS
  site: 'any' | 'shore' | 'soil' | 'fire' | 'rock'
  siteHint: string
}
export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  fire: { id: 'fire', cat: '居住', name: '篝火', desc: '取暖、做饭、驱赶野兽，也是大家收工后聚的地方', cost: { wood: 6, stone: 2 }, hours: 1, size: 3.6, max: 1, storm: 0, site: 'any', siteHint: '离住处近，夜里更暖' },
  leanto: { id: 'leanto', cat: '居住', name: '草棚', desc: '两个铺位，挡雨不挡大风', cost: { wood: 8, fiber: 7 }, hours: 5, size: 2.4, beds: 2, storm: 1.15, site: 'any', siteHint: '背风、靠近篝火更舒服' },
  collector: { id: 'collector', cat: '吃喝', name: '集雨器', desc: '下雨就有水，晴天只剩一点露水；水也存得更多', cost: { wood: 5, fiber: 6 }, hours: 3, size: 1.8, storm: 0.9, site: 'any', siteHint: '哪里都行，旱季几乎没用' },
  bench: { id: 'bench', cat: '公共', name: '工作台', desc: '工匠在这里琢磨手艺，灵感来得更快', cost: { wood: 10, stone: 4 }, hours: 4, size: 2, max: 1, storm: 0.5, site: 'any', siteHint: '离篝火近，工匠少走路' },
  depot: { id: 'depot', cat: '工业', name: '储物棚', desc: '新的卸货点；所有东西都能存更多，食物坏得慢', cost: { wood: 14, fiber: 6 }, hours: 6, size: 2.6, max: 4, storm: 0.7, site: 'any', siteHint: '放在资源旁边，搬运路程会短很多' },
  trap: { id: 'trap', cat: '吃喝', name: '鱼笼', desc: '不用人守，每天自己进鱼，鱼多少看水域', cost: { wood: 6, fiber: 9 }, hours: 3, size: 1.6, max: 4, tech: 'traps', storm: 1.0, site: 'shore', siteHint: '只能放在水边，红树林最好' },
  rack: { id: 'rack', cat: '吃喝', name: '熏架', desc: '把鲜鱼和肉做成不会坏的干粮', cost: { wood: 8, stone: 4 }, hours: 4, size: 2, max: 2, tech: 'smoking', storm: 0.8, site: 'any', siteHint: '离卸货点近一些' },
  garden: { id: 'garden', cat: '吃喝', name: '芋田', desc: '5 天一熟，要有人照料，土越肥收得越多', cost: { wood: 6, fiber: 8 }, hours: 6, size: 3.2, max: 5, tech: 'farming', storm: 0.7, site: 'soil', siteHint: '沙地贫瘠，泉水边的黑土最肥' },
  infirmary: { id: 'infirmary', cat: '公共', name: '医疗棚', desc: '病人住进来好得更快。一路能升成医院', cost: { wood: 12, fiber: 10, herb: 3 }, hours: 6, size: 2.6, max: 1, tech: 'herbal', beds: 2, storm: 0.9, site: 'any', siteHint: '背风处更利于养病' },
  hut: { id: 'hut', cat: '居住', name: '木屋', desc: '四个铺位，真正能扛风暴的房子', cost: { wood: 30, fiber: 10, stone: 10 }, hours: 14, size: 3.4, tech: 'carpentry', beds: 4, storm: 0.38, site: 'any', siteHint: '地势高、背风，浪打不到' },
  hall: { id: 'hall', cat: '公共', name: '长桌', desc: '一起吃饭的地方，心情更好，可以办聚餐', cost: { wood: 18, fiber: 6 }, hours: 6, size: 3, max: 1, tech: 'community', storm: 0.6, site: 'any', siteHint: '离篝火近才热闹' },
  fence: { id: 'fence', cat: '防护', name: '鹿砦', desc: '削尖的木桩围住营地，野兽和外人都不好进来', cost: { wood: 20 }, hours: 8, size: 2.6, max: 1, tech: 'spear', storm: 0.5, site: 'fire', siteHint: '绕着篝火围一圈' },
  well: { id: 'well', cat: '吃喝', name: '水井', desc: '每天稳稳出水，旱季也不会干', cost: { stone: 24, wood: 10, scrap: 2 }, hours: 14, size: 2, max: 2, tech: 'wells', storm: 0.1, site: 'any', siteHint: '就近打水，省下来回的路' },
  watch: { id: 'watch', cat: '防护', name: '瞭望台', desc: '天气预报看得更远，兽潮早一天发现，探索风险 −35%', cost: { wood: 22, fiber: 8, scrap: 3 }, hours: 10, size: 2.2, max: 1, tech: 'weatherlore', storm: 0.7, site: 'any', siteHint: '地势越高看得越远' },
  beacon: { id: 'beacon', cat: '防护', name: '求救信标', desc: '分三阶建造。每亮一阶，所有人都更相信船会来', cost: { stone: 24, wood: 16 }, hours: 14, size: 3, max: 1, tech: 'beaconry', storm: 0.35, site: 'any', siteHint: '建在高处，海上更容易看见' },
  mine: { id: 'mine', cat: '工业', name: '矿场', desc: '每天都有新矿石可挖，派「采掘」的人去', cost: { wood: 18, stone: 14 }, hours: 10, size: 3.4, max: 3, tech: 'mining', storm: 0.3, site: 'rock', siteHint: '要建在黑石山、回声洞或石像台地的山脚' },
  smelter: { id: 'smelter', cat: '工业', name: '高炉', desc: '「工人」用矿石和木材炼铁锭。楼房、机器都要用', cost: { stone: 28, wood: 12 }, hours: 11, size: 2.8, max: 2, tech: 'smelting', storm: 0.35, site: 'any', siteHint: '离卸货点近，工人少走路' },
  factory: { id: 'factory', cat: '工业', name: '工厂', desc: '「工人」把铁锭做成机件。医院、汽船、货车都靠它', cost: { stone: 24, wood: 24, ingot: 8 }, hours: 15, size: 3.6, max: 2, tech: 'industry', era: 1, storm: 0.4, site: 'any', siteHint: '挨着高炉最省事' },
  garage: { id: 'garage', cat: '交通', name: '车棚', desc: '木头、石头和矿改用车运：一趟多装，路上更快', cost: { wood: 18, fiber: 6, scrap: 2 }, hours: 8, size: 3, max: 1, tech: 'cart', storm: 0.7, site: 'any', siteHint: '靠近篝火；配上修好的路才跑得开' },
  dock: { id: 'dock', cat: '交通', name: '码头', desc: '派人划船出海，去岛外的地方带东西回来', cost: { wood: 26, fiber: 12 }, hours: 11, size: 3.2, max: 1, tech: 'raft', storm: 0.6, site: 'shore', siteHint: '要伸进海里，选离营地近的浅滩' },
  seawall: { id: 'seawall', cat: '防护', name: '海堤', desc: '把海啸和台风浪挡在外面。两段叠着用', cost: { stone: 24, wood: 14 }, hours: 10, size: 5, max: 2, tech: 'levee', storm: 0.3, site: 'shore', siteHint: '横在营地和海之间' },
  market: { id: 'market', cat: '公共', name: '集市', desc: '跟邻居、跟过路的船交换，都划算一些', cost: { wood: 16, fiber: 10 }, hours: 6, size: 2.8, max: 1, tech: 'community', era: 1, storm: 0.8, site: 'any', siteHint: '热闹的地方，离篝火近' },
}
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[]


export const PHASES: Record<PhaseId, { name: string; sub: string; desc: string; effects: string[]; w: Partial<Record<WeatherId, number>> }> = {
  landing: {
    name: '登岸', sub: '风平浪静的十五天', desc: '岛暂时对你们很客气。趁现在找到水、搭起棚子，天边的云已经在攒了。',
    effects: ['天气温和，野果够吃一阵', '第 13 天前后会有第一场风暴'],
    w: { sunny: 6, cloudy: 4, rain: 1.6, fog: 0.8 },
  },
  rain: {
    name: '雨季', sub: '什么都是湿的', desc: '集雨器会满到溢出来，衣服却再也干不透。着凉、发热、发霉，会一件件找上门。',
    effects: ['淡水充足，野果长得快 30%', '食物腐坏 +35%，淋雨容易着凉', '柴火消耗增加'],
    w: { sunny: 1.6, cloudy: 3, rain: 5, heavy: 2.6, fog: 1, storm: 0.5 },
  },
  dry: {
    name: '旱季', sub: '泉眼一天比一天浅', desc: '太阳像是贴着头皮烤。泉水只剩细细一线，集雨器底下结了盐霜，林子里一点火星都要紧张半天。',
    effects: ['泉眼出水 −60%，集雨器近乎无用', '野果生长 −45%，喝水更多', '可能发生山火'],
    w: { sunny: 5, heat: 5, cloudy: 1.6, fog: 0.4, rain: 0.35 },
  },
  mild: {
    name: '平和季', sub: '难得的好日子', desc: '风从陆地那边来，带着晒干的草味。海面上偶尔能看见别的船的影子。',
    effects: ['天气温和，走路干活都顺', '适合出海和盖大房子', '坏消息通常在这种时候攒着'],
    w: { sunny: 5, cloudy: 4, rain: 2.2, fog: 0.8, heat: 0.5, storm: 0.25 },
  },
  typhoon: {
    name: '台风季', sub: '最后的十五天', desc: '海的颜色变了。沈渡的日记里写过这一段：把门捆紧，把灯点着，它总会来的。',
    effects: ['风暴频繁，出海打鱼常常落空', '季末有一场真正的台风', '第 60 天清晨，船会到'],
    w: { sunny: 2.6, cloudy: 3.4, rain: 3, heavy: 1.6, storm: 1.5, fog: 0.6 },
  },
}

export const WEATHER: Record<WeatherId, { name: string; rain: number; work: number; wind: number; dark: number; thirst: number; hint: string }> = {
  sunny: { name: '晴', rain: 0, work: 1, wind: 0.25, dark: 0, thirst: 1, hint: '干活的好日子' },
  cloudy: { name: '多云', rain: 0, work: 1, wind: 0.4, dark: 0.25, thirst: 0.95, hint: '不晒，适合远足' },
  rain: { name: '小雨', rain: 0.5, work: 0.85, wind: 0.5, dark: 0.45, thirst: 0.85, hint: '集雨器进水，户外干活慢一些' },
  heavy: { name: '大雨', rain: 1, work: 0.65, wind: 0.75, dark: 0.65, thirst: 0.8, hint: '户外很慢，容易着凉' },
  heat: { name: '酷热', rain: 0, work: 0.88, wind: 0.15, dark: 0, thirst: 1.45, hint: '喝水多，硬撑会中暑' },
  fog: { name: '大雾', rain: 0, work: 0.92, wind: 0.1, dark: 0.35, thirst: 0.9, hint: '探索更容易迷路' },
  storm: { name: '风暴', rain: 1.2, work: 0.3, wind: 1.3, dark: 0.8, thirst: 0.8, hint: '不能出海，建筑会受损，最好待在屋里' },
  typhoon: { name: '台风', rain: 1.5, work: 0.12, wind: 2, dark: 0.92, thirst: 0.8, hint: '所有人都该在屋里或山洞里' },
}

export const AILMENTS: Record<AilmentId, { name: string; hp: number; work: number; self: number; treat: number }> = {
  // hp 满严重度时每小时掉血；work 满严重度时效率损失；self 每小时自然变化（正=恶化）；treat 治疗难度
  injury: { name: '外伤', hp: 1.5, work: 0.6, self: -0.24, treat: 1 },
  fever: { name: '发热', hp: 1.9, work: 0.7, self: 0.16, treat: 1.1 },
  poison: { name: '食物中毒', hp: 1.7, work: 0.6, self: -0.7, treat: 0.8 },
  cold: { name: '着凉', hp: 0.7, work: 0.4, self: -0.1, treat: 0.7 },
  heatstroke: { name: '中暑', hp: 1.2, work: 0.55, self: -0.8, treat: 0.6 },
}

export const RATIONS = [
  { name: '减半', mult: 0.62, mood: -14, desc: '省下近四成食物，心情 −14，久了会饿出病' },
  { name: '照常', mult: 1, mood: 0, desc: '按需吃饭' },
  { name: '加餐', mult: 1.35, mood: 9, desc: '多吃三成多，心情 +9，体力恢复更快' },
]
export const HOURS = [
  { name: '轻松', end: 15, mood: 7, strain: -2, desc: '15 点收工，心情 +7，很快把攒下的劳累还掉' },
  { name: '标准', end: 17.5, mood: 0, strain: -0.7, desc: '17 点半收工，劳累慢慢消退' },
  { name: '赶工', end: 20.5, mood: -5, strain: 1, desc: '20 点半收工，每天攒 1 点劳累。冲两三天很划算，连着赶会掉心情、睡不好、常受伤' },
]
export const FIRES = [
  { name: '小火', burn: 0.17, desc: '每天约 4 份柴' },
  { name: '旺火', burn: 0.42, desc: '每天约 10 份柴；更暖、心情 +5，守备 +5' },
]
export const DIFFS = {
  easy: { name: '悠闲', desc: '资源多、伤病轻，适合看风景和故事', need: 0.85, yield: 1.2, harm: 0.6, start: 1.5 },
  normal: { name: '标准', desc: '会饿、会吵、会受伤，但总有办法', need: 1.07, yield: 0.95, harm: 1.15, start: 1 },
  hard: { name: '硬核', desc: '岛不会对你客气', need: 1.13, yield: 0.885, harm: 1.5, start: 0.8 },
} as const

/** phase 0–3 对应第一轮的四章；phase 4 是无尽模式以后每一章都能追的长线念想 */
export interface GoalDef { id: string; phase: number; text: string; reward: string; insight: number; res?: Cost; mood?: number }
/** 每章几个中期目标：给长周期的「活到 60 天」配上看得见的短周期 */
export const GOALS: GoalDef[] = [
  { id: 'g_spring', phase: 0, text: '探明清泉谷', reward: '灵感 +4', insight: 4 },
  { id: 'g_beds', phase: 0, text: '给所有人搭好铺位', reward: '全员心情 +8', insight: 2, mood: 8 },
  { id: 'g_food3', phase: 0, text: '存够 3 天的口粮', reward: '灵感 +5', insight: 5 },
  { id: 'g_tech4', phase: 1, text: '掌握 5 门手艺', reward: '灵感 +8', insight: 8 },
  { id: 'g_regions', phase: 1, text: '探明 5 处地方', reward: '草药 +5，灵感 +4', insight: 4, res: { herb: 5 } },
  { id: 'g_slow', phase: 1, text: '拥有一种不用人守的食物来源（芋田或鱼笼）', reward: '全员心情 +8', insight: 3, mood: 8 },
  { id: 'g_hut', phase: 2, text: '所有人都睡进结实的屋子', reward: '全员心情 +10', insight: 4, mood: 10 },
  { id: 'g_ration', phase: 2, text: '储备 20 份干粮', reward: '灵感 +8', insight: 8 },
  { id: 'g_beacon1', phase: 2, text: '立起求救信标', reward: '废铁 +6，灵感 +5', insight: 5, res: { scrap: 6 } },
  { id: 'g_store5', phase: 3, text: '水和食物都够撑 5 天', reward: '全员心情 +8', insight: 4, mood: 8 },
  { id: 'g_repair', phase: 3, text: '挺过台风，一个都不能少', reward: '全员心情 +15', insight: 0, mood: 15 },
  { id: 'g_era1', phase: 1, text: '把营地升成村落', reward: '全员心情 +8，灵感 +6', insight: 6, mood: 8 },
  { id: 'g_shield', phase: 2, text: '熬过一场灾害，建筑损失不超过两座', reward: '灵感 +8', insight: 8 },
  { id: 'g_era2', phase: 4, text: '把村落升成城镇', reward: '全员心情 +10，灵感 +12', insight: 12, mood: 10 },
  { id: 'g_era3', phase: 4, text: '把城镇升成工业镇', reward: '全员心情 +15', insight: 0, mood: 15 },
  { id: 'g_pop12', phase: 4, text: '镇上住满 12 个人', reward: '灵感 +12', insight: 12 },
  { id: 'g_tech30', phase: 4, text: '掌握 30 门手艺', reward: '机件 +8', insight: 0, res: { parts: 8 } },
  { id: 'g_beacon3', phase: 3, text: '点亮灯塔级的信标', reward: '全员心情 +15', insight: 0, mood: 15 },
]
