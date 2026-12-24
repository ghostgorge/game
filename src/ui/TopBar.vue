<script setup lang="ts">
import { computed, ref } from 'vue'
import { G, DAYS, openBuilding, openPanel, setSpeed, togglePause, toggleMusic, toggleMute, toTitle, ui } from '../app.ts'
import { FOODS, JOBS, PHASES, RES, TECHS, WEATHER } from '../core/data/defs.ts'
import { ERAS, maxLevel } from '../core/data/levels.ts'
import { HAZARDS } from '../core/disaster.ts'
import { PHASE_LEN } from '../core/config.ts'
import type { HazardId, JobId, ResId } from '../core/types.ts'
import Icon from './Icon.vue'
import Res, { HUE } from './Res.vue'
import { clock, days, HAZ_ICON, num } from './text.ts'
const g = computed(() => G()), menu = ref(false), open = ref<ResId | 'food' | null>(null)
// 无尽模式的天气与季节逐轮往后接，时间轴只画眼下这六十天
const base = computed(() => G().cycle * DAYS)
const ticks = computed(() => { const x = G(), b = base.value, doom = new Map<number, HazardId>(); for (const d of x.s.dooms) if (d.known === 2) doom.set(Math.floor(d.t / 24) + 1, d.id)
  return x.s.weather.slice(b, b + DAYS).map((w, i) => { const d = b + i + 1; return { d, w: w.seen || d <= x.day ? w.id : null, past: d < x.day, now: d === x.day, bad: w.seen && (w.id === 'storm' || w.id === 'typhoon'), doom: doom.get(d) } }) })
const seasons = computed(() => { const x = G(), k = x.cycle * 4; return x.s.phases.slice(k, k + 4).map((p, i) => ({ p, i, cur: k + i === x.phaseIdx, known: k + i <= x.phaseIdx || x.item('chart') })) })
const next = computed(() => { const x = G(), i = x.day - base.value; return ticks.value.slice(i, i + 6).filter(t => t.w || t.doom) })
const dayPct = computed(() => ((G().dayInCycle - 1 + G().hour / 24) / DAYS) * 100)

const EXTRA: ResId[] = ['scrap', 'herb', 'ore', 'ingot', 'parts']
const seen = new Set<ResId>(); let island = ''
/** 按需出现：没见过的东西不占地方，见过一次就一直留着 */
const stock = computed(() => { const x = G()
  if (island !== x.s.seedText) { island = x.s.seedText; seen.clear() }
  for (const r of EXTRA) if (!seen.has(r) && (x.s.stock[r] >= 0.5 || (x.s.counters['got_' + r] ?? 0) > 0)) seen.add(r)
  return (['wood', 'fiber', 'stone', ...EXTRA.filter(r => seen.has(r))] as ResId[]).map(r => { const n = x.s.stock[r], cap = x.capOf(r); return { r, n, cap, pct: Math.min(100, (n / cap) * 100), full: n >= cap - 0.5, low: (r === 'wood' && n < 5) || (r === 'ore' && n < 3 && x.built('smelter').length > 0) } }) })
const foods = computed(() => { const x = G(); return FOODS.map(r => ({ r, n: x.s.stock[r] })) })
const lvl = (d: number) => (d < 1 ? 'bad' : d < 2 ? 'warn' : '')
const WAY: Record<string, [JobId[], string]> = {
  water: [['water'], '每人每天喝 3 份左右。雨天、水井、集雨器都会添水'], wood: [['wood'], '烧火、盖房子都要。火一灭，夜里就难熬'], fiber: [['gather'], '绳子、顶棚和渔网。芦苇和椰树最多'],
  stone: [['stone'], '砖石建筑和铺路的底子。黑石山最多'], scrap: [['salvage'], '拆沉船和旧灯塔来，拆完就没有'], herb: [['gather'], '治病要用。泉水边和密林里有'],
  ore: [['stone'], '学会「石镐与采矿」以后，从矿脉和矿场挖'], ingot: [['make'], '「工人」在高炉里用矿石和木材炼'], parts: [['make'], '「工人」在工厂里用铁锭造'], food: [['gather', 'fish', 'hunt', 'cook'], '鲜鱼一天坏两成，野果慢些；熟食顶饱，干粮不会坏'],
}
const info = computed(() => { const k = open.value; if (!k) return null; const x = G(), y = x.s.lastReport, keys = k === 'food' ? FOODS : [k], sum = (o?: Partial<Record<ResId, number>>) => keys.reduce((a, r) => a + (o?.[r] ?? 0), 0)
  return { k, name: k === 'food' ? '食物' : RES[k].name, cap: k === 'food' ? 0 : x.capOf(k), n: k === 'food' ? x.foodTotal() : x.s.stock[k], in: y ? sum(y.gained) : null, out: y ? sum(y.used) : 0, jobs: WAY[k][0].map(j => ({ n: JOBS[j].name, c: x.alive().filter(p => p.job === j && !p.expedition).length })), tip: WAY[k][1] } })
const tog = (k: ResId | 'food') => { open.value = open.value === k ? null : k }
const era = computed(() => { const x = G(), f = x.s.buildings.find(b => b.type === 'fire'), need = x.eraNeeds(); return { n: ERAS[x.era].name, ok: need.filter(q => q.ok).length, all: need.length, ready: !!f && f.progress >= 1 && f.lvl < maxLevel('fire') && x.upgradeWhy(f) === null, work: !!f && f.progress < 1 } })
const study = computed(() => { const x = G(), r = x.s.research; return r ? { n: TECHS[r.id].name, pct: Math.min(100, (r.p / x.techNeed(r.id)) * 100) } : null })
</script>
<template>
  <header class="top">
    <div class="when">
      <b>第 {{ g.day }} 天</b><span class="clk">{{ clock(g.hour) }}</span>
      <button class="erab" :class="{ ready: era.ready }" :title="era.all ? `升格条件 ${era.ok}/${era.all}` : '已经是最后一阶'" @click="openBuilding('fire')"><Icon :n="g.era >= 2 ? 't_floors' : g.era ? 'cove' : 'camp'" :s="16" /><b>{{ ERAS[g.era].name }}</b><span v-if="era.ready">可升格</span><span v-else-if="era.work">升格中</span><span v-else-if="era.all" class="pips"><i v-for="n in era.all" :key="n" :class="{ on: n <= era.ok }" /></span></button>
      <span class="wx" :title="g.wx.hint"><Icon :n="g.weatherId" :s="18" /><i>{{ g.wx.name }}</i></span>
    </div>
    <div class="tally" role="img" :aria-label="`第 ${g.day} 天，${PHASES[g.phase].name}`">
      <em v-if="g.s.mode === 'endless'" class="round">第 {{ g.cycle + 1 }} 轮</em>
      <div v-for="s in seasons" :key="s.i" class="ph" :class="[s.p, { cur: s.cur }]">
        <span>{{ s.known ? PHASES[s.p].name : '？' }}</span>
        <i v-for="t in ticks.slice(s.i * PHASE_LEN, (s.i + 1) * PHASE_LEN)" :key="t.d" :class="{ past: t.past, now: t.now, bad: t.bad || t.doom, seen: !!t.w }" :title="`第 ${t.d} 天${t.w ? '：' + WEATHER[t.w].name : ''}${t.doom ? '，' + HAZARDS[t.doom].name : ''}`"><Icon v-if="t.doom && !t.past" :n="HAZ_ICON[t.doom]" :s="15" /></i>
      </div>
      <u :style="{ left: dayPct + '%' }" />
      <Icon n="ship" :s="20" class="goal" />
    </div>
    <div class="fore" aria-label="天气预报"><span v-for="t in next" :key="t.d" :class="{ bad: t.bad || t.doom }" :title="`第 ${t.d} 天 ${t.w ? WEATHER[t.w].name + '：' + WEATHER[t.w].hint : ''}${t.doom ? ' ' + HAZARDS[t.doom].name : ''}`"><Icon :n="t.doom ? HAZ_ICON[t.doom] : t.w!" :s="18" /><small>{{ t.d - g.day === 1 ? '明' : t.d - g.day === 2 ? '后' : '+' + (t.d - g.day) }}</small></span></div>
    <div class="speed">
      <button :class="{ on: ui.paused }" :aria-label="ui.paused ? '继续' : '暂停'" :title="'空格键暂停'" @click="togglePause"><Icon :n="ui.paused ? 'play' : 'pause'" :s="18" /></button>
      <button v-for="n in [1, 2, 4]" :key="n" :class="['sp', { on: !ui.paused && ui.speed === n, cur: ui.speed === n }]" :aria-label="`${n} 倍速`" @click="setSpeed(ui.narrow && !ui.paused && ui.speed === n ? (n % 4 ? n * 2 : 1) : n)">{{ n }}×</button>
      <button aria-label="菜单" :class="{ on: menu }" @click="menu = !menu"><Icon n="more" :s="18" /></button>
    </div>
    <div v-if="menu" class="menu" @click="menu = false">
      <button @click="toggleMute"><Icon :n="ui.muted ? 'mute' : 'sound'" />{{ ui.muted ? '打开声音' : '关闭声音' }}</button>
      <button @click="toggleMusic"><Icon n="music" />{{ ui.music ? '关闭音乐' : '打开音乐' }}</button>
      <button @click="ui.help = true"><Icon n="help" />玩法与快捷键</button>
      <button @click="toTitle"><Icon n="home" />存档并回到标题</button>
      <small>每天清晨自动存档。{{ g.s.mode === 'endless' ? '无尽模式' : '六十日' }}，岛的种子：{{ g.s.seedText }}</small>
    </div>
  </header>
  <div class="res">
    <button class="vital" :class="[lvl(g.waterDays()), { on: open === 'water' }]" style="--h: #35b6e6" @click="tog('water')"><Res r="water" :s="30" /><span><b>{{ num(g.s.stock.water) }}</b><small>淡水<i>够 {{ days(g.waterDays()) }} 天</i></small></span></button>
    <button class="vital" :class="[lvl(g.foodDays()), { on: open === 'food' }]" style="--h: #f0b13e" @click="tog('food')"><Res r="meal" :s="30" /><span><b>{{ num(g.foodTotal()) }}</b><small>食物<i>够 {{ days(g.foodDays()) }} 天</i></small></span></button>
    <button v-for="x in stock" :key="x.r" class="stk" :class="{ full: x.full, low: x.low, on: open === x.r }" :style="{ '--h': HUE[x.r] }" :aria-label="`${RES[x.r].name} ${num(x.n)}，上限 ${x.cap}`" @click="tog(x.r)"><Res :r="x.r" :s="26" /><span><b>{{ num(x.n) }}</b><small>{{ RES[x.r].name }}</small></span><u><i :style="{ width: x.pct + '%' }" /></u></button>
    <button class="stk ins" :class="{ low: !study && g.day >= 2 }" style="--h: #ffd35c" aria-label="手艺进度" @click="openPanel('tech')"><Res r="insight" :s="26" /><span><b>{{ study ? Math.floor(study.pct) + '%' : num(g.s.insight) }}</b><small>{{ study ? study.n : '选手艺' }}</small></span><u><i :style="{ width: (study?.pct ?? 0) + '%' }" /></u></button>
  </div>
  <div v-if="info" class="larder" @click="open = null">
    <h3><Res :r="info.k === 'food' ? 'meal' : info.k" :s="26" />{{ info.name }}<b>{{ num(info.n) }}<small v-if="info.cap"> / {{ info.cap }}</small></b></h3>
    <div v-if="info.k === 'food'" class="fl"><p v-for="f in foods" :key="f.r" :class="{ nil: f.n < 0.05 }"><Res :r="f.r" :s="22" />{{ RES[f.r].name }}<b>{{ num(f.n) }}</b></p></div>
    <p v-if="info.in !== null" class="io"><span class="up">昨天 +{{ num(info.in) }}</span><span class="dn">−{{ num(info.out) }}</span></p>
    <p class="who2">{{ info.jobs.map(j => `${j.n} ${j.c} 人`).join('，') }}</p><small>{{ info.tip }}</small>
  </div>
  <div v-if="(ui.paused || ui.place) && !g.s.event && !ui.chapter && !ui.outcome && !ui.show && !ui.tally && !ui.found && !ui.era && !(ui.narrow && (ui.panel || ui.sel))" class="frozen">{{ ui.place ? '时间停着，慢慢选地方' : '已暂停' }}</div>
</template>
