/** 平衡常数。改数值只动这里和 data/defs.ts，然后跑 `npm run balance` 看效果。 */
export const DAYS = 60 // 一轮的天数；无尽模式里船也是每 60 天来一次
export const SHIP_HOUR = 7 // 第 60 天 7:00 船到
export const STEP = 0.02 // 模拟步长（小时）
export const PHASE_LEN = 15

export const T = {
  walk: 18, // 米/小时
  roadK: 1.5, roadStone: 0.42, roadHour: 0.16, // 路上的速度倍率；每格石料；每格工时
  carry: 7,
  satAwake: 2.2, satSleep: 0.9, // 每小时饱腹下降
  hydAwake: 2.65, hydSleep: 1.0,
  eatCap: 48, // 正常口粮每天最多恢复的饱腹
  food: { meal: 20, ration: 18, fruit: 11, fish: 11, meat: 12, veg: 8 } as Record<string, number>,
  drink: 18, fruitHyd: 5,
  engWork: 5.3,
  sleepBase: 3.4, sleepQ: 8.6, // 每小时睡眠恢复 = base + q * quality
  groundQ: 0.28,
  moraleRate: 0.045,
  spoil: { fruit: 0.08, fish: 0.2, meat: 0.17, veg: 0.02, meal: 0.11, ration: 0.004 } as Record<string, number>, // 每日
  cap: { water: 40, food: 60, wood: 70, fiber: 50, stone: 60, scrap: 45, herb: 25, ore: 40, ingot: 40, parts: 30 },
  cookRate: 4.2, cookYield: 1.0, cookWood: 0.12,
  smokeRate: 3, smokeYield: 0.85,
  healRate: 5.5, herbPerSev: 22,
  repair: 14, repairWood: 0.05,
  study: 0.42, melt: 1.5, meltWood: 0.45, make: 0.62, // 每工时：炼掉几份矿、每份矿配几份柴、做几件机件
  insightPassive: 0.07, techCost: 1.7, buildSpeed: 1.1,
  collector: 0.62, dew: 0.05, // 每小时
  trapDay: 2.9, gardenDays: 5, gardenYield: 13,
  fishR: 0.32, // 鱼群日增长率（logistic）
  raidFrom: 6,
  stormDmg: 2.1, typhoonDmg: 3.5,
  exploreTime: 1.95, exploreRisk: 1.5, explorePack: 3, exploreInsight: 0.7,
  strainMood: 1.8, strainHurt: 0.09, strainSleep: 0.03, strainMax: 9, // 连着赶工攒下的劳累，每点的影响
  injury: 1.5, // 工伤总系数
  regen: 0.27, // 不饿不渴时每小时回血
  wear: 1.4, // 建筑每日自然老化
  phaseHarm: [1.1, 1.6, 2.1, 2.5], // 越到后面，岛越不客气
  cycleHarm: 0.35, // 无尽模式每多一轮，伤害系数再加多少
  cycleEat: 0.13, // 每多一轮，人的吃喝多几成：日子好了，嘴也刁了
  cycleWear: 0.1, // 每多一轮，野外产量少几成：岛被用久了会累，最多少三成半
  threat: 0.42, // 夜袭强度每天涨多少
  crowdMood: 3.2, // 每多住一个人掉的心情
}
export const XP_LV = [0, 14, 36, 72, 120, 190]
