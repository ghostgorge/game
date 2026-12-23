/** 游戏状态的全部类型。State 是纯数据（可 JSON 序列化），逻辑都在函数里。 */
export type ResId = 'water' | 'fruit' | 'fish' | 'meat' | 'veg' | 'meal' | 'ration' | 'wood' | 'fiber' | 'stone' | 'scrap' | 'herb'
export type SkillId = 'gather' | 'wood' | 'fish' | 'craft' | 'cook' | 'care' | 'explore'
export type JobId = 'gather' | 'water' | 'wood' | 'stone' | 'salvage' | 'fish' | 'hunt' | 'craft' | 'cook' | 'care' | 'rest'
export type NodeType = 'palm' | 'bush' | 'tree' | 'reed' | 'herb' | 'rock' | 'scrap' | 'fish' | 'spring' | 'boar' | 'drift'
export type RegionId = 'camp' | 'wreck' | 'cocos' | 'spring' | 'jungle' | 'mangrove' | 'mountain' | 'cave' | 'lighthouse' | 'ruins'
export type BuildingId = 'fire' | 'leanto' | 'hut' | 'collector' | 'depot' | 'rack' | 'bench' | 'trap' | 'garden' | 'infirmary' | 'well' | 'hall' | 'fence' | 'watch' | 'beacon'
export type TechId = 'axe' | 'net' | 'spear' | 'pots' | 'smoking' | 'traps' | 'farming' | 'herbal' | 'carpentry' | 'wells' | 'baskets' | 'iron' | 'weatherlore' | 'community' | 'beaconry' | 'raincoat' | 'reinforce'
export type PhaseId = 'landing' | 'rain' | 'dry' | 'typhoon'
export type WeatherId = 'sunny' | 'cloudy' | 'rain' | 'heavy' | 'heat' | 'fog' | 'storm' | 'typhoon'
export type AilmentId = 'injury' | 'fever' | 'poison' | 'cold' | 'heatstroke'
export type ItemId = 'toolbox' | 'chart' | 'lens' | 'seeds' | 'honey' | 'radio' | 'refuge' | 'summit'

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

export type Focus = 'auto' | 'fruit' | 'fiber' | 'herb'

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
  well?: number // 水井生成的取水点，对应建筑 id
}

export interface Building {
  id: number; type: BuildingId; x: number; z: number; rot: number
  lvl: number
  progress: number // 0..1，<1 为施工中（信标升级时同样回到 <1）
  hp: number // 耐久 0..100
  mult: number // 选址系数（产量/舒适度）
  t: number // 通用计时/生长进度
  store: number // 鱼笼存货等
  born: number
}

export interface LogEntry { t: number; text: string; tone: 'good' | 'bad' | 'plain' | 'story' }
export interface DayWeather { id: WeatherId; seen: boolean }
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
  insight: number // 未分配的灵感
  eureka: TechId[]
  counters: Record<string, number>
  weather: DayWeather[] // 全 60 天预生成，seen 控制玩家可见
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

/** 模拟过程中抛给表现层的一次性事件（音效、飘字、镜头） */
export type Fx =
  | { k: 'gain'; res: ResId; n: number; x: number; z: number }
  | { k: 'pop'; text: string; x: number; z: number; tone: LogEntry['tone'] }
  | { k: 'sound'; id: string }
  | { k: 'built'; b: number } | { k: 'death'; who: string } | { k: 'phase'; id: PhaseId }
  | { k: 'day'; day: number } | { k: 'toast'; text: string; tone: LogEntry['tone'] }
  | { k: 'node'; id: number } | { k: 'explored'; region: RegionId } | { k: 'tech'; id: TechId } | { k: 'thunder' }
  | { k: 'goal'; id: string } | { k: 'pause'; why: string }
