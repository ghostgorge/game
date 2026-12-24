<script setup lang="ts">
import { computed, ref } from 'vue'
import { beginBuild, G, openBuilding, openTech, sail } from '../app.ts'
import { ITEMS, ROUTES, ROUTE_IDS } from '../core/data/regions.ts'
import { RES } from '../core/data/defs.ts'
import { LEVELS } from '../core/data/levels.ts'
import { PEOPLE } from '../core/data/people.ts'
import { boatLevel, routeInfo } from '../core/travel.ts'
import type { ResId } from '../core/types.ts'
import { boatThumb } from '../render/thumbs.ts'
import Face from './Face.vue'
import Icon from './Icon.vue'
import Res from './Res.vue'
const BOAT = ['', '独木舟', '帆船', '汽船']
const g = computed(() => G()), lv = computed(() => boatLevel(G())), pick = ref(''), crew = ref<string[]>([])
const list = computed(() => { const x = G(); return ROUTE_IDS.map(id => { const i = routeInfo(x, id); return { id, ...i, first: !x.s.sailed[id], n: x.s.sailed[id] ?? 0, loot: (Object.entries(ROUTES[id].loot) as [ResId, number][]).map(([r, n]) => ({ r, n: i.yield(n) })) } }) })
const cur = computed(() => list.value.find(x => x.id === pick.value))
const v = computed(() => { const x = G(), w = x.s.voyage; return w ? { r: ROUTES[w.id], who: w.crew, sea: w.stage === 'sea', pct: w.stage === 'sea' ? Math.min(1, (x.s.t - w.t0) / (w.t1 - w.t0)) : 0, left: Math.max(0, Math.ceil(w.t1 - x.s.t)) } : null })
const folk = computed(() => { const x = G(); return x.home().filter(p => p.coma <= 0).map(p => ({ p, bed: x.bedridden(p), l: x.level(p, 'explore') })).sort((a, b) => Number(a.bed) - Number(b.bed) || b.l - a.l) })
const choose = (id: string) => { pick.value = pick.value === id ? '' : id; crew.value = folk.value.filter(f => !f.bed).slice(0, ROUTES[id].crew).map(f => f.p.id) }
const tog = (id: string) => { crew.value = crew.value.includes(id) ? crew.value.filter(x => x !== id) : [...crew.value, id] }
const go = () => { if (sail(pick.value, crew.value)) pick.value = '' }
</script>
<template>
  <div class="pbody">
    <div class="boats"><div v-for="n in 3" :key="n" :class="{ on: lv >= n, now: lv === n }"><img :src="boatThumb(n)" alt="" width="92" height="92"><b>{{ BOAT[n] }}</b><small>{{ lv >= n ? (lv === n ? '正在用' : '已换代') : LEVELS.dock[n - 1].name }}</small></div></div>
    <div v-if="v" class="gsum"><Icon n="boat" :s="30" /><div><b>{{ v.sea ? `船在去${v.r.name}的路上` : `正在登船，去${v.r.name}` }}</b><p>{{ v.who.map(w => PEOPLE[w].name).join('、') }}{{ v.sea ? `，约 ${v.left} 小时后回来` : '，天气好就出发' }}</p><u class="thin"><i :style="{ width: v.pct * 100 + '%' }" /></u></div></div>
    <p v-if="!lv" class="note">岛外还有六个去处，要有船才去得了。<button v-if="!g.has('raft')" class="link" @click="openTech('raft')">先学「独木舟」</button><button v-else-if="g.s.buildings.some(b => b.type === 'dock')" class="link" @click="openBuilding('dock')">码头正在施工</button><button v-else class="link" @click="beginBuild('dock')">去建码头</button></p>
    <article v-for="x in list" :key="x.id" class="route" :class="{ off: !x.ready, on: pick === x.id }">
      <button class="rhead" :disabled="!x.ready || !!v" @click="choose(x.id)"><div><b>{{ x.r.name }}</b><small>{{ x.r.good }}</small></div><span class="rmeta"><em v-if="!x.ready"><Icon n="lock" :s="13" />要{{ BOAT[x.r.boat] }}</em><template v-else><em>{{ Math.round(x.hours) }} 小时</em><em :class="{ bad: x.risk > 0.15 }">风险 {{ Math.round(x.risk * 100) }}%</em></template></span>
        <span class="yl"><template v-for="l in x.loot" :key="l.r"><Res :r="l.r" :s="19" />{{ RES[l.r].name }} {{ l.n }}</template><template v-if="x.r.insight > 5"><Res r="insight" :s="19" />灵感 {{ x.r.insight }}</template><i v-if="x.first && x.r.once?.item">头一回还有「{{ ITEMS[x.r.once.item].name }}」</i></span></button>
      <div v-if="pick === x.id && cur" class="rcrew"><p class="hint">至少 {{ x.r.crew }} 人。带走 {{ crew.length * 3 }} 份水和干粮；人在海上时，岛上少了这几双手。</p>
        <div class="picks"><button v-for="f in folk" :key="f.p.id" :class="{ on: crew.includes(f.p.id) }" :disabled="f.bed" @click="tog(f.p.id)"><Face :id="f.p.id" :s="36" :mood="f.p.mor" /><span>{{ PEOPLE[f.p.id].name }}<small>探索 {{ f.l }}</small></span></button></div>
        <button class="cta" :disabled="crew.length < x.r.crew" @click="go">{{ crew.length < x.r.crew ? `还差 ${x.r.crew - crew.length} 人` : '出海' }}</button></div>
    </article>
  </div>
</template>
