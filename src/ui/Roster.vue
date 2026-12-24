<script setup lang="ts">
import { computed } from 'vue'
import { G, select, ui } from '../app.ts'
import { JOBS } from '../core/data/defs.ts'
import { PEOPLE } from '../core/data/people.ts'
import { REGIONS } from '../core/data/regions.ts'
import Face from './Face.vue'
import Icon from './Icon.vue'
import { ailText, jobIcon, tone } from './text.ts'
const list = computed(() => { const g = G(); return g.s.people.filter(p => p.alive).map(p => {
  const flag = p.coma > 0 ? '昏迷' : p.ail.length && g.sick(p) > 12 ? ailText(p) : p.sat < 18 ? '挨饿' : p.hyd < 20 ? '缺水' : p.eng < 12 ? '累垮了' : p.hp < 32 ? '虚弱' : p.mor < 25 ? '崩溃边缘' : ''
  return { p, flag, job: g.s.voyage?.crew.includes(p.id) ? '出海' : p.expedition ? REGIONS[p.expedition].name : JOBS[p.job].name, icon: g.s.voyage?.crew.includes(p.id) ? 'boat' : p.expedition ? 'explore' : jobIcon(p.job) }
}) })
/** 人多了就换成紧凑的两列，名册不至于盖住半个岛 */
const many = computed(() => list.value.length > 9)
const BARS = [['sat', '饱腹'], ['hyd', '水分'], ['eng', '体力'], ['hp', '健康'], ['mor', '心情']] as const
</script>
<template>
  <nav class="roster" :class="{ hush: ui.panel || ui.sel || ui.place, many }" aria-label="幸存者">
    <button v-for="x in list" :key="x.p.id" :class="{ on: ui.sel?.k === 'person' && ui.sel.id === x.p.id, crit: x.p.coma > 0 || x.p.hp < 32 }" @click="select({ k: 'person', id: x.p.id }, true)">
      <Face :id="x.p.id" :s="many ? 34 : 42" :mood="x.p.mor" />
      <span class="who"><b>{{ PEOPLE[x.p.id].name }}</b><em><Icon :n="x.icon" :s="14" />{{ x.job }}</em></span>
      <span class="mini"><i v-for="[k, n] in BARS" :key="k" :class="tone(x.p[k])" :title="`${n} ${Math.round(x.p[k])}`"><u :style="{ height: x.p[k] + '%' }" /></i></span>
      <span v-if="x.flag" class="flag">{{ x.flag }}</span>
    </button>
  </nav>
</template>
