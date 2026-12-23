import type { Cost, ItemId, NodeType, RegionId, ResId } from '../types.ts'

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
    found: '沙子细得像面粉，椰子掉了一地。浅水里鱼群多得会撞到小腿。',
    loot: { fruit: 12, fiber: 4 }, insight: 5,
  },
  spring: {
    id: 'spring', name: '清泉谷', x: -11, z: 7, near: ['camp', 'cocos', 'jungle', 'cave', 'mangrove'], hours: 3.5, risk: 0.05,
    tip: '清早那边的树冠上总挂着一团雾，像是有水。',
    nodes: { spring: 4, bush: 9, reed: 8, tree: 14, herb: 3, rock: 2 },
    found: '一汪清得见底的泉水，四周是黑油油的软土。所有人都趴下去喝了个饱。',
    loot: { water: 10, fruit: 6 }, insight: 6,
  },
  jungle: {
    id: 'jungle', name: '密林', x: 22, z: 10, near: ['camp', 'spring', 'mountain', 'lighthouse'], hours: 4, risk: 0.14,
    tip: '树冠不时成片晃动，夜里有东西在哼叫。',
    nodes: { tree: 32, herb: 6, boar: 2, bush: 5, reed: 4 },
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
    found: '树根像笼子一样扎进泥里，里面全是蟹和鱼。只是蚊虫也多，待久了容易发热。',
    loot: { fish: 10, herb: 2 }, insight: 6,
  },
  mountain: {
    id: 'mountain', name: '黑石山', x: 10, z: -13, near: ['jungle', 'cave', 'ruins', 'lighthouse'], hours: 5, risk: 0.16,
    tip: '岛的最高处，云常常卡在山腰。',
    nodes: { rock: 12, tree: 7, herb: 1 },
    found: '满坡都是敲下来就能用的黑石头。站在半山，第一次看清了整座岛的轮廓。',
    loot: { stone: 12 }, insight: 7,
    deep: {
      title: '登顶', hours: 6, risk: 0.2, cost: { fiber: 12, scrap: 2 },
      text: '山顶有一圈石头垒的矮墙，是守塔人看云的地方。从这里能提前两天看见海上的坏天气。',
      loot: { stone: 6 }, insight: 12, item: 'summit', diary: 3,
    },
  },
  cave: {
    id: 'cave', name: '回声洞', x: -20, z: -24, near: ['spring', 'mountain', 'mangrove'], hours: 4, risk: 0.12,
    tip: '傍晚有成千只蝙蝠从山脚涌出来。',
    nodes: { rock: 8, tree: 8, herb: 2 },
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
    found: '塔身断了一半，门上的铜牌还在：「远星航运 七号灯塔」。如果灯能再亮一次……',
    loot: { scrap: 6, ration: 3 }, insight: 8,
    deep: {
      title: '爬上灯室', hours: 5, risk: 0.18, cost: { wood: 14, fiber: 8 },
      text: '旋梯断了七级，搭着木头爬了上去。菲涅尔透镜居然是完整的，擦掉灰，能照见自己的脸。',
      loot: { scrap: 6 }, insight: 10, item: 'lens', diary: 5,
    },
  },
  ruins: {
    id: 'ruins', name: '石像台地', x: 26, z: -39, near: ['mountain', 'lighthouse'], hours: 5, risk: 0.12,
    tip: '山背后有几个太整齐的轮廓。',
    nodes: { bush: 7, tree: 9, herb: 3, boar: 1, reed: 4, rock: 2 },
    found: '七尊石像背对着海站成一排，像在等谁，又像在送谁。脚下的田垄还隐约看得出来。',
    loot: { fruit: 10, herb: 3 }, insight: 10,
    deep: {
      title: '清开石像下的陶罐', hours: 5, risk: 0.08, cost: { fiber: 10, water: 6 },
      text: '陶罐里封着干透的块茎，用湿布包了一夜，竟然冒了芽。比野生的芋头大得多。',
      loot: { veg: 8 }, insight: 10, item: 'seeds', diary: 6,
    },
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
}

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
