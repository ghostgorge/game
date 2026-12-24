<script setup lang="ts">
import { computed } from 'vue'
import { closeFound, G, openRegion, post, ui } from '../app.ts'
import { RES } from '../core/data/defs.ts'
import { FINDS, ITEMS, REGIONS } from '../core/data/regions.ts'
import { PEOPLE } from '../core/data/people.ts'
import { POST_COST, postMax, postYield } from '../core/travel.ts'
import type { RegionId } from '../core/types.ts'
import Art from './Art.vue'
import Cost from './Cost.vue'
import Face from './Face.vue'
import Icon from './Icon.vue'
import Res from './Res.vue'
const ART: Partial<Record<RegionId, string>> = { wreck: 'sea', cocos: 'sea', spring: 'jungle', jungle: 'jungle', mangrove: 'jungle', mountain: 'ore', cave: 'ore', lighthouse: 'tower', ruins: 'stone', haven: 'cove' }
const f = computed(() => ui.found!), r = computed(() => REGIONS[f.value.region]), got = computed(() => f.value.got)
const find = computed(() => (got.value.find ? FINDS[got.value.find] : null))
const all = computed(() => { const m = new Map(got.value.loot); for (const [k, n] of got.value.findLoot) m.set(k, (m.get(k) ?? 0) + n); return [...m].filter(([, n]) => n > 0) })
const po = computed(() => { const g = G(), id = f.value.region; return got.value.lv === 1 && r.value.post && !g.s.outposts[id] ? { y: postYield(g, id, 1).map(([k, n]) => ({ k, n: +n.toFixed(1) })), cost: g.adj(POST_COST[0]), ok: g.canPay(g.adj(POST_COST[0])) && Object.keys(g.s.outposts).length < postMax(g) } : null })
const setPost = () => { if (post(f.value.region)) closeFound() }
const more = () => { const id = f.value.region; closeFound(); openRegion(id) }
</script>
<template>
  <div class="veil"><article class="event found" role="dialog" aria-modal="true" :aria-label="r.name">
    <Art :k="ART[f.region] ?? 'jungle'" />
    <div class="faces"><Face :id="got.by" :s="46" :mood="80" /><Face v-if="got.hurt && got.hurt !== got.by" :id="got.hurt" :s="46" :mood="30" /></div>
    <div class="ebody"><small class="over">{{ got.lv === 2 ? r.name : '探明了' }}</small><h2>{{ got.lv === 2 ? r.deep!.title : r.name }}</h2>
      <p>{{ got.lv === 2 ? r.deep!.text : r.found }}</p>
      <section class="fsec"><h4><Icon n="gift" :s="17" />带回来</h4><div class="chips"><span v-for="[k, n] in all" :key="k"><Res :r="k" :s="22" />{{ RES[k].name }} +{{ n }}</span><span v-if="got.insight"><Res r="insight" :s="22" />灵感 +{{ got.insight }}</span></div></section>
      <section v-if="find" class="fsec hot"><h4><Icon n="eye" :s="17" />意外发现：{{ find.name }}</h4><p>{{ find.text }}<b>{{ got.more || find.good + '。' }}</b></p></section>
      <section v-if="got.item" class="fsec hot"><h4><Icon n="star" :s="17" />得到「{{ ITEMS[got.item].name }}」</h4><p>{{ ITEMS[got.item].desc }}</p></section>
      <section v-if="got.lv === 1 && r.perk" class="fsec"><h4><Icon n="star" :s="17" />从此以后：{{ r.perk.name }}</h4><p>{{ r.perk.desc }}，一直有效。</p></section>
      <section v-if="po" class="fsec"><h4><Icon n="post" :s="17" />可以设据点：{{ r.post!.name }}</h4><p class="yl">每天<template v-for="y in po.y" :key="y.k"><Res :r="y.k" :s="17" />{{ y.k === 'insight' ? '灵感' : RES[y.k].name }} {{ y.n }}</template></p><div class="row"><Cost :c="po.cost" /><button class="plain" :disabled="!po.ok" @click="setPost">现在就设</button></div></section>
      <p v-if="got.hurt" class="nexttip">{{ PEOPLE[got.hurt].name }}受了伤，记得安排人照护。</p>
      <div class="row"><button class="cta" @click="closeFound">收下</button><button v-if="got.lv === 1 && r.deep" class="plain" @click="more">这里还能深入</button></div>
    </div>
  </article></div>
</template>
