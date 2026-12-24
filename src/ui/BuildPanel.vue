<script lang="ts">
import type { BuildCat } from '../core/data/defs.ts'
let last: BuildCat | '全部' = '全部'
</script>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { beginBuild, G, openTech } from '../app.ts'
import { BUILDING_IDS, BUILDINGS, CATS, TECHS } from '../core/data/defs.ts'
import { ATTRS, ERAS, LEVELS } from '../core/data/levels.ts'
import type { AttrId } from '../core/data/levels.ts'
import type { BuildingId } from '../core/types.ts'
import { buildingThumb } from '../render/thumbs.ts'
import Cost from './Cost.vue'
import Head from './Head.vue'
import Icon from './Icon.vue'
import { attrText } from './text.ts'
const cat = ref<BuildCat | '全部'>(last), set = (c: BuildCat | '全部') => { cat.value = c; last = c }
const HIDE: AttrId[] = ['storm', 'quake', 'flood', 'bedQ', 'room', 'cook', 'burn']
const give = (id: BuildingId) => (Object.entries(LEVELS[id][0].v) as [AttrId, number][]).filter(([k, v]) => !HIDE.includes(k) && !(ATTRS[k].fmt === 'x' && v === 1)).slice(0, 2).map(([k, v]) => `${ATTRS[k].name} ${attrText(k, v)}`)
const list = computed(() => { const g = G(); return BUILDING_IDS.filter(id => id !== 'fire').map(id => { const d = BUILDINGS[id], n = g.s.buildings.filter(b => b.type === id).length, cost = g.adj(d.cost), tech = d.tech && !g.has(d.tech) ? d.tech : null
  return { id, d, n, cost, tech, era: !tech && (d.era ?? 0) > g.era ? d.era! : 0, open: g.unlocked(id), full: !!d.max && n >= d.max, pay: g.canPay(cost), give: give(id), lv: LEVELS[id].length } }) })
const shown = computed(() => list.value.filter(x => cat.value === '全部' ? x.open : x.d.cat === cat.value).sort((a, b) => Number(b.open) - Number(a.open) || Number(a.full) - Number(b.full)))
const cnt = computed(() => Object.fromEntries(CATS.map(c => [c, list.value.filter(x => x.d.cat === c && x.open && !x.full && x.pay).length])))
const crew = computed(() => G().alive().some(p => p.job === 'craft' && !p.expedition))
</script>
<template>
  <Head t="建造" :sub="crew ? '' : '还没有工匠，工地不会动'" />
  <div class="ctabs"><button v-for="c in ['全部', ...CATS] as (BuildCat | '全部')[]" :key="c" :class="{ on: cat === c }" @click="set(c)">{{ c === '全部' ? '能盖的' : c }}<i v-if="c !== '全部' && cnt[c]">{{ cnt[c] }}</i></button></div>
  <div class="pbody">
    <div class="bgrid"><button v-for="x in shown" :key="x.id" class="bcard" :class="{ locked: !x.open, poor: x.open && !x.pay, full: x.full }" :disabled="x.full" @click="x.open ? beginBuild(x.id) : x.tech ? openTech(x.tech) : null">
      <img :src="buildingThumb(x.id, 1)" alt="" width="84" height="84">
      <span class="bt"><b>{{ x.d.name }}</b><em v-if="x.n">{{ x.n }}{{ x.d.max ? `/${x.d.max}` : ' 座' }}</em></span>
      <p>{{ x.d.desc }}</p>
      <small v-if="x.give.length" class="gv">{{ x.give.join('，') }}</small>
      <span v-if="x.tech" class="lk2"><Icon n="lock" :s="14" />先学「{{ TECHS[x.tech].name }}」<Icon n="right" :s="13" /></span>
      <span v-else-if="x.era" class="lk2"><Icon n="lock" :s="14" />升格成{{ ERAS[x.era].name }}以后</span>
      <span v-else-if="x.full" class="lk2 ok"><Icon n="check" :s="14" />已经够了{{ x.lv > 1 ? '，可以去升级' : '' }}</span>
      <span v-else class="bc"><Cost :c="x.cost" /><small>{{ x.d.hours }} 工时</small></span>
    </button></div>
    <p v-if="!shown.length" class="hint">这一类现在没有能盖的。</p>
  </div>
</template>
