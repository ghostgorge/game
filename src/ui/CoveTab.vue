<script setup lang="ts">
import { computed, ref } from 'vue'
import { cutTies, deal, G, makeAlly, openRegion, raidCove, sendGift, ui } from '../app.ts'
import { REGIONS } from '../core/data/regions.ts'
import { RES } from '../core/data/defs.ts'
import { compare, dealGet, raidOdds, relWord, RIVAL_NAME, strikeForce } from '../core/rival.ts'
import Icon from './Icon.vue'
import Res from './Res.vue'
const g = computed(() => G()), r = computed(() => { G(); return g.value.s.rival }), sure = ref(false)
const cmp = computed(() => compare(G()).map(c => ({ ...c, pa: (c.a / Math.max(1, c.a + c.b)) * 100 })))
const odds = computed(() => Math.round(raidOdds(G()) * 100)), force = computed(() => Math.round(strikeForce(G())))
const deals = computed(() => { const x = G(); return x.s.rival.deals.map((d, i) => ({ ...d, i, get2: dealGet(x, d), pay: x.s.stock[d.give] >= d.gn })) })
const need = computed(() => (r.value.stance === 'foe' ? 45 : 50))
const cut = () => { if (!sure.value) { sure.value = true; return } sure.value = false; cutTies() }
</script>
<template>
  <div class="pbody">
    <template v-if="!r.met"><div class="gsum"><Icon n="cove" :s="30" /><div><b>岛的北面偶尔有烟</b><p>不像是山火。也许这座岛上不止你们。</p></div></div><p class="hint">从回声洞或石像台地再往北走，能找到答案。要是一直不去，他们也许会先找上门。</p><button v-if="g.canExplore('haven')" class="cta" @click="openRegion('haven')">派人去看看</button></template>
    <template v-else-if="r.merged"><div class="gsum"><Icon n="people2" :s="30" /><div><b>两堆火，已经并成一堆</b><p>{{ RIVAL_NAME }}的人都搬过来了。人多，张罗也多：多盖住处，看住争端。</p></div></div></template>
    <template v-else>
      <div class="cvh" :class="r.stance"><Icon :n="r.stance === 'foe' ? 'swords' : r.stance === 'ally' ? 'people2' : 'cove'" :s="30" /><div><b>{{ RIVAL_NAME }}</b><small>{{ relWord(r) }}</small></div><div class="rel"><u><i :style="{ width: r.rel + '%' }" /><s v-if="r.stance !== 'ally'" :style="{ left: need + '%' }" /></u><small>关系 {{ Math.round(r.rel) }}<template v-if="r.stance !== 'ally'">，到 {{ need }} 能谈结盟</template></small></div></div>
      <p v-if="r.claim" class="note">他们占着{{ REGIONS[r.claim].name }}，在那里干活只剩一半收成。</p>
      <h3>两边比一比</h3>
      <div class="cmp"><div class="cmh"><b>你们</b><b>{{ RIVAL_NAME }}</b></div><div v-for="c in cmp" :key="c.k"><b :class="{ hi: c.a >= c.b }">{{ c.a }}</b><span>{{ c.k }}<u><i :style="{ width: c.pa + '%' }" /></u></span><b :class="{ hi: c.b > c.a }">{{ c.b }}</b></div></div>
      <template v-if="r.stance !== 'foe'">
        <h3>换东西<small>每三天换一批新的</small></h3>
        <div class="deals"><button v-for="d in deals" :key="d.i" :disabled="d.done || !d.pay" :class="{ done: d.done }" @click="deal(d.i)"><Res :r="d.give" :s="26" /><span>给 {{ d.gn }}<small>{{ RES[d.give].name }}</small></span><Icon n="arrow" :s="18" /><Res :r="d.get" :s="26" /><span>得 {{ d.get2 }}<small>{{ RES[d.get].name }}</small></span><em>{{ d.done ? '换过了' : d.pay ? '换' : '不够' }}</em></button></div>
      </template>
      <h3>怎么相处</h3>
      <div class="ways">
        <button @click="sendGift"><Icon n="gift" :s="22" /><span><b>送 10 份吃的</b>关系 +{{ r.stance === 'foe' ? 7 : 11 }}，两天一次</span></button>
        <button v-if="r.stance !== 'ally'" :disabled="r.rel < need" @click="makeAlly"><Icon n="people2" :s="22" /><span><b>结盟</b>一起守夜，互通消息，换东西更划算；他们会来投奔，也会来求援</span></button>
        <button v-if="r.stance === 'foe'" :disabled="!g.has('spear')" @click="raidCove"><Icon n="swords" :s="22" /><span><b>带人过去</b>{{ g.has('spear') ? `胜算约 ${odds}%（出手 ${force}）。赢了带回物资、赶走占地的人，输了带伤回来` : '手里连长矛都没有' }}</span></button>
        <button v-if="r.stance !== 'foe'" class="hot" @click="cut"><Icon n="swords" :s="22" /><span><b>{{ sure ? '确定撕破脸？' : '划界对立' }}</b>各凭本事，抢地盘、夜里互相提防；士气会涨一阵</span></button>
      </div>
      <p v-if="r.won + r.lost" class="hint">交过 {{ r.won + r.lost }} 次手，赢了 {{ r.won }} 次。</p>
    </template>
    <button class="link" @click="ui.mapTab = 'isle'">回到地图</button>
  </div>
</template>
