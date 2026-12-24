<script setup lang="ts">
import { computed } from 'vue'
import { closeTally, G, openCamp, ui } from '../app.ts'
import { HAZARDS, readiness } from '../core/disaster.ts'
import Art from './Art.vue'
import Icon from './Icon.vue'
/** 灾后清点：每一分减免写清来历，再告诉玩家下次可以补什么 */
const r = computed(() => ui.tally!)
const ART = { quake: 'quake', tsunami: 'wave', eruption: 'volcano', beasts: 'beast' } as const
const next = computed(() => readiness(G(), r.value.id).filter(x => !x.ok).slice(0, 2))
const plan = () => { closeTally(); openCamp('guard') }
</script>
<template>
  <div class="veil"><article class="event" role="dialog" aria-modal="true" :aria-label="r.title">
    <Art :k="ART[r.id]" />
    <div class="ebody"><h2>{{ r.title }}</h2>
      <p v-for="(t, i) in r.text.split('\n')" :key="i">{{ t }}</p>
      <div class="lossrow"><span v-for="l in r.losses" :key="l" :class="{ fine: l.startsWith('几乎') }">{{ l }}</span></div>
      <ul v-if="r.factors.length" class="facs"><li v-for="f in r.factors" :key="f.label" :class="{ ok: f.good }"><Icon :n="f.good ? 'shield' : 'warn'" :s="16" />{{ f.label }}<b>{{ f.val }}</b></li></ul>
      <p v-if="next.length" class="nexttip">下次{{ HAZARDS[r.id].name }}以前，可以先准备：{{ next.map(n => n.label).join('、') }}。</p>
      <div class="row"><button class="cta" @click="closeTally">清点完了</button><button v-if="next.length" class="plain" @click="plan">去看防备</button></div>
    </div>
  </article></div>
</template>
