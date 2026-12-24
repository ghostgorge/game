/** 岛屿特性与立约：同一套 mods 机制。乘法项默认 1，加法项（add 开头）默认 0。 */
export type Mods = Partial<Record<
  | 'wood' | 'stone' | 'ore' | 'fruit' | 'fish' | 'hunt' | 'herb' | 'fiber' | 'water' | 'crop' | 'all' | 'make'
  | 'spoil' | 'insight' | 'loot' | 'risk' | 'raid' | 'storm' | 'cost' | 'heal' | 'eat' | 'outpost' | 'trade' | 'tension' | 'harm' | 'walk'
  | 'quake' | 'tsunami' | 'eruption' | 'beasts' | 'disaster'
  | 'addMood' | 'addGuard' | 'addRoom', number>>
export type ModKey = keyof Mods
export interface Twist { id: string; name: string; desc: string; tips: string; mods: Mods; tag: 'good' | 'bad' | 'mix' }

/** 岛的脾气：开局抽三条。每条都有好有坏，逼着换打法。 */
export const TRAITS: Record<string, Twist> = Object.fromEntries(([
  { id: 'volcano', name: '活火山', tag: 'mix', desc: '黑石山还醒着。矿石 +40%，但很可能喷发', tips: '早点学「地听」，手头常备能撤进去的山洞', mods: { ore: 1.4, eruption: 14 } },
  { id: 'fault', name: '断层带', tag: 'mix', desc: '地震多一倍半。石料 +25%，矿石 +15%', tips: '别急着盖砖房，先学「抗震地基」', mods: { quake: 2.4, stone: 1.25, ore: 1.15 } },
  { id: 'lowland', name: '低洼海岸', tag: 'mix', desc: '海啸多。鱼群 +30%', tips: '房子往高处盖，海堤值得早修', mods: { tsunami: 2.6, fish: 1.3 } },
  { id: 'beasts', name: '兽岛', tag: 'mix', desc: '夜袭多六成，兽潮更凶。狩猎 +45%', tips: '「长矛」和鹿砦要排在前面', mods: { raid: 1.6, beasts: 2.2, hunt: 1.45 } },
  { id: 'barren', name: '薄土', tag: 'mix', desc: '野果 −25%，芋田 −15%。灵感 +25%', tips: '靠海吃饭，把省下的手用来琢磨手艺', mods: { fruit: 0.75, crop: 0.85, insight: 1.25 } },
  { id: 'lush', name: '疯长的绿', tag: 'mix', desc: '野果 +35%，草药 +30%。食物腐坏 +30%', tips: '东西来得快坏得也快，早点学「熏制」', mods: { fruit: 1.35, herb: 1.3, spoil: 1.3 } },
  { id: 'reef', name: '渔汛', tag: 'good', desc: '鱼群 +45%', tips: '抛网、鱼笼、网箱，一路学下去', mods: { fish: 1.45 } },
  { id: 'windy', name: '风口', tag: 'mix', desc: '风暴损伤 +45%。集雨和水井 +35%', tips: '看准「背风」再动土', mods: { storm: 1.45, water: 1.35 } },
  { id: 'ironwood', name: '铁木林', tag: 'mix', desc: '木材 +35%。建造多费 10% 材料', tips: '木头管够，早点往外修据点', mods: { wood: 1.35, cost: 1.1 } },
  { id: 'ancient', name: '前人的岛', tag: 'good', desc: '探索的收获 +60%，风险 +20%', tips: '每处地方都值得走到底', mods: { loot: 1.6, risk: 1.2 } },
  { id: 'miasma', name: '瘴气', tag: 'bad', desc: '伤病更容易找上门；草药 +50%', tips: '照护岗位要常设，医疗棚早盖', mods: { harm: 1.3, herb: 1.5 } },
  { id: 'gentle', name: '温柔的海', tag: 'good', desc: '灾害轻 25%，心情 +3；灵感 −10%', tips: '日子好过，别忘了往前走', mods: { disaster: 0.75, addMood: 3, insight: 0.9 } },
] as Twist[]).map(t => [t.id, t]))
/** 不能同时出现的组合 */
export const TRAIT_CLASH: [string, string][] = [['barren', 'lush'], ['gentle', 'volcano'], ['gentle', 'fault'], ['lowland', 'gentle'], ['reef', 'lowland']]

/** 立约：每次升格从抽到的三条里挑一条，整局有效 */
export const CHARTERS: Record<string, Twist> = Object.fromEntries(([
  { id: 'merit', name: '多劳多得', tag: 'mix', desc: '野外产量 +12%，心情 −3', tips: '', mods: { all: 1.12, addMood: -3 } },
  { id: 'share', name: '人人有份', tag: 'good', desc: '心情 +6，争端 −30%', tips: '', mods: { addMood: 6, tension: 0.7 } },
  { id: 'seafolk', name: '以海为田', tag: 'good', desc: '捕鱼 +30%', tips: '', mods: { fish: 1.3 } },
  { id: 'foresters', name: '山林为家', tag: 'good', desc: '木材 +25%，狩猎 +25%', tips: '', mods: { wood: 1.25, hunt: 1.25 } },
  { id: 'militia', name: '人人持矛', tag: 'good', desc: '守备 +14，心情 −1', tips: '', mods: { addGuard: 14, addMood: -1 } },
  { id: 'scholars', name: '夜读', tag: 'good', desc: '灵感 +30%', tips: '', mods: { insight: 1.3 } },
  { id: 'builders', name: '能工巧匠', tag: 'good', desc: '建造与升级省 15% 材料', tips: '', mods: { cost: 0.85 } },
  { id: 'thrift', name: '颗粒归仓', tag: 'good', desc: '食物腐坏 −35%，每人少吃 7%', tips: '', mods: { spoil: 0.65, eat: 0.93 } },
  { id: 'reverence', name: '敬畏', tag: 'good', desc: '灾害损失 −25%', tips: '', mods: { disaster: 0.75 } },
  { id: 'welcome', name: '来者是客', tag: 'good', desc: '多住得下 5 个人，争端 −15%', tips: '', mods: { addRoom: 5, tension: 0.85 } },
  { id: 'frontier', name: '拓荒', tag: 'good', desc: '据点的产出 +50%', tips: '', mods: { outpost: 1.5 } },
  { id: 'forge', name: '炉火不熄', tag: 'good', desc: '高炉与工厂产量 +30%', tips: '', mods: { make: 1.3 } },
  { id: 'traders', name: '通商', tag: 'good', desc: '交换多得 30%', tips: '', mods: { trade: 1.3 } },
  { id: 'fleetfoot', name: '脚程', tag: 'good', desc: '所有人走路快 12%', tips: '', mods: { walk: 1.12 } },
] as Twist[]).map(t => [t.id, t]))
