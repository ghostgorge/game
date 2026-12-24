import type { Cost, ItemId, NodeType, RegionId, ResId } from '../types.ts'
import type { Mods } from './traits.ts'

export interface RegionDef {
  id: RegionId
  name: string
  x: number; z: number
  near: RegionId[] // 相邻：只有探明其中之一才能去
  hours: number // 初探耗时
  risk: number // 初探受伤概率
  tip: string // 未探明时的观察（现象可见、原因可推）
  nodes: Partial<Record<NodeType, number>>
  found: string // 初探成功的叙述
  loot: Partial<Record<ResId, number>>
  insight: number
  item?: ItemId
  perk?: { name: string; desc: string; mods: Mods } // 探明后全岛一直有效的好处
  post?: { name: string; daily: Partial<Record<ResId | 'insight', number>> } // 能在这里设据点，每天的产出
  deep?: {
    title: string; hours: number; risk: number; cost: Cost
    text: string; loot: Partial<Record<ResId, number>>; insight: number
    item?: ItemId; diary: number
  }
}

export const REGIONS: Record<RegionId, RegionDef> = {
  camp: {
    id: 'camp', name: '落难海滩', x: 4, z: 36, near: [], hours: 0, risk: 0, tip: '',
    nodes: { palm: 9, bush: 5, tree: 11, reed: 6, rock: 3, fish: 3, drift: 4, spring: 1 },
    found: '', loot: {}, insight: 0,
  },
  wreck: {
    id: 'wreck', name: '沉船礁', x: 34, z: 42, near: ['camp', 'lighthouse'], hours: 3, risk: 0.08,
    tip: '退潮时能看见折断的桅杆，涨潮时有铁皮拍水的声音。',
    nodes: { scrap: 5, fish: 2, drift: 2 },
    perk: { name: '船材堆场', desc: '建造与升级省 6% 材料', mods: { cost: 0.94 } },
    post: { name: '拆船场', daily: { scrap: 1.5, wood: 1.5 } },
    found: '半截船身卡在礁石上。舱门锈死了，但锅炉房那一侧裂开了口子，能拆的东西不少。',
    loot: { scrap: 5, wood: 6, ration: 4 }, insight: 6, item: 'toolbox',
    deep: {
      title: '潜进底舱', hours: 5, risk: 0.16, cost: { fiber: 8, wood: 4 },
      text: '憋一口气钻过第二道舱门，海图室竟然还是干的。一张手绘海图压在玻璃下面，季风和潮水标得清清楚楚。',
      loot: { scrap: 8, herb: 2 }, insight: 8, item: 'chart', diary: 1,
    },
  },
  cocos: {
    id: 'cocos', name: '椰林湾', x: -30, z: 34, near: ['camp', 'mangrove', 'spring'], hours: 3, risk: 0.04,
    tip: '一大片椰树的影子，傍晚有成群的鸟落下去。',
    nodes: { palm: 15, bush: 3, reed: 5, fish: 3, drift: 3 },
    perk: { name: '认得每棵椰树', desc: '野果产量 +15%', mods: { fruit: 1.15 } },
    post: { name: '椰场', daily: { fruit: 4 } },
    found: '沙子细得像面粉，椰子掉了一地。浅水里鱼群多得会撞到小腿。',
    loot: { fruit: 12, fiber: 4 }, insight: 5,
  },
  spring: {
    id: 'spring', name: '清泉谷', x: -11, z: 7, near: ['camp', 'cocos', 'jungle', 'cave', 'mangrove'], hours: 3.5, risk: 0.05,
    tip: '清早那边的树冠上总挂着一团雾，像是有水。',
    nodes: { spring: 4, bush: 9, reed: 8, tree: 14, herb: 3, rock: 2 },
    perk: { name: '活水', desc: '打水 +20%，芋田 +10%', mods: { water: 1.2, crop: 1.1 } },
    post: { name: '水站', daily: { water: 9 } },
    found: '一汪清得见底的泉水，四周是黑油油的软土。所有人都趴下去喝了个饱。',
    loot: { water: 10, fruit: 6 }, insight: 6,
  },
  jungle: {
    id: 'jungle', name: '密林', x: 22, z: 10, near: ['camp', 'spring', 'mountain', 'lighthouse'], hours: 4, risk: 0.14,
    tip: '树冠不时成片晃动，夜里有东西在哼叫。',
    nodes: { tree: 32, herb: 6, boar: 2, bush: 5, reed: 4 },
    perk: { name: '硬木林', desc: '木材产量 +15%', mods: { wood: 1.15 } },
    post: { name: '伐木营', daily: { wood: 5, herb: 0.5 } },
    found: '硬木、藤蔓、草药，还有新鲜的蹄印。这里什么都有，也什么都可能遇上。',
    loot: { wood: 10, herb: 3 }, insight: 7,
    deep: {
      title: '追踪兽道', hours: 5, risk: 0.2, cost: { wood: 8, herb: 2 },
      text: '顺着兽道走到底，是一棵中空的老榕树，树洞里挂满了蜂巢。守塔人在树皮上刻过一行字。',
      loot: { meat: 8, fruit: 6, herb: 4 }, insight: 8, item: 'honey', diary: 2,
    },
  },
  mangrove: {
    id: 'mangrove', name: '红树林', x: -45, z: 1, near: ['cocos', 'spring', 'cave'], hours: 4, risk: 0.12,
    tip: '退潮后一片黑泥，白鹭站在上面不动，蚊子却先飞过来了。',
    nodes: { fish: 5, herb: 4, tree: 12, reed: 9 },
    perk: { name: '鱼苗场', desc: '捕鱼产量 +15%', mods: { fish: 1.15 } },
    post: { name: '蟹寮', daily: { fish: 4 } },
    found: '树根像笼子一样扎进泥里，里面全是蟹和鱼。只是蚊虫也多，待久了容易发热。',
    loot: { fish: 10, herb: 2 }, insight: 6,
  },
  mountain: {
    id: 'mountain', name: '黑石山', x: 10, z: -13, near: ['jungle', 'cave', 'ruins', 'lighthouse'], hours: 5, risk: 0.16,
    tip: '岛的最高处，云常常卡在山腰。',
    nodes: { rock: 12, tree: 7, herb: 1, vein: 4 },
    perk: { name: '黑石料', desc: '采石 +20%，采矿 +10%', mods: { stone: 1.2, ore: 1.1 } },
    post: { name: '采石场', daily: { stone: 4, ore: 1.2 } },
    found: '满坡都是敲下来就能用的黑石头。站在半山，第一次看清了整座岛的轮廓。',
    loot: { stone: 12 }, insight: 7,
    deep: {
      title: '登顶', hours: 6, risk: 0.2, cost: { fiber: 12, scrap: 2 },
      text: '山顶有一圈石头垒的矮墙，是守塔人看云的地方。从这里能提前两天看见海上的坏天气。',
      loot: { stone: 6 }, insight: 12, item: 'summit', diary: 3,
    },
  },
  cave: {
    id: 'cave', name: '回声洞', x: -20, z: -24, near: ['spring', 'mountain', 'mangrove', 'haven'], hours: 4, risk: 0.12,
    tip: '傍晚有成千只蝙蝠从山脚涌出来。',
    nodes: { rock: 8, tree: 8, herb: 2, vein: 3 },
    perk: { name: '天然冷窖', desc: '食物腐坏 −20%', mods: { spoil: 0.8 } },
    post: { name: '洞窖', daily: { stone: 2.5, herb: 0.8 } },
    found: '洞口不大，喊一声要过三秒才有回音。里面干燥，风完全进不来。',
    loot: { stone: 8 }, insight: 6,
    deep: {
      title: '清理洞厅', hours: 6, risk: 0.12, cost: { wood: 14, fiber: 4 },
      text: '举着火把清出了一间能躺下所有人的洞厅。墙上有前人划的正字，一共十二个——整整六十天。',
      loot: { stone: 6, scrap: 3 }, insight: 9, item: 'refuge', diary: 4,
    },
  },
  lighthouse: {
    id: 'lighthouse', name: '旧灯塔', x: 45, z: -12, near: ['jungle', 'mountain', 'wreck'], hours: 5, risk: 0.12,
    tip: '东边海岬上立着一截不该是石头的东西。',
    nodes: { rock: 3, scrap: 4, bush: 4, fish: 2, tree: 4 },
    perk: { name: '制高点', desc: '探索风险 −15%，灵感 +10%', mods: { risk: 0.85, insight: 1.1 } },
    post: { name: '灯塔哨', daily: { scrap: 1, insight: 2 } },
    found: '塔身断了一半，门上的铜牌还在：「远星航运 七号灯塔」。如果灯能再亮一次……',
    loot: { scrap: 6, ration: 3 }, insight: 8,
    deep: {
      title: '爬上灯室', hours: 5, risk: 0.18, cost: { wood: 14, fiber: 8 },
      text: '旋梯断了七级，搭着木头爬了上去。菲涅尔透镜居然是完整的，擦掉灰，能照见自己的脸。',
      loot: { scrap: 6 }, insight: 10, item: 'lens', diary: 5,
    },
  },
  ruins: {
    id: 'ruins', name: '石像台地', x: 26, z: -39, near: ['mountain', 'lighthouse', 'haven'], hours: 5, risk: 0.12,
    tip: '山背后有几个太整齐的轮廓。',
    nodes: { bush: 7, tree: 9, herb: 3, boar: 1, reed: 4, rock: 2, vein: 2 },
    perk: { name: '古人的田法', desc: '灵感 +10%，芋田 +15%', mods: { insight: 1.1, crop: 1.15 } },
    post: { name: '石田', daily: { veg: 3.5 } },
    found: '七尊石像背对着海站成一排，像在等谁，又像在送谁。脚下的田垄还隐约看得出来。',
    loot: { fruit: 10, herb: 3 }, insight: 10,
    deep: {
      title: '清开石像下的陶罐', hours: 5, risk: 0.08, cost: { fiber: 10, water: 6 },
      text: '陶罐里封着干透的块茎，用湿布包了一夜，竟然冒了芽。比野生的芋头大得多。',
      loot: { veg: 8 }, insight: 10, item: 'seeds', diary: 6,
    },
  },
  haven: {
    id: 'haven', name: '石湾', x: -5, z: -46, near: ['cave', 'ruins'], hours: 4, risk: 0.08,
    tip: '北岸有几缕烟，比你们的火堆升得还早。',
    nodes: { palm: 4, bush: 3, fish: 2, drift: 2, rock: 2 },
    found: '沙滩上晾着衣服，火堆边坐着人。他们也愣住了——原来沉船那晚，活下来的不止一条艇。',
    loot: {}, insight: 8,
  },
}
export const REGION_IDS = Object.keys(REGIONS) as RegionId[]

export const ITEMS: Record<ItemId, { name: string; desc: string }> = {
  toolbox: { name: '船用工具箱', desc: '建造与修理速度 +15%' },
  chart: { name: '季风海图', desc: '提前知道每一场风暴的日期' },
  lens: { name: '菲涅尔透镜', desc: '信标第三阶的核心部件' },
  seeds: { name: '古种芋', desc: '芋田产量 +30%' },
  honey: { name: '野蜂蜜', desc: '全员心情基准 +4' },
  radio: { name: '修好的收音机', desc: '天气预报多看 1 天，心情基准 +3' },
  refuge: { name: '回声洞洞厅', desc: '风暴来时可以全员撤进山洞' },
  summit: { name: '山顶观云台', desc: '天气预报多看 2 天' },
  geophone: { name: '地震仪', desc: '从科考站搬回来的：提前 3 天测准任何灾害' },
}

/** 每处地方第一次探明时额外撞见的东西。开局洗牌分配，所以同一张地图也每局不同 */
export interface FindDef { id: string; name: string; text: string; loot?: Partial<Record<ResId, number>>; good: string; w: number }
export const FINDS: Record<string, FindDef> = Object.fromEntries(([
  { id: 'stash', name: '封好的补给箱', text: '草丛里露出一只铁皮箱，封条还在。', loot: { ration: 9, herb: 3 }, good: '干粮与草药', w: 1.2 },
  { id: 'lode', name: '露头的矿脉', text: '雨水冲开了表土，底下一整条都是锈红色的石头。', loot: { ore: 7, stone: 5 }, good: '附近多一处矿脉', w: 1.1 },
  { id: 'blueprint', name: '防水图筒', text: '图筒里卷着几张工程图，边角有铅笔批注。', good: '顿悟一门还没学的手艺', w: 1.3 },
  { id: 'mural', name: '岩壁上的画', text: '一群人、一条船、一座冒烟的山。有人在很久以前就把答案画在这里了。', good: '灵感 +12', w: 1 },
  { id: 'hotspring', name: '热泉', text: '石缝里冒着热气，水刚好没过肩膀。', good: '全员恢复体力，心情长久 +3', w: 0.8 },
  { id: 'debris', name: '半截货舱', text: '一截货舱被浪推到了高处，里面塞满了零碎铁件。', loot: { scrap: 8, wood: 6 }, good: '废铁与木料', w: 1.1 },
  { id: 'orchard', name: '野果园', text: '果树排得太整齐了，像是谁种下的。', loot: { fruit: 10, fiber: 6 }, good: '附近多几丛果子', w: 1 },
  { id: 'den', name: '野猪窝', text: '一窝野猪冲了出来。人没白来，也没全身而退。', loot: { meat: 14 }, good: '一大批肉，有人挂了彩', w: 0.8 },
  { id: 'toolcache', name: '勘探队的工具', text: '几把镐头用油布裹着，一点没锈。', loot: { ingot: 5, scrap: 3 }, good: '铁锭与废铁', w: 0.9 },
  { id: 'seedbank', name: '种子罐', text: '一罐蜡封的种子，标签上写着「给后来的人」。', loot: { veg: 6, herb: 4 }, good: '芋头与草药', w: 0.9 },
  { id: 'marker', name: '测量桩', text: '一根铜桩，刻着海拔和潮位，旁边压着一本观测簿。', good: '看清下一场灾害的日子', w: 0.9 },
] as FindDef[]).map(f => [f.id, f]))

/** 外海航线：码头造好以后可以反复跑 */
export interface RouteDef { id: string; name: string; boat: 1 | 2 | 3; hours: number; risk: number; crew: number; text: string; loot: Partial<Record<ResId, number>>; insight: number; good: string; once?: { item?: ItemId; text: string } }
export const ROUTES: Record<string, RouteDef> = Object.fromEntries(([
  { id: 'shoal', name: '珊瑚浅滩', boat: 1, hours: 9, risk: 0.08, crew: 1, text: '退潮时露出一大片珊瑚，鱼多得不用撒网。', loot: { fish: 16, fiber: 4 }, insight: 2, good: '大批鲜鱼' },
  { id: 'birdisle', name: '鸟岛', boat: 1, hours: 13, risk: 0.12, crew: 1, text: '整座岛都是白的。鸟蛋和鸟粪，两样都是宝。', loot: { meat: 12, herb: 5 }, insight: 3, good: '蛋肉与草药；芋田得到肥料' },
  { id: 'saltcay', name: '盐礁', boat: 1, hours: 16, risk: 0.12, crew: 2, text: '石窝里结着厚厚的盐，还有前人晒鱼的架子。', loot: { ration: 20, stone: 8 }, insight: 4, good: '不会坏的干粮' },
  { id: 'hulk', name: '搁浅的货轮', boat: 2, hours: 20, risk: 0.18, crew: 2, text: '一整船集装箱歪在礁盘上，慢慢拆，拆不完。', loot: { scrap: 18, ingot: 8, parts: 3 }, insight: 6, good: '废铁、铁锭和机件' },
  { id: 'station', name: '废弃科考站', boat: 2, hours: 26, risk: 0.16, crew: 2, text: '发电机早就停了，但仪器和笔记都还在。', loot: { parts: 6, herb: 6 }, insight: 22, good: '大量灵感与机件', once: { item: 'geophone', text: '一台还能用的地震仪被小心地裹进了毯子里。' } },
  { id: 'lane', name: '远洋航线', boat: 3, hours: 34, risk: 0.12, crew: 3, text: '在航线上等了一夜，一条货船放下了舷梯。船长听完故事，把能给的都给了。', loot: { ration: 30, parts: 10, ingot: 14, herb: 10 }, insight: 10, good: '跟过路的货船换一大批东西' },
] as RouteDef[]).map(r => [r.id, r]))
export const ROUTE_IDS = Object.keys(ROUTES)

/** 守塔人沈渡的日记。0 号在开局就能读到，其余靠「深入」探索拼起来。 */
export const DIARY: { title: string; text: string }[] = [
  { title: '铜牌背面', text: '补给船每六十日经停一次。上一班昨天刚走。若你是被海送来的，别急着扎筏子，先学会在这里过日子。——七号灯塔 沈渡' },
  { title: '海图上的铅笔字', text: '西南风起，三日内必有雨；鸟往山里飞，当夜就要收船。这岛从不骗人，只是说话的声音很小。' },
  { title: '树皮上的刻痕', text: '今日又吃了一天鱼。人不是只靠力气活的，嘴里没滋味，心就先塌了。采了蜜，算过节。' },
  { title: '观云台的石板', text: '从山顶看，礁盘的颜色一年比一年白。鱼要一半留在水里，明年才有鱼。这话写给后来的人，也写给我自己。' },
  { title: '洞壁上的正字', text: '台风来了三天三夜。塔里待不住，我把被褥和米搬到洞里。风停以后，补给船晚了一天，但还是来了。它总会来的。' },
  { title: '灯室的值班簿', text: '灯已经点了四千二百一十个夜晚。上头来信说航线要撤，叫我随下一班船走。我把透镜擦了一遍，想着总还有人会用得上。' },
  { title: '陶罐里的信', text: '我没有上那班船。那天夜里有艘渔船在礁上打转，灯要是灭了，他们就回不来了。后来的人啊，等到你们的船来，替我跟它挥挥手。' },
]
