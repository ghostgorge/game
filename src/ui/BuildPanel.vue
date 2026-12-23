<script setup lang="ts">
import { computed } from 'vue'
import { beginBuild, G, openPanel } from '../app.ts'
import { BUILDING_IDS, BUILDINGS, TECHS } from '../core/data/defs.ts'
import Cost from './Cost.vue'
import Head from './Head.vue'
import Icon from './Icon.vue'
const list = computed(() => { const g = G(); return BUILDING_IDS.map(id => { const d = BUILDINGS[id], n = g.s.buildings.filter(b => b.type === id).length; return { id, d, n, open: g.unlocked(id), full: !!d.max && n >= d.max, pay: g.canPay(d.cost) } }).sort((a, b) => Number(b.open) - Number(a.open)) })
const crew = computed(() => { const g = G(); return g.alive().some(p => p.job === 'craft' && !p.expedition) })
</script>
<template>
  <Head t="建造" />
  <div class="pbody">
    <p v-if="!crew" class="note">现在没有工匠。工地立起来以后，要有人担任「工匠」才会动工。</p>
    <div class="blist"><button v-for="x in list" :key="x.id" :class="{ locked: !x.open, poor: x.open && (!x.pay || x.full) }" :disabled="x.full" @click="x.open ? beginBuild(x.id) : openPanel('tech')">
      <span class="bh"><b>{{ x.d.name }}</b><em v-if="x.n">已有 {{ x.n }}{{ x.d.max ? `/${x.d.max}` : '' }}</em><i v-if="!x.open"><Icon n="lock" :s="14" />要先掌握「{{ TECHS[x.d.tech!].name }}」</i></span>
      <p>{{ x.d.desc }}</p><Cost :c="x.d.cost" /><small class="hrs">约 {{ x.d.hours }} 工时</small>
    </button></div>
  </div>
</template>
