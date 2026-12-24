<script setup lang="ts">
import { computed, ref } from 'vue'
import { G, openPanel, setOverlay, ui } from '../app.ts'
import type { PanelId } from '../app.ts'
import { REGION_IDS } from '../core/data/regions.ts'
import { TECH_IDS } from '../core/data/defs.ts'
import Icon from './Icon.vue'
const layers = ref(false)
const items = computed(() => { const g = G(); return [
  ['jobs', '排班', 'J', g.alive().some(p => p.job === 'rest' && p.eng > 70 && !p.expedition)], ['build', '建造', 'B', false], ['tech', '手艺', 'T', !g.s.research && g.s.tech.length < TECH_IDS.length],
  ['map', '地图', 'M', !g.alive().some(p => p.expedition) && REGION_IDS.some(r => g.canExplore(r) === 1)], ['camp', '营地', 'C', g.s.dooms.some(d => d.known > 0)], ['log', '日志', 'L', false],
] as [PanelId, string, string, boolean][] })
const OV = [['soil', '土壤', '越绿越肥'], ['lee', '背风', '越蓝越能躲风'], ['trail', '人流', '越红走得越多'], ['region', '分区', '十一处地方的边界']] as const
</script>
<template>
  <nav class="dock" aria-label="主菜单">
    <button v-for="[id, n, key, dot] in items" :key="id" :class="{ on: ui.panel === id }" :title="`${n}（${key}）`" @click="openPanel(id)"><Icon :n="id" :s="24" /><span>{{ n }}</span><i v-if="dot" class="dot" /></button>
    <button :class="{ on: layers || ui.overlay !== 'none' }" title="信息视图" @click="layers = !layers"><Icon n="layers" :s="24" /><span>视图</span></button>
    <div v-if="layers" class="layers"><button v-for="[id, n, d] in OV" :key="id" :class="{ on: ui.overlay === id }" @click="setOverlay(id)"><b>{{ n }}</b><small>{{ d }}</small></button></div>
  </nav>
</template>
