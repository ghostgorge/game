import type { AilmentId, BuildingId, Cost, JobId, NodeType, PhaseId, ResId, SkillId, TechId, WeatherId } from '../types.ts'

export const RES: Record<ResId, { name: string; food?: boolean }> = {
  water: { name: '淡水' }, fruit: { name: '野果', food: true }, fish: { name: '鲜鱼', food: true }, meat: { name: '兽肉', food: true },
  veg: { name: '芋头', food: true }, meal: { name: '熟食', food: true }, ration: { name: '干粮', food: true },
  wood: { name: '木材' }, fiber: { name: '纤维' }, stone: { name: '石料' }, scrap: { name: '废铁' }, herb: { name: '草药' },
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
  stone: { id: 'stone', name: '采石', skill: 'wood', desc: '敲石料，盖耐久的东西要用', heavy: 1.25, injury: 0.004 },
  salvage: { id: 'salvage', name: '打捞', skill: 'craft', desc: '拆沉船和灯塔上的废铁，拆完就没了', heavy: 1.05, injury: 0.005 },
  fish: { id: 'fish', name: '捕鱼', skill: 'fish', desc: '鱼群会被捕少，给它们留点种', heavy: 0.8, injury: 0.0012 },
  hunt: { id: 'hunt', name: '狩猎', skill: 'fish', desc: '一次一大块肉，也可能一身伤', heavy: 1.2, injury: 0.017 },
  craft: { id: 'craft', name: '工匠', skill: 'craft', desc: '施工、修理；没活时在工作台琢磨手艺', heavy: 0.95, injury: 0.0012, camp: true },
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
}

export interface BuildingDef {
  id: BuildingId; name: string; desc: string; cost: Cost; hours: number; size: number
  tech?: TechId; max?: number; beds?: number; bedQ?: number
  storm: number // 风暴受损系数（越小越结实）
  site: 'any' | 'shore' | 'soil' | 'fire'
  siteHint: string
}
export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  fire: { id: 'fire', name: '篝火', desc: '取暖、做饭、驱赶野兽，也是大家收工后聚的地方', cost: { wood: 6, stone: 2 }, hours: 1, size: 2, max: 2, storm: 0, site: 'any', siteHint: '离住处近，夜里更暖' },
  leanto: { id: 'leanto', name: '草棚', desc: '2 个铺位，挡雨不挡大风', cost: { wood: 8, fiber: 7 }, hours: 5, size: 2.4, beds: 2, bedQ: 0.6, storm: 1.15, site: 'any', siteHint: '背风、靠近篝火更舒服' },
  collector: { id: 'collector', name: '集雨器', desc: '下雨就有水，晴天只剩一点露水；水存量上限 +18', cost: { wood: 5, fiber: 6 }, hours: 3, size: 1.8, storm: 0.9, site: 'any', siteHint: '哪里都行，旱季几乎没用' },
  bench: { id: 'bench', name: '工作台', desc: '工匠在这里琢磨手艺，灵感来得更快', cost: { wood: 10, stone: 4 }, hours: 4, size: 2, max: 1, storm: 0.5, site: 'any', siteHint: '离篝火近，工匠少走路' },
  depot: { id: 'depot', name: '储物棚', desc: '新的卸货点；存量上限 +45，食物腐坏减慢', cost: { wood: 14, fiber: 6 }, hours: 6, size: 2.6, max: 4, storm: 0.7, site: 'any', siteHint: '放在资源旁边，搬运路程会短很多' },
  trap: { id: 'trap', name: '鱼笼', desc: '不用人守，每天自己进鱼，鱼多少看水域', cost: { wood: 6, fiber: 9 }, hours: 3, size: 1.6, max: 4, tech: 'traps', storm: 1.0, site: 'shore', siteHint: '只能放在水边，红树林最好' },
  rack: { id: 'rack', name: '熏架', desc: '把鲜鱼和肉做成不会坏的干粮', cost: { wood: 8, stone: 4 }, hours: 4, size: 2, max: 2, tech: 'smoking', storm: 0.8, site: 'any', siteHint: '离卸货点近一些' },
  garden: { id: 'garden', name: '芋田', desc: '5 天一熟，要有人照料，土越肥收得越多', cost: { wood: 6, fiber: 8 }, hours: 6, size: 3.2, max: 5, tech: 'farming', storm: 0.7, site: 'soil', siteHint: '沙地贫瘠，泉水边的黑土最肥' },
  infirmary: { id: 'infirmary', name: '医疗棚', desc: '病人住进来好得更快，照护效率 +60%', cost: { wood: 12, fiber: 10, herb: 3 }, hours: 6, size: 2.6, max: 1, tech: 'herbal', beds: 2, bedQ: 0.72, storm: 0.9, site: 'any', siteHint: '背风处更利于养病' },
  hut: { id: 'hut', name: '木屋', desc: '4 个铺位，真正能扛风暴的房子', cost: { wood: 30, fiber: 10, stone: 10 }, hours: 14, size: 3.4, tech: 'carpentry', beds: 4, bedQ: 0.9, storm: 0.38, site: 'any', siteHint: '地势高、背风，浪打不到' },
  hall: { id: 'hall', name: '长桌', desc: '一起吃饭的地方：心情基准 +7，可以办聚餐', cost: { wood: 18, fiber: 6 }, hours: 6, size: 3, max: 1, tech: 'community', storm: 0.6, site: 'any', siteHint: '离篝火近才热闹' },
  fence: { id: 'fence', name: '鹿砦', desc: '削尖的木桩围住营地，野兽夜袭 −70%', cost: { wood: 20 }, hours: 8, size: 2.6, max: 1, tech: 'spear', storm: 0.5, site: 'fire', siteHint: '绕着篝火围一圈' },
  well: { id: 'well', name: '水井', desc: '每天 16 份水，旱季也不会干', cost: { stone: 24, wood: 10, scrap: 2 }, hours: 14, size: 2, max: 2, tech: 'wells', storm: 0.1, site: 'any', siteHint: '就近打水，省下来回的路' },
  watch: { id: 'watch', name: '瞭望台', desc: '天气预报多看 2 天，探索风险 −35%', cost: { wood: 22, fiber: 8, scrap: 3 }, hours: 10, size: 2.2, max: 1, tech: 'weatherlore', storm: 0.7, site: 'any', siteHint: '地势越高看得越远' },
  beacon: { id: 'beacon', name: '求救信标', desc: '分三阶建造。每亮一阶，所有人都更相信船会来', cost: { stone: 24, wood: 16 }, hours: 14, size: 3, max: 1, tech: 'beaconry', storm: 0.35, site: 'any', siteHint: '建在高处，海上更容易看见' },
}
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[]
/** 信标第 2、3 阶的追加花费 */
export const BEACON_STAGES: { cost: Cost; hours: number; item?: 'lens' }[] = [
  { cost: { stone: 24, wood: 16 }, hours: 14 },
  { cost: { wood: 40, fiber: 14, scrap: 8 }, hours: 18 },
  { cost: { scrap: 16, wood: 20, stone: 10 }, hours: 16, item: 'lens' },
]

export interface TechDef { id: TechId; name: string; branch: '工具' | '生计' | '营地'; desc: string; insight: number; cost: Cost; need?: TechId; eureka: string; ek: [counter: string, n: number] }
/** ek：完成某个具体行为就顿悟，所需灵感 −50%。很多顿悟来自吃过的亏。 */
export const TECHS: Record<TechId, TechDef> = {
  axe: { id: 'axe', name: '石斧', branch: '工具', desc: '伐木产量 +45%', insight: 8, cost: { stone: 4, fiber: 3 }, eureka: '累计砍下 25 份木材', ek: ['got_wood', 25] },
  baskets: { id: 'baskets', name: '背篓', branch: '工具', desc: '一次能多背 50% 的东西', insight: 12, cost: { fiber: 10 }, eureka: '全队累计走完 1500 米', ek: ['walked', 1500] },
  net: { id: 'net', name: '抛网', branch: '工具', desc: '捕鱼产量 +45%', insight: 12, cost: { fiber: 12 }, eureka: '累计捕到 25 份鱼', ek: ['got_fish', 25] },
  spear: { id: 'spear', name: '长矛', branch: '工具', desc: '解锁狩猎与鹿砦，夜袭损失 −25%', insight: 14, cost: { wood: 6, stone: 4, fiber: 3 }, eureka: '在密林见过野猪，或遭遇一次夜袭', ek: ['boar_seen', 1] },
  iron: { id: 'iron', name: '铁器', branch: '工具', desc: '所有野外产量 +20%', insight: 28, cost: { scrap: 10, wood: 8 }, need: 'axe', eureka: '累计打捞 15 份废铁', ek: ['got_scrap', 15] },
  pots: { id: 'pots', name: '陶罐', branch: '生计', desc: '打水一次多背 75%，水存量上限 +25', insight: 10, cost: { stone: 6, wood: 4 }, eureka: '累计打回 30 份水', ek: ['got_water', 30] },
  smoking: { id: 'smoking', name: '熏制', branch: '生计', desc: '解锁熏架：鲜货变成不会坏的干粮', insight: 12, cost: { wood: 4 }, eureka: '眼看着 8 份食物烂掉', ek: ['spoiled', 8] },
  traps: { id: 'traps', name: '编笼', branch: '生计', desc: '解锁鱼笼：不用人守的渔获', insight: 14, cost: { fiber: 8 }, need: 'net', eureka: '有一处鱼群被捕到不足四成', ek: ['fish_low', 1] },
  farming: { id: 'farming', name: '垦殖', branch: '生计', desc: '解锁芋田：慢，但稳', insight: 18, cost: { fiber: 4, wood: 4 }, eureka: '找到清泉谷的黑土', ek: ['reg_spring', 1] },
  herbal: { id: 'herbal', name: '草药学', branch: '生计', desc: '治疗效率 +50%，解锁医疗棚', insight: 14, cost: { herb: 3 }, eureka: '治好第一位病人', ek: ['healed', 1] },
  wells: { id: 'wells', name: '掘井', branch: '生计', desc: '解锁水井：旱季也有水', insight: 24, cost: { stone: 8 }, need: 'pots', eureka: '淡水曾经见底，或经历过旱季', ek: ['dry_seen', 1] },
  carpentry: { id: 'carpentry', name: '榫卯', branch: '营地', desc: '解锁木屋：真正扛得住风暴', insight: 18, cost: { wood: 8, stone: 2 }, eureka: '营地里有 4 座建筑', ek: ['built', 4] },
  raincoat: { id: 'raincoat', name: '蓑衣', branch: '营地', desc: '雨天干活不减速，着凉 −65%', insight: 12, cost: { fiber: 12 }, eureka: '有人淋雨着了凉', ek: ['ail_cold', 1] },
  community: { id: 'community', name: '同桌吃饭', branch: '营地', desc: '解锁长桌，可以办聚餐', insight: 12, cost: { wood: 4 }, eureka: '有人的心情跌破 35', ek: ['mor_low', 1] },
  weatherlore: { id: 'weatherlore', name: '观天', branch: '营地', desc: '解锁瞭望台，预报多看 1 天', insight: 16, cost: { wood: 4, fiber: 2 }, eureka: '挺过第一场风暴', ek: ['storms', 1] },
  reinforce: { id: 'reinforce', name: '捆扎加固', branch: '营地', desc: '所有建筑的风暴损伤 −45%', insight: 20, cost: { fiber: 14, wood: 6 }, need: 'carpentry', eureka: '有建筑被风暴吹垮', ek: ['ruined', 1] },
  beaconry: { id: 'beaconry', name: '灯塔原理', branch: '营地', desc: '解锁求救信标', insight: 26, cost: { scrap: 2 }, eureka: '亲眼见到旧灯塔', ek: ['reg_lighthouse', 1] },
}
export const TECH_IDS = Object.keys(TECHS) as TechId[]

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
  typhoon: {
    name: '台风季', sub: '最后的十五天', desc: '海的颜色变了。沈渡的日记里写过这一段：把门捆紧，把灯点着，它总会来的。',
    effects: ['风暴频繁，出海打鱼常常落空', '第 54 天前后有一场真正的台风', '第 60 天清晨，船会到'],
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
  { name: '旺火', burn: 0.42, desc: '每天约 10 份柴；更暖、心情 +5，野兽不敢靠近' },
]
export const DIFFS = {
  easy: { name: '悠闲', desc: '资源多、伤病轻，适合看风景和故事', need: 0.85, yield: 1.2, harm: 0.6, start: 1.5 },
  normal: { name: '标准', desc: '会饿、会吵、会受伤，但总有办法', need: 1.05, yield: 0.96, harm: 1, start: 1 },
  hard: { name: '硬核', desc: '岛不会对你客气', need: 1.11, yield: 0.885, harm: 1.4, start: 0.8 },
} as const

export interface GoalDef { id: string; phase: number; text: string; reward: string; insight: number; res?: Cost; mood?: number }
/** 每章三个中期目标：给长周期的「活到 60 天」配上看得见的短周期 */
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
  { id: 'g_beacon3', phase: 3, text: '点亮灯塔级的信标', reward: '全员心情 +15', insight: 0, mood: 15 },
]
