<script setup lang="ts">
import { computed, ref } from 'vue'
import { G, openBuilding, openCamp, openMap, openPanel, openRegion, openTech, select, ui } from '../app.ts'
import { advise } from '../core/advisor.ts'
import type { Advice } from '../core/advisor.ts'
import { GOALS } from '../core/data/defs.ts'
import { dayWord, HAZARDS, nextDoom, readiness } from '../core/disaster.ts'
import { HAZ_ICON } from './text.ts'
import Icon from './Icon.vue'
const open = ref(false)
const tips = computed(() => { const a = advise(G()).filter(x => x.id !== 'doom'); return ui.narrow && !open.value ? a.slice(0, 1) : a.slice(0, 5) })
const goals = computed(() => { const g = G(); return GOALS.filter(x => x.phase === Math.min(4, g.phaseIdx) || (g.phaseIdx < 4 && x.phase === 4 && g.era >= 1 && (x.id === 'g_era2' || (x.id === 'g_era3' && g.era >= 2)))).map(x => ({ ...x, done: g.s.goals.some(s => s.id === x.id && s.done) })) })
const starter = computed(() => { const g = G(), s = g.s; return [
  { t: '点「排班」，给每个人分派岗位', ok: g.alive().filter(p => p.job !== 'rest' || p.expedition).length >= 4, go: () => openPanel('jobs') },
  { t: '点「建造」，在篝火边立一间草棚', ok: s.buildings.some(b => b.type === 'leanto'), go: () => openPanel('build') },
  { t: '点「手艺」，选一门先琢磨起来', ok: !!s.research || !!s.plan?.length || s.tech.length > 1, go: () => openPanel('tech') },
  { t: '点「地图」，派人去北边的清泉谷', ok: g.regionOpen('spring') || g.alive().some(p => p.expedition), go: () => openRegion('spring') },
] })
const showStarter = computed(() => ui.starter && G().day <= 3 && starter.value.some(x => !x.ok))
const act = (a: Advice) => { const k = a.act; if (!k) return; if (k.k === 'person') select({ k: 'person', id: k.id! }, true); else if (k.k === 'map' && k.id) openRegion(k.id as 'spring'); else if (k.k === 'tech' && k.id) openTech(k.id as 'axe'); else if (k.k === 'cove') openMap('cove'); else if (k.k === 'building') openBuilding(k.id as 'fire'); else if (k.k === 'policy') openCamp('rules'); else openPanel(k.k === 'people' ? 'jobs' : (k.k as 'build')) }
/** 眼下最近的一场灾：单独一块牌子，点开就是防备清单 */
const doom = computed(() => { const g = G(), d = nextDoom(g); if (!d) return null; const l = readiness(g, d.id), left = d.t - g.s.t; return { id: d.id, n: HAZARDS[d.id].name, when: d.known === 2 ? (left < 30 ? `还有 ${Math.max(1, Math.round(left))} 小时` : dayWord(g, d.t)) : `大约${dayWord(g, d.t)}`, ok: l.filter(x => x.ok).length, all: l.length } })
</script>
<template>
  <aside class="side" :class="{ open }">
    <div v-if="showStarter" class="starter"><header><b>上岸第一天</b><button class="iconb" aria-label="不再提示" @click="ui.starter = false"><Icon n="close" :s="16" /></button></header>
      <button v-for="x in starter" :key="x.t" :class="{ ok: x.ok }" @click="x.go()"><i><Icon v-if="x.ok" n="check" :s="13" /></i>{{ x.t }}</button></div>
    <template v-else>
      <button v-if="doom" class="doomb" :class="doom.id" @click="openCamp('guard')"><Icon :n="HAZ_ICON[doom.id]" :s="28" /><span><b>{{ doom.n }}</b>{{ doom.when }}</span><em>防备 {{ doom.ok }}/{{ doom.all }}</em></button>
      <div class="tips"><button v-for="a in tips" :key="a.id" :class="a.tone" @click="act(a)"><Icon :n="a.tone === 'plain' ? 'eye' : 'warn'" :s="17" /><span>{{ a.text }}</span></button>
        <button v-if="ui.narrow" class="morebtn" :aria-expanded="open" aria-label="展开目标与提示" @click="open = !open"><Icon n="down" :s="16" /></button></div>
      <div class="goals" v-if="!ui.narrow || open"><b>{{ G().phaseIdx > 3 ? '长远的念想' : '这一章的念想' }}</b><p v-for="x in goals" :key="x.id" :class="{ done: x.done }"><i><Icon v-if="x.done" n="check" :s="12" /></i><span>{{ x.text }}<small>{{ x.reward }}</small></span></p></div>
    </template>
  </aside>
</template>
