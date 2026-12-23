<script setup lang="ts">
import { computed, ref } from 'vue'
import { G, openPanel, openRegion, select, ui } from '../app.ts'
import { advise } from '../core/advisor.ts'
import type { Advice } from '../core/advisor.ts'
import { GOALS } from '../core/data/defs.ts'
import Icon from './Icon.vue'
const open = ref(false)
const tips = computed(() => { const a = advise(G()); return ui.narrow && !open.value ? a.slice(0, 1) : a.slice(0, 5) })
const goals = computed(() => { const g = G(); return GOALS.filter(x => x.phase === g.phaseIdx).map(x => ({ ...x, done: g.s.goals.some(s => s.id === x.id && s.done) })) })
const starter = computed(() => { const g = G(), s = g.s; return [
  { t: '点「排班」，给每个人分派岗位', ok: g.alive().filter(p => p.job !== 'rest' || p.expedition).length >= 4, go: () => openPanel('jobs') },
  { t: '点「建造」，在篝火边立一间草棚', ok: s.buildings.some(b => b.type === 'leanto'), go: () => openPanel('build') },
  { t: '点「手艺」，选一门先琢磨起来', ok: !!s.research || s.tech.length > 0, go: () => openPanel('tech') },
  { t: '点「探索」，派人去北边的清泉谷', ok: g.regionOpen('spring') || g.alive().some(p => p.expedition), go: () => openRegion('spring') },
] })
const showStarter = computed(() => ui.starter && G().day <= 3 && starter.value.some(x => !x.ok))
const act = (a: Advice) => { const k = a.act; if (!k) return; if (k.k === 'person') select({ k: 'person', id: k.id! }, true); else if (k.k === 'map' && k.id) openRegion(k.id as 'spring'); else openPanel(k.k === 'people' ? 'jobs' : k.k === 'policy' ? 'camp' : (k.k as 'build')) }
</script>
<template>
  <aside class="side" :class="{ open }">
    <div v-if="showStarter" class="starter"><header><b>上岸第一天</b><button class="iconb" aria-label="不再提示" @click="ui.starter = false"><Icon n="close" :s="16" /></button></header>
      <button v-for="x in starter" :key="x.t" :class="{ ok: x.ok }" @click="x.go()"><i><Icon v-if="x.ok" n="check" :s="13" /></i>{{ x.t }}</button></div>
    <template v-else>
      <div class="tips"><button v-for="a in tips" :key="a.id" :class="a.tone" @click="act(a)"><Icon :n="a.tone === 'plain' ? 'eye' : 'warn'" :s="17" /><span>{{ a.text }}</span></button>
        <button v-if="ui.narrow" class="morebtn" :aria-expanded="open" aria-label="展开目标与提示" @click="open = !open"><Icon n="down" :s="16" /></button></div>
      <div class="goals" v-if="!ui.narrow || open"><b>这一章的念想</b><p v-for="x in goals" :key="x.id" :class="{ done: x.done }"><i><Icon v-if="x.done" n="check" :s="12" /></i><span>{{ x.text }}<small>{{ x.reward }}</small></span></p></div>
    </template>
  </aside>
</template>
