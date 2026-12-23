<script setup lang="ts">
import { computed, ref } from 'vue'
import { G, DAYS, setSpeed, togglePause, toggleMusic, toggleMute, toTitle, ui } from '../app.ts'
import { FOODS, PHASES, RES, WEATHER } from '../core/data/defs.ts'
import { PHASE_LEN } from '../core/config.ts'
import type { ResId } from '../core/types.ts'
import Icon from './Icon.vue'
import { clock, days, num } from './text.ts'
const g = computed(() => G()), menu = ref(false), larder = ref(false)
const ticks = computed(() => { const x = G(); return x.s.weather.map((w, i) => ({ d: i + 1, w: w.seen || i + 1 <= x.day ? w.id : null, past: i + 1 < x.day, now: i + 1 === x.day, bad: w.seen && (w.id === 'storm' || w.id === 'typhoon') })) })
const next = computed(() => { const x = G(); return ticks.value.slice(x.day, x.day + 6).filter(t => t.w) })
const dayPct = computed(() => { const x = G(); return ((x.day - 1 + x.hour / 24) / DAYS) * 100 })
const stock = computed(() => { const x = G(); return (['wood', 'fiber', 'stone', 'scrap', 'herb'] as ResId[]).map(r => ({ r, n: x.s.stock[r], full: x.s.stock[r] >= x.capOf(r) - 0.5, cap: x.capOf(r) })) })
const foods = computed(() => { const x = G(); return FOODS.map(r => ({ r, n: x.s.stock[r] })) })
const lvl = (d: number) => (d < 1 ? 'bad' : d < 2 ? 'warn' : '')
</script>
<template>
  <header class="top">
    <div class="when">
      <b>第 {{ g.day }} 天</b><span class="clk">{{ clock(g.hour) }}</span>
      <span class="wx" :title="g.wx.hint"><Icon :n="g.weatherId" :s="18" />{{ g.wx.name }}</span>
    </div>
    <div class="tally" role="img" :aria-label="`第 ${g.day} 天，共 60 天，${PHASES[g.phase].name}`">
      <div v-for="(p, i) in g.s.phases" :key="p" class="ph" :class="[p, { cur: i === g.phaseIdx }]">
        <span v-if="i <= g.phaseIdx || g.item('chart')">{{ PHASES[p].name }}</span><span v-else>？</span>
        <i v-for="t in ticks.slice(i * PHASE_LEN, (i + 1) * PHASE_LEN)" :key="t.d" :class="{ past: t.past, now: t.now, bad: t.bad, seen: !!t.w }" :title="`第 ${t.d} 天${t.w ? '：' + WEATHER[t.w].name : ''}`" />
      </div>
      <em :style="{ left: dayPct + '%' }" />
      <Icon n="ship" :s="20" class="goal" />
    </div>
    <div class="fore" aria-label="天气预报"><span v-for="t in next" :key="t.d" :class="{ bad: t.bad }" :title="`第 ${t.d} 天 ${WEATHER[t.w!].name}：${WEATHER[t.w!].hint}`"><Icon :n="t.w!" :s="17" /><small>{{ t.d - g.day === 1 ? '明' : t.d - g.day === 2 ? '后' : '+' + (t.d - g.day) }}</small></span></div>
    <div class="speed">
      <button :class="{ on: ui.paused }" :aria-label="ui.paused ? '继续' : '暂停'" :title="'空格键暂停'" @click="togglePause"><Icon :n="ui.paused ? 'play' : 'pause'" :s="18" /></button>
      <button v-for="n in [1, 2, 4]" :key="n" :class="{ on: !ui.paused && ui.speed === n }" :aria-label="`${n} 倍速`" @click="setSpeed(n)">{{ n }}×</button>
      <button aria-label="菜单" :class="{ on: menu }" @click="menu = !menu"><Icon n="more" :s="18" /></button>
    </div>
    <div v-if="menu" class="menu" @click="menu = false">
      <button @click="toggleMute"><Icon :n="ui.muted ? 'mute' : 'sound'" />{{ ui.muted ? '打开声音' : '关闭声音' }}</button>
      <button @click="toggleMusic"><Icon n="music" />{{ ui.music ? '关闭音乐' : '打开音乐' }}</button>
      <button @click="ui.help = true"><Icon n="help" />玩法与快捷键</button>
      <button @click="toTitle"><Icon n="home" />存档并回到标题</button>
      <small>每天清晨自动存档。岛的种子：{{ g.s.seedText }}</small>
    </div>
  </header>
  <div class="res">
    <div class="vital" :class="lvl(g.waterDays())" :title="`淡水 ${num(g.s.stock.water)} / ${g.capOf('water')}`"><Icon n="water" /><b>{{ num(g.s.stock.water) }}</b><small><i>够 </i>{{ days(g.waterDays()) }} 天</small></div>
    <button class="vital" :class="lvl(g.foodDays())" aria-label="食物明细" @click="larder = !larder"><Icon n="meal" /><b>{{ num(g.foodTotal()) }}</b><small><i>够 </i>{{ days(g.foodDays()) }} 天</small><Icon n="down" :s="13" class="car" /></button>
    <span v-for="x in stock" :key="x.r" :class="{ full: x.full, low: x.r === 'wood' && x.n < 5 }" :title="`${RES[x.r].name} ${num(x.n)} / ${x.cap}`"><Icon :n="x.r" :s="18" /><b>{{ num(x.n) }}</b></span>
    <div v-if="larder" class="larder" @click="larder = false"><p v-for="f in foods" :key="f.r" :class="{ nil: f.n < 0.05 }"><Icon :n="f.r" :s="18" />{{ RES[f.r].name }}<b>{{ num(f.n) }}</b></p><small>鲜鱼一天坏两成，野果坏得慢些；熟食顶饱，干粮不会坏。</small></div>
  </div>
  <div v-if="(ui.paused || ui.place) && !g.s.event && !ui.chapter && !ui.outcome && !(ui.narrow && (ui.panel || ui.sel))" class="frozen">{{ ui.place ? '时间停着，慢慢选地方' : '已暂停' }}</div>
</template>
