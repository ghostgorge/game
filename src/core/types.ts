/** 游戏状态的全部类型。State 是纯数据（可 JSON 序列化），逻辑都在函数里。 */
export type ResId = 'water' | 'fruit' | 'fish' | 'meat' | 'veg' | 'meal' | 'ration' | 'wood' | 'fiber' | 'stone' | 'scrap' | 'herb' | 'ore' | 'ingot' | 'parts'
export type SkillId = 'gather' | 'wood' | 'fish' | 'craft' | 'cook' | 'care' | 'explore'
export type JobId = 'gather' | 'water' | 'wood' | 'stone' | 'salvage' | 'fish' | 'hunt' | 'craft' | 'make' | 'cook' | 'care' | 'rest'
export type NodeType = 'palm' | 'bush' | 'tree' | 'reed' | 'herb' | 'rock' | 'scrap' | 'fish' | 'spring' | 'boar' | 'drift' | 'vein'
export type RegionId = 'camp' | 'wreck' | 'cocos' | 'spring' | 'jungle' | 'mangrove' | 'mountain' | 'cave' | 'lighthouse' | 'ruins' | 'haven'
export type BuildingId = 'fire' | 'leanto' | 'hut' | 'collector' | 'depot' | 'rack' | 'bench' | 'trap' | 'garden' | 'infirmary' | 'well' | 'hall' | 'fence' | 'watch' | 'beacon'
  | 'mine' | 'smelter' | 'factory' | 'dock' | 'garage' | 'seawall' | 'market'
export type TechId = 'axe' | 'iron' | 'steel' | 'mining' | 'smelting' | 'industry' | 'steam' | 'electric' | 'spear' | 'walls'
  | 'baskets' | 'cart' | 'roads' | 'wagon' | 'truck' | 'raft' | 'sail' | 'steamer' | 'net' | 'traps' | 'aqua'
  | 'pots' | 'wells' | 'irrigation' | 'greenhouse' | 'smoking' | 'farming' | 'herbal' | 'raincoat' | 'medicine' | 'surgery'
  | 'carpentry' | 'reinforce' | 'masonry' | 'quakeproof' | 'highrise' | 'weatherlore' | 'beaconry' | 'seismology' | 'levee' | 'drainage'
  | 'community' | 'council' | 'school'
export type PhaseId = 'landing' | 'rain' | 'dry' | 'typhoon' | 'mild'
export type WeatherId = 'sunny' | 'cloudy' | 'rain' | 'heavy' | 'heat' | 'fog' | 'storm' | 'typhoon'
export type AilmentId = 'injury' | 'fever' | 'poison' | 'cold' | 'heatstroke'
export type ItemId = 'toolbox' | 'chart' | 'lens' | 'seeds' | 'honey' | 'radio' | 'refuge' | 'summit' | 'geophone'
export type Mode = 'sixty' | 'endless'
export type HazardId = 'quake' | 'tsunami' | 'eruption' | 'beasts'

export type Stock = Record<ResId, number>
export type Cost = Partial<Record<ResId, number>>

export interface Ailment { id: AilmentId; sev: number }
export interface MoodMod { label: string; val: number; until: number }
export interface Factor { label: string; val: number }

export type Task =
  | { k: 'idle' }
  | { k: 'goto'; x: number; z: number; then: Task }
  | { k: 'work'; node: number; job: JobId }
  | { k: 'build'; b: number }
  | { k: 'repair'; b: number }
  | { k: 'cook' } | { k: 'smoke'; b: number } | { k: 'tend'; b: number }
  | { k: 'study'; b: number }
  | { k: 'heal'; who: string } | { k: 'comfort' }
  | { k: 'explore'; region: RegionId }
  | { k: 'camp' } // 收工，围着火堆待着
  | { k: 'sleep'; b: number } // b = 住所 id，-1 睡地上
  | { k: 'refuge' }
  | { k: 'pave'; road: number }
  | { k: 'make'; b: number }
  | { k: 'voyage' }

export type Focus = 'auto' | 'fruit' | 'fiber' | 'herb' | 'stone' | 'ore'

export interface Person {
  id: string
  alive: boolean
  joinedDay: number
  diedDay: number
  cause: string
  x: number; z: number; px: number; pz: number // 当前/上一步位置（渲染插值）
  face: number
  job: JobId
  focus: Focus
  nodePin: number // 玩家点名要去的资源点，-1 = 自动
  expedition: RegionId | null
  explored: number // 当前探索进度 0..1
  task: Task
  carry: { res: ResId; n: number } | null
  sat: number; hyd: number; eng: number; hp: number; mor: number
  eaten: number // 今日已摄入饱腹
  diet: Record<'fruit' | 'fish' | 'meat' | 'veg', number> // 近几日饮食构成（滑动平均）
  sleepQ: number // 昨晚睡眠质量（影响今日心情）
  sleptOut: boolean
  slot: number // 睡在第几个铺位；露天时是第几块空地
  ail: Ailment[]
  coma: number // >0 = 昏迷剩余小时
  mods: MoodMod[]
  xp: Record<SkillId, number>
  hours: Record<JobId | 'explore', number> // 各岗位累计工时，用于结局小传
  idleH: number
  watching: boolean
  thought: string; thoughtTone: 'good' | 'bad' | 'plain'; thoughtUntil: number
}

export interface ResNode {
  id: number; type: NodeType; x: number; z: number
  wx: number; wz: number // 干活时站的位置
  region: RegionId
  amt: number; max: number; regen: number
  dead: number // >0：砍倒/采空后等待再生的天数
  well?: number // 由建筑（水井、矿场）生成的取用点，对应建筑 id
}

export interface Building {
  id: number; type: BuildingId; x: number; z: number; rot: number
  lvl: number
  progress: number // 0..1，<1 为施工中。升级时 lvl 先 +1、progress 归零，完工前仍按旧等级工作
  hp: number // 耐久 0..100
  mult: number // 选址系数（产量/舒适度）
  t: number // 通用计时/生长进度
  store: number // 鱼笼存货等
  born: number
}

export interface LogEntry { t: number; text: string; tone: 'good' | 'bad' | 'plain' | 'story' }
export interface DayWeather { id: WeatherId; seen: boolean }
/** 一场灾害。t 是发生的绝对小时；known：0 还没人察觉，1 有预兆，2 测准了日子 */
export interface Doom { id: HazardId; t: number; sev: number; known: 0 | 1 | 2; omen: boolean; prep: Record<string, number> }
/** 灾后清点：每一分减免来自哪里都要写清楚，玩家才知道下次该补什么 */
export interface StrikeReport { id: HazardId; day: number; sev: number; title: string; text: string; factors: { label: string; val: string; good: boolean }[]; losses: string[] }
export interface Road { id: number; to: RegionId; cells: number[]; n: number } // n = 已铺好的格数，从营地往外铺
export type Stance = 'unknown' | 'neutral' | 'ally' | 'foe'
export interface Rival {
  met: boolean; stance: Stance; merged: boolean
  rel: number // 关系 0..100
  pop: number; food: number; might: number; wealth: number; tech: number
  folk: string[] // 还没并入你们的有名有姓的人
  claim: RegionId | null // 对立时被他们占去的地方
  deals: Deal[]; dealDay: number
  won: number; lost: number // 历次较量
  giftDay: number; raidDay: number
}
export interface Deal { give: ResId; gn: number; get: ResId; tn: number; done: boolean }
export interface Voyage { id: string; crew: string[]; stage: 'board' | 'sea'; t0: number; t1: number; lvl: number; dock: number }
export interface PendingEvent { id: string; who: string[]; data: Record<string, number | string> }
export interface GoalState { id: string; done: boolean; day: number }
export interface DayReport {
  day: number
  gained: Partial<Record<ResId, number>>
  used: Partial<Record<ResId, number>>
  spoiled: number
  notes: { text: string; tone: LogEntry['tone'] }[]
}
export interface HistoryPoint { d: number; food: number; water: number; mor: number; hp: number; n: number }

export interface Policies { ration: 0 | 1 | 2; hours: 0 | 1 | 2; fire: 0 | 1; watch: boolean }
export type Difficulty = 'easy' | 'normal' | 'hard'

export interface State {
  v: number
  seed: number
  seedText: string
  rng: number
  difficulty: Difficulty
  t: number // 累计小时，0 = 第 1 天 0 点
  mode: Mode
  traits: string[] // 这座岛的脾气，开局抽定
  charters: string[] // 每次升格时立下的约
  dooms: Doom[]
  strike: Doom | null // 已经临头、等待结算的灾害。表现层播完动画再结算
  lastStrike: StrikeReport | null
  roads: Road[]
  outposts: Partial<Record<RegionId, number>> // 值 = 等级
  finds: Partial<Record<RegionId, string>> // 每处地方藏着什么，每局不同
  rival: Rival
  voyage: Voyage | null
  sailed: Record<string, number> // 各航线跑过几次
  cast: unknown[] // 本局随机生成的人物档案（PersonDef），读档时登记回人物表
  people: Person[]
  reserve: string[] // 没上岛的角色，可能以漂流者身份出现
  stock: Stock
  nodes: ResNode[]
  buildings: Building[]
  nextId: number
  explored: Partial<Record<RegionId, 0 | 1 | 2>>
  items: ItemId[]
  diary: number[]
  policies: Policies
  fireOut: boolean
  tech: TechId[]
  research: { id: TechId; p: number } | null
  plan?: TechId[] // 玩家指定的学习路线，学完一门自动接下一门
  insight: number // 未分配的灵感
  eureka: TechId[]
  counters: Record<string, number>
  weather: DayWeather[] // 按 60 天一轮预生成，无尽模式逐轮往后接；seen 控制玩家可见
  phases: PhaseId[]
  event: PendingEvent | null
  eventLog: Record<string, number>
  lastEventDay: number
  queue: { id: string; day: number; who?: string[] }[]
  flags: Record<string, number>
  goals: GoalState[]
  log: LogEntry[]
  report: DayReport // 今天正在累计的
  lastReport: DayReport | null
  history: HistoryPoint[]
  trail: number[] // 每格被踩踏程度 0..1（稀疏数组会很大，按格存 0..255 整数）
  over: null | 'win' | 'lose'
}

/** 一次探索到底换来了什么：界面用它拼「发现」卡，把立即所得和长久好处分开写 */
export interface Discovery { lv: 1 | 2; by: string; loot: [ResId, number][]; insight: number; item?: ItemId; find?: string; findLoot: [ResId, number][]; more: string; hurt: string }
/** 模拟过程中抛给表现层的一次性事件（音效、飘字、镜头） */
export type Fx =
  | { k: 'gain'; res: ResId; n: number; x: number; z: number }
  | { k: 'pop'; text: string; x: number; z: number; tone: LogEntry['tone'] }
  | { k: 'sound'; id: string }
  | { k: 'built'; b: number } | { k: 'death'; who: string } | { k: 'phase'; id: PhaseId }
  | { k: 'day'; day: number } | { k: 'toast'; text: string; tone: LogEntry['tone'] }
  | { k: 'node'; id: number } | { k: 'explored'; region: RegionId; got?: Discovery } | { k: 'tech'; id: TechId } | { k: 'thunder' }
  | { k: 'goal'; id: string } | { k: 'pause'; why: string }
  | { k: 'strike'; id: HazardId; sev: number } | { k: 'raid'; who: 'beast' | 'folk'; n: number; won: boolean } | { k: 'era'; n: number } | { k: 'sail'; out: boolean }
