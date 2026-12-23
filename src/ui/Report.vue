<script setup lang="ts">
import { computed } from 'vue'
import { G, ui } from '../app.ts'
import { FOODS, RES } from '../core/data/defs.ts'
import type { ResId } from '../core/types.ts'
import Icon from './Icon.vue'
import { num } from './text.ts'
const r = computed(() => { const x = G().s.lastReport; if (!x) return null
  const sum = (o: Partial<Record<ResId, number>>) => FOODS.filter(f => f !== 'meal').reduce((a, f) => a + (o[f] ?? 0), 0)
  const eaten = FOODS.reduce((a, f) => a + (x.used[f] ?? 0), 0)
  return { day: x.day, food: sum(x.gained), eaten, water: [x.gained.water ?? 0, x.used.water ?? 0], wood: [x.gained.wood ?? 0, x.used.wood ?? 0], spoiled: x.spoiled, notes: x.notes.filter(n => n.tone !== 'story').slice(-3) } })
</script>
<template>
  <button v-if="r" class="report" aria-label="关闭昨日小结" @click="ui.report = false">
    <b>第 {{ r.day }} 天过去了</b>
    <span><Icon n="meal" :s="16" />找到 {{ num(r.food) }}，吃掉 {{ num(r.eaten) }}<template v-if="r.spoiled > 0.5">，烂掉 {{ num(r.spoiled) }}</template></span>
    <span><Icon n="water" :s="16" />打回 {{ num(r.water[0]) }}，喝掉 {{ num(r.water[1]) }}</span>
    <span><Icon n="wood" :s="16" />{{ RES.wood.name }} +{{ num(r.wood[0]) }}，−{{ num(r.wood[1]) }}</span>
    <em v-for="n in r.notes" :key="n.text" :class="n.tone">{{ n.text }}</em>
  </button>
</template>
