import type { BuildingId, Cost, ItemId, TechId } from '../types.ts'

/** 建筑每一级的数值。界面上的「升级前后对比」直接读这张表，所以写在这里的就是玩家看到的。 */
export type AttrId = 'beds' | 'bedQ' | 'cap' | 'keep' | 'cook' | 'burn' | 'room' | 'rain' | 'study' | 'fish' | 'smoke' | 'crop' | 'heal' | 'water' | 'joy'
  | 'guard' | 'see' | 'light' | 'ore' | 'melt' | 'make' | 'boat' | 'haul' | 'ride' | 'dam' | 'trade' | 'storm' | 'quake' | 'flood'
/** fmt：n 原样，x 倍数，pct 百分比；less = 越小越好 */
export const ATTRS: Record<AttrId, { name: string; fmt: 'n' | 'x' | 'pct'; unit?: string; less?: boolean }> = {
  beds: { name: '铺位', fmt: 'n', unit: '个' }, bedQ: { name: '睡得舒服', fmt: 'pct' }, cap: { name: '存量上限', fmt: 'n' }, keep: { name: '食物腐坏', fmt: 'pct', less: true },
  cook: { name: '做饭速度', fmt: 'x' }, burn: { name: '柴火消耗', fmt: 'pct', less: true }, room: { name: '住得下', fmt: 'n', unit: '人' },
  rain: { name: '集雨', fmt: 'x' }, study: { name: '琢磨手艺', fmt: 'x' }, fish: { name: '渔获', fmt: 'x' }, smoke: { name: '熏制速度', fmt: 'x' }, crop: { name: '收成', fmt: 'x' },
  heal: { name: '治疗速度', fmt: 'x' }, water: { name: '每天出水', fmt: 'n', unit: '份' }, joy: { name: '心情', fmt: 'n' }, guard: { name: '守备', fmt: 'n' },
  see: { name: '多看天气', fmt: 'n', unit: '天' }, light: { name: '信标亮度', fmt: 'n', unit: '阶' }, ore: { name: '每天出矿', fmt: 'n', unit: '份' }, melt: { name: '炼铁速度', fmt: 'x' },
  make: { name: '造机件速度', fmt: 'x' }, boat: { name: '船', fmt: 'n', unit: '级' }, haul: { name: '搬运量', fmt: 'x' }, ride: { name: '路上速度', fmt: 'x' },
  dam: { name: '挡浪', fmt: 'pct' }, trade: { name: '交换所得', fmt: 'x' }, storm: { name: '怕风', fmt: 'pct', less: true }, quake: { name: '怕震', fmt: 'pct', less: true }, flood: { name: '怕浪', fmt: 'pct', less: true },
}
export type Attrs = Partial<Record<AttrId, number>>
export interface LevelDef { name: string; desc: string; cost: Cost; hours: number; tech?: TechId; era?: number; item?: ItemId; v: Attrs }
/** 第 2 级起的追加花费；第 1 级的花费与工时在 BUILDINGS 里 */
const L = (name: string, desc: string, v: Attrs, cost: Cost = {}, hours = 0, tech?: TechId, era = 0, item?: ItemId): LevelDef => ({ name, desc, v, cost, hours, tech, era, item })

export const LEVELS: Record<BuildingId, LevelDef[]> = {
  fire: [
    L('篝火', '几块石头围一堆火', { cook: 1, burn: 1, room: 8 }),
    L('石砌火塘', '石台、挡风墙和一口大锅。营地有了中心，成了村落', { cook: 1.25, burn: 0.88, room: 12 }, { stone: 26, wood: 22, fiber: 8 }, 11),
    L('议事厅', '瓦顶大堂，里外都有火。有事在这里商量', { cook: 1.45, burn: 0.78, room: 19 }, { stone: 54, wood: 44, ingot: 6 }, 22, 'masonry'),
    L('钟楼广场', '石钟楼立在镇子正中，整点敲钟，全岛都听得见', { cook: 1.7, burn: 0.7, room: 28 }, { stone: 80, ingot: 22, parts: 10 }, 34, 'highrise'),
  ],
  leanto: [
    L('草棚', '树枝和蕉叶，挡雨不挡大风', { beds: 2, bedQ: 0.6, storm: 1.15, quake: 0.5, flood: 1.2 }),
    L('吊脚竹楼', '架在木桩上，潮气和浪头都够不着', { beds: 3, bedQ: 0.78, storm: 0.7, quake: 0.6, flood: 0.45 }, { wood: 16, fiber: 12 }, 8, 'carpentry', 1),
  ],
  hut: [
    L('木屋', '榫卯咬死的木头房子', { beds: 4, bedQ: 0.9, storm: 0.38, quake: 0.75, flood: 0.8 }),
    L('砖瓦房', '石墙红瓦，风暴里也睡得着。可是怕地震', { beds: 6, bedQ: 1, storm: 0.2, quake: 1.25, flood: 0.6 }, { stone: 34, wood: 16 }, 16, 'masonry', 1),
    L('临街小楼', '两层半，带阳台和烟囱', { beds: 9, bedQ: 1.12, storm: 0.13, quake: 0.85, flood: 0.45 }, { stone: 40, ingot: 10, wood: 18 }, 24, 'highrise', 2),
  ],
  collector: [
    L('集雨器', '一张帆布，一只桶', { rain: 1, cap: 18, storm: 0.9, quake: 0.6, flood: 1 }),
    L('雨水塔', '木架高桶，两面大棚都往里淌', { rain: 2.1, cap: 45, storm: 0.6, quake: 0.8, flood: 0.5 }, { wood: 16, fiber: 8, stone: 8 }, 7, 'pots', 1),
  ],
  bench: [
    L('工作台', '一块厚木板，几件趁手的家什', { study: 1, storm: 0.5, quake: 0.5, flood: 0.9 }),
    L('工坊', '有顶有墙，图纸钉了一面墙', { study: 1.7, storm: 0.32, quake: 0.8, flood: 0.7 }, { wood: 26, stone: 14, scrap: 4 }, 12, 'carpentry', 1),
    L('研究所', '砖楼、穹顶和一架望远镜', { study: 2.7, storm: 0.2, quake: 1, flood: 0.5 }, { stone: 40, ingot: 10, parts: 4 }, 22, 'school', 2),
  ],
  depot: [
    L('储物棚', '东西总算不用堆在沙子上', { cap: 45, keep: 0.6, storm: 0.7, quake: 0.6, flood: 1 }),
    L('仓库', '架空的木仓，老鼠上不去', { cap: 100, keep: 0.42, storm: 0.4, quake: 0.8, flood: 0.6 }, { wood: 30, stone: 16 }, 12, 'carpentry', 1),
    L('石砌货栈', '厚墙拱门，冬暖夏凉', { cap: 190, keep: 0.27, storm: 0.18, quake: 1.05, flood: 0.4 }, { stone: 44, ingot: 8 }, 20, 'masonry', 2),
  ],
  trap: [
    L('鱼笼', '沉在水里的竹篓', { fish: 1, storm: 1, quake: 0.2, flood: 1.3 }),
    L('竹鱼栅', '一道弯弯的竹篱，退潮时鱼自己留下', { fish: 1.8, storm: 0.75, quake: 0.2, flood: 1.1 }, { wood: 12, fiber: 12 }, 6, 'traps', 1),
    L('养殖网箱', '四口网箱，一条走道', { fish: 3.1, storm: 0.55, quake: 0.2, flood: 0.9 }, { wood: 14, fiber: 14, ingot: 4 }, 12, 'aqua', 2),
  ],
  rack: [
    L('熏架', '横几根杆子，底下闷着湿柴', { smoke: 1, storm: 0.8, quake: 0.5, flood: 1 }),
    L('熏房', '砖灶、烟囱，一次能挂满一屋', { smoke: 2.2, storm: 0.35, quake: 0.9, flood: 0.6 }, { stone: 16, wood: 14 }, 9, 'masonry', 1),
  ],
  garden: [
    L('芋田', '翻过的土，一垄一垄', { crop: 1, storm: 0.7, quake: 0.2, flood: 1.4 }),
    L('水渠田', '石渠引水，旱季也绿着', { crop: 1.65, storm: 0.5, quake: 0.35, flood: 1.1 }, { stone: 12, wood: 10 }, 9, 'irrigation', 1),
    L('玻璃温室', '沉船上的舷窗玻璃，全在这里了', { crop: 2.7, storm: 0.25, quake: 0.9, flood: 0.7 }, { ingot: 8, stone: 10, scrap: 6 }, 16, 'greenhouse', 2),
  ],
  infirmary: [
    L('医疗棚', '两张干净的床', { beds: 2, bedQ: 0.72, heal: 1.6, storm: 0.9, quake: 0.6, flood: 1 }),
    L('诊所', '有门有窗，药柜贴着标签', { beds: 4, bedQ: 0.92, heal: 2.3, storm: 0.35, quake: 0.9, flood: 0.7 }, { stone: 20, wood: 18, herb: 4 }, 14, 'medicine', 1),
    L('医院', '白墙红十字，还有一间手术室', { beds: 6, bedQ: 1.08, heal: 3.4, storm: 0.16, quake: 1, flood: 0.45 }, { stone: 46, ingot: 10, parts: 3, herb: 6 }, 26, 'surgery', 2),
  ],
  hall: [
    L('长桌', '两条长凳，坐得下所有人', { joy: 7, storm: 0.6, quake: 0.3, flood: 1 }),
    L('食堂', '带棚顶的大灶间，菜单写在木板上', { joy: 10, storm: 0.35, quake: 0.7, flood: 0.7 }, { wood: 30, stone: 18 }, 13, 'council', 1),
    L('会馆', '戏台、彩旗和一排灯笼', { joy: 14, storm: 0.18, quake: 0.95, flood: 0.45 }, { stone: 44, wood: 30, ingot: 6 }, 24, 'school', 2),
  ],
  fence: [
    L('鹿砦', '削尖的木桩围一圈', { guard: 14, storm: 0.5, quake: 0.3, flood: 1 }),
    L('木栅墙', '两人高的圆木墙，留一道门', { guard: 26, storm: 0.32, quake: 0.5, flood: 0.7 }, { wood: 40, stone: 6 }, 14, 'spear', 1),
    L('石墙箭塔', '石头墙，四角立着箭塔', { guard: 46, storm: 0.1, quake: 0.8, flood: 0.35 }, { stone: 66, wood: 16, ingot: 4 }, 26, 'walls', 2),
  ],
  well: [
    L('水井', '挖到第七天才见水', { water: 16, storm: 0.1, quake: 0.6, flood: 0.8 }),
    L('风车水塔', '风一吹，水自己上来', { water: 32, storm: 0.3, quake: 0.9, flood: 0.4 }, { wood: 20, stone: 20, scrap: 5 }, 15, 'irrigation', 1),
  ],
  watch: [
    L('瞭望台', '站得高，看得远', { see: 2, guard: 5, storm: 0.7, quake: 1, flood: 0.8 }),
    L('观测站', '风向标、雨量筒和一口埋进地里的听瓮', { see: 4, guard: 10, storm: 0.35, quake: 1, flood: 0.5 }, { wood: 20, stone: 18, scrap: 6 }, 16, 'seismology', 1),
  ],
  beacon: [
    L('石台火盆', '一座石台，一盆火', { light: 1, storm: 0.35, quake: 0.6, flood: 0.4 }),
    L('木塔信标', '搭起木塔，火光能翻过海平线', { light: 2, storm: 0.3, quake: 0.8, flood: 0.4 }, { wood: 40, fiber: 14, scrap: 8 }, 18),
    L('新灯塔', '装上旧灯塔的透镜，夜里会转出一道光柱', { light: 3, storm: 0.2, quake: 0.9, flood: 0.3 }, { scrap: 16, wood: 20, stone: 10 }, 16, undefined, 0, 'lens'),
  ],
  mine: [
    L('露天矿坑', '一圈土坎，几筐矿石', { ore: 14, storm: 0.3, quake: 0.8, flood: 0.4 }),
    L('矿井', '井架、轨道和矿车', { ore: 28, storm: 0.25, quake: 1.05, flood: 0.4 }, { wood: 34, ingot: 5, stone: 10 }, 17, 'smelting', 1),
    L('蒸汽矿场', '烟囱冒烟，皮带自己转', { ore: 52, storm: 0.15, quake: 1, flood: 0.3 }, { stone: 30, ingot: 16, parts: 8 }, 28, 'steam', 2),
  ],
  smelter: [
    L('土高炉', '泥巴糊的炉膛，鼓风靠人', { melt: 1, storm: 0.35, quake: 0.8, flood: 0.7 }),
    L('砖砌高炉', '两座炉子轮着出铁水', { melt: 1.9, storm: 0.16, quake: 1.05, flood: 0.45 }, { stone: 44, ingot: 8 }, 20, 'masonry', 2),
  ],
  factory: [
    L('铁匠铺', '铁砧、风箱和一屋子火星', { make: 1, storm: 0.4, quake: 0.8, flood: 0.7 }),
    L('工厂', '锯齿屋顶，三条工作线', { make: 2, storm: 0.18, quake: 1, flood: 0.5 }, { stone: 40, ingot: 14, parts: 4 }, 24, 'industry', 2),
    L('蒸汽工厂', '两根大烟囱，汽笛一天响三回', { make: 3.4, storm: 0.12, quake: 0.95, flood: 0.4 }, { ingot: 28, parts: 14, stone: 24 }, 34, 'steam', 3),
  ],
  dock: [
    L('栈桥', '一条独木舟，天亮出发', { boat: 1, storm: 0.6, quake: 0.4, flood: 1.1 }),
    L('帆船码头', '一条双桅帆船，两座吊杆', { boat: 2, storm: 0.4, quake: 0.6, flood: 0.8 }, { wood: 48, fiber: 22, ingot: 4 }, 20, 'sail', 1),
    L('汽船码头', '冒着烟的汽船和石头防波墩', { boat: 3, storm: 0.22, quake: 0.8, flood: 0.55 }, { ingot: 26, parts: 14, stone: 24 }, 32, 'steamer', 2),
  ],
  garage: [
    L('推车棚', '三辆独轮车', { haul: 1.4, ride: 1.15, storm: 0.7, quake: 0.5, flood: 1 }),
    L('四轮车行', '四个轮子，两个人一推就走', { haul: 1.9, ride: 1.6, storm: 0.4, quake: 0.7, flood: 0.8 }, { wood: 30, ingot: 6, stone: 8 }, 15, 'wagon', 2),
    L('货运站', '蒸汽货车突突地冒烟', { haul: 2.6, ride: 2.3, storm: 0.2, quake: 0.9, flood: 0.5 }, { ingot: 22, parts: 12, stone: 20 }, 28, 'truck', 3),
  ],
  seawall: [
    L('沙袋堤', '一人高的沙袋，趁退潮垒起来', { dam: 0.28, storm: 0.3, quake: 0.5, flood: 0.5 }),
    L('石砌海堤', '斜面石堤，浪拍上来会碎', { dam: 0.5, storm: 0.1, quake: 0.7, flood: 0.3 }, { stone: 48, wood: 8 }, 18, 'levee', 1),
    L('防波大堤', '消波块一层压一层', { dam: 0.72, storm: 0.05, quake: 0.5, flood: 0.15 }, { stone: 64, ingot: 10 }, 26, 'drainage', 2),
  ],
  market: [
    L('集市', '两顶布棚，一杆秤', { trade: 1.15, storm: 0.8, quake: 0.3, flood: 1 }),
    L('商行', '柜台、账本和一面大旗', { trade: 1.45, storm: 0.35, quake: 0.9, flood: 0.6 }, { wood: 26, stone: 20, ingot: 4 }, 15, 'council', 2),
  ],
}
export const maxLevel = (b: BuildingId) => LEVELS[b].length
export const attr = (b: BuildingId, lvl: number, k: AttrId): number => LEVELS[b][Math.max(0, lvl - 1)].v[k] ?? 0

/** 时代 = 火塘的等级。升格要先把日子过到那个份上，不是攒够材料就行 */
export const ERAS = [
  { name: '营地', line: '先活下来。', next: '' },
  { name: '村落', line: '有人开始管这里叫「家里」。', next: '石砌火塘' },
  { name: '城镇', line: '路修到了海边，炉子日夜不熄。', next: '议事厅' },
  { name: '工业镇', line: '汽笛一天响三回，夜里满街灯火。', next: '钟楼广场' },
]
