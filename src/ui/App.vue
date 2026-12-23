<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { boot, G, skipEnding, ui } from '../app.ts'
import Title from './Title.vue'
import Setup from './Setup.vue'
import TopBar from './TopBar.vue'
import Roster from './Roster.vue'
import Side from './Side.vue'
import Dock from './Dock.vue'
import PlaceBar from './PlaceBar.vue'
import EventCard from './EventCard.vue'
import Chapter from './Chapter.vue'
import Report from './Report.vue'
import Help from './Help.vue'
import Result from './Result.vue'
import PersonPanel from './PersonPanel.vue'
import BuildingPanel from './BuildingPanel.vue'
import NodePanel from './NodePanel.vue'
import JobsPanel from './JobsPanel.vue'
import BuildPanel from './BuildPanel.vue'
import TechPanel from './TechPanel.vue'
import MapPanel from './MapPanel.vue'
import CampPanel from './CampPanel.vue'
import LogPanel from './LogPanel.vue'

const canvas = ref<HTMLCanvasElement>(), labels = ref<HTMLElement>()
const ready = ref(false), failed = ref('')
onMounted(() => {
  try { boot(canvas.value!, labels.value!); ready.value = true } catch (e) { failed.value = String((e as Error).message ?? e) }
})
const PANELS = { jobs: JobsPanel, build: BuildPanel, tech: TechPanel, map: MapPanel, camp: CampPanel, log: LogPanel }
const panel = computed(() => (ui.sel ? { person: PersonPanel, building: BuildingPanel, node: NodePanel }[ui.sel.k] : ui.panel ? PANELS[ui.panel] : null))
const wide = computed(() => !ui.sel && (ui.panel === 'jobs' || ui.panel === 'tech' || ui.panel === 'map'))
const playing = computed(() => ui.mode === 'play' && ready.value)
</script>
<template>
  <div class="stage" :class="{ dimmed: ui.mode === 'result' }"><canvas ref="canvas" aria-label="荒岛三维场景" /><div ref="labels" class="labels" /></div>
  <div v-if="failed" class="fatal"><h2>三维画面没能启动</h2><p>这个游戏需要 WebGL。请打开浏览器的硬件加速，或换一个新一点的浏览器再试。</p><small>{{ failed }}</small></div>
  <template v-if="ready">
    <Title v-if="ui.mode === 'title'" />
    <Setup v-if="ui.mode === 'setup'" />
    <template v-if="playing">
      <TopBar />
      <Roster />
      <Side v-if="!panel && !ui.place" />
      <section v-if="panel && !ui.place" class="panel" :class="{ wide, atlas: !ui.sel && ui.panel === 'map' }" :key="ui.sel ? ui.sel.k + ui.sel.id : ui.panel"><component :is="panel" /></section>
      <Dock v-if="!ui.place" />
      <PlaceBar v-else />
      <Report v-if="ui.report && !G().s.event && !ui.chapter" />
      <div class="toasts" aria-live="polite"><TransitionGroup name="toast"><p v-for="t in ui.toasts" :key="t.id" :class="t.tone">{{ t.text }}</p></TransitionGroup></div>
      <Chapter v-if="ui.chapter" />
      <EventCard v-else-if="G().s.event || ui.outcome" />
      <Help v-if="ui.help" />
    </template>
    <div v-if="ui.mode === 'ending'" class="cinema"><p :key="ui.caption">{{ ui.caption }}</p><button class="ghost" @click="skipEnding">跳过</button></div>
    <Result v-if="ui.mode === 'result'" />
  </template>
</template>
