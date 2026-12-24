<script setup lang="ts">
import { computed } from 'vue'
import { closeEra, ERAS, G, ui } from '../app.ts'
import { BUILDING_IDS, BUILDINGS } from '../core/data/defs.ts'
import { attr, LEVELS } from '../core/data/levels.ts'
import type { BuildingId } from '../core/types.ts'
import { postMax } from '../core/travel.ts'
import { buildingThumb } from '../render/thumbs.ts'
const n = computed(() => ui.era)
/** 新时代打开了哪些升级：手里已经有的排前面 */
const news = computed(() => { const g = G(), o: { t: BuildingId; l: number; n: string; mine: boolean }[] = []
  for (const t of BUILDING_IDS) { if (t === 'fire') continue; if (BUILDINGS[t].era === n.value) o.push({ t, l: 1, n: BUILDINGS[t].name, mine: false }); LEVELS[t].forEach((l, i) => { if (i && l.era === n.value) o.push({ t, l: i + 1, n: l.name, mine: g.best(t) >= i }) }) }
  return o.sort((a, b) => Number(b.mine) - Number(a.mine)).slice(0, 8) })
</script>
<template>
  <div class="veil eraup"><article role="dialog" aria-modal="true" :aria-label="`成了${ERAS[n].name}`">
    <span class="no">第 {{ G().day }} 天</span>
    <div class="evs"><img :src="buildingThumb('fire', n)" alt="" width="120" height="120"><img class="to" :src="buildingThumb('fire', n + 1, 256)" alt="" width="200" height="200"></div>
    <h2>{{ ERAS[n].name }}</h2><em>{{ ERAS[n].line }}</em>
    <ul class="eg"><li>住得下 {{ attr('fire', n + 1, 'room') }} 人</li><li>据点最多 {{ postMax(G()) }} 处</li><li>存量上限 +15</li><li>可以立一条新的约</li></ul>
    <h3>现在能升级、能建造</h3>
    <div class="enew"><span v-for="x in news" :key="x.t + x.l"><img :src="buildingThumb(x.t, x.l, 128)" alt="" width="72" height="72"><small>{{ x.n }}</small></span></div>
    <button class="big" @click="closeEra">继续往前</button>
  </article></div>
</template>
