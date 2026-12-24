<script setup lang="ts">
import { computed, ref } from 'vue'
import { demolish, feast, G, openMap, openTech, ui, upgrade } from '../app.ts'
import { BUILDINGS, TECHS } from '../core/data/defs.ts'
import { ATTRS, ERAS, LEVELS, maxLevel } from '../core/data/levels.ts'
import type { AttrId } from '../core/data/levels.ts'
import { buildingThumb } from '../render/thumbs.ts'
import Cost from './Cost.vue'
import Head from './Head.vue'
import Icon from './Icon.vue'
import { attrText } from './text.ts'
const g = computed(() => G()), sure = ref(false)
const b = computed(() => { G(); return g.value.s.buildings.find(x => x.id === (ui.sel as { id: number }).id) })
const d = computed(() => BUILDINGS[b.value!.type]), lv = computed(() => { G(); return g.value.lv(b.value!) }), max = computed(() => maxLevel(b.value!.type))
/** 正在施工的那一级，或者下一级 */
const to = computed(() => { const x = b.value!; return x.progress < 1 ? x.lvl : x.lvl < max.value ? x.lvl + 1 : 0 })
const nx = computed(() => (to.value > 1 ? LEVELS[b.value!.type][to.value - 1] : null))
const rows = computed(() => { const x = b.value!, L = LEVELS[x.type], a = lv.value ? L[lv.value - 1].v : L[0].v, n = nx.value?.v
  const keys = [...new Set([...Object.keys(a), ...Object.keys(n ?? {})])] as AttrId[]
  return keys.map(k => { const u = a[k] ?? 0, v = n ? n[k] ?? 0 : u, up = v !== u; return { k, d: ATTRS[k], u: attrText(k, u), v: attrText(k, v), up, good: ATTRS[k].less ? v < u : v > u } }).filter(r => r.up || !((r.k === 'cook' || r.k === 'burn') && (r.u === '×1' || r.u === '100%'))) })
const why = computed(() => { G(); return b.value ? g.value.upgradeWhy(b.value) : null })
const cost = computed(() => { G(); return nx.value ? g.value.adj(nx.value.cost) : {} })
const needs = computed(() => { G(); return b.value!.type === 'fire' && to.value > 1 && b.value!.progress >= 1 ? g.value.eraNeeds(to.value - 1) : [] })
const mults = computed(() => { const x = b.value!; if (x.type === 'garden') return `这块土让产量变为 ${Math.round(x.mult * 100)}%`; if (x.type === 'trap') return `这片水域的渔获是 ${Math.round(x.mult * 100)}%`; if (d.value.beds) return `选址带来的舒适度 ${Math.round(x.mult * 100)}%`; if (x.type === 'beacon' || x.type === 'watch') return `视野 ${Math.round(x.mult * 100)}%`; return '' })
const crew = computed(() => { G(); return g.value.alive().filter(p => p.job === 'craft' && !p.expedition).length })
const tip = computed(() => { G(); const x = b.value!, s = g.value.s; return x.type === 'smelter' && s.stock.ore < 3 ? '没有矿石了，要派人去采掘。' : (x.type === 'smelter' || x.type === 'factory') && !g.value.alive().some(p => p.job === 'make') ? '炉子冷着：还没有「工人」。' : x.type === 'mine' && !g.value.alive().some(p => p.job === 'stone') ? '矿坑空着：还没有人「采掘」。' : '' })
</script>
<template>
  <template v-if="b">
    <Head :t="lv ? g.nameOf(b) : d.name"><span class="lvp" :aria-label="`${lv} 级，最高 ${max} 级`"><i v-for="n in max" :key="n" :class="{ on: n <= lv }" /></span></Head>
    <div class="pbody">
      <p>{{ lv ? LEVELS[b.type][lv - 1].desc : d.desc }}</p>
      <template v-if="b.progress < 1">
        <div class="shot"><img :src="buildingThumb(b.type, b.lvl)" alt="" width="150" height="150"></div>
        <div class="bars"><div class="ok"><span>{{ b.lvl > 1 ? '升级进度' : '施工进度' }}</span><u><i :style="{ width: b.progress * 100 + '%' }" /></u><b>{{ Math.round(b.progress * 100) }}%</b></div></div>
        <p class="hint">{{ crew ? `${crew} 位工匠轮到这里就会来施工，人越多越快。` : '没有工匠。去「排班」指派一位，工地才会动。' }}{{ b.lvl > 1 ? '完工以前照旧能用。' : '' }}</p>
      </template>
      <template v-else>
        <div v-if="nx" class="vs"><figure><img :src="buildingThumb(b.type, lv)" alt="" width="124" height="124"><figcaption>现在</figcaption></figure><Icon n="arrow" :s="26" /><figure class="to"><img :src="buildingThumb(b.type, to)" alt="" width="124" height="124"><figcaption>{{ nx.name }}</figcaption></figure></div>
        <div v-else class="shot"><img :src="buildingThumb(b.type, lv)" alt="" width="160" height="160"></div>
      </template>
      <p v-if="tip" class="note">{{ tip }}</p>
      <ul class="attrs"><li v-for="r in rows" :key="r.k" :class="{ up: r.up && r.good, dn: r.up && !r.good }"><span>{{ r.d.name }}</span><b>{{ r.u }}</b><template v-if="nx && r.up"><Icon n="arrow" :s="14" /><em>{{ r.v }}</em></template></li></ul>
      <template v-if="nx && b.progress >= 1">
        <h3>{{ b.type === 'fire' ? `升格成${ERAS[to - 1].name}` : `升级成${nx.name}` }}</h3>
        <p class="hint">{{ nx.desc }}。</p>
        <ul v-if="needs.length" class="needs"><li v-for="n in needs" :key="n.label" :class="{ ok: n.ok }"><Icon :n="n.ok ? 'check' : 'close'" :s="15" />{{ n.label }}<b>{{ n.now }} / {{ n.need }}</b></li></ul>
        <button v-if="nx.tech && !g.has(nx.tech)" class="gotech" @click="openTech(nx.tech)"><Icon n="lock" :s="15" />要先学会「{{ TECHS[nx.tech].name }}」<Icon n="right" :s="14" /></button>
        <p v-else-if="(nx.era ?? 0) > g.era" class="gotech"><Icon n="lock" :s="15" />营地升格成{{ ERAS[nx.era!].name }}以后才行</p>
        <div class="tneed"><Cost :c="cost" /><small class="hint">{{ nx.hours }} 工时</small></div>
        <button class="cta" :disabled="!!why" @click="upgrade(b.id)">{{ why ?? (b.type === 'fire' ? '开始升格' : '开始升级') }}</button>
      </template>
      <div v-if="b.progress >= 1 && d.storm > 0" class="bars"><div :class="b.hp < 40 ? 'bad' : b.hp < 65 ? 'warn' : 'ok'"><span>耐久</span><u><i :style="{ width: b.hp + '%' }" /></u><b>{{ Math.round(b.hp) }}</b></div></div>
      <div v-if="b.type === 'garden' && lv" class="bars"><div class="ok"><span>长势</span><u><i :style="{ width: Math.min(100, b.t * 100) + '%' }" /></u><b>{{ b.t >= 1 ? '可收' : Math.round(b.t * 100) + '%' }}</b></div><div :class="b.store < 0.25 ? 'bad' : 'ok'"><span>照料</span><u><i :style="{ width: Math.min(1, b.store) * 100 + '%' }" /></u><b>{{ b.store < 0.25 ? '缺人' : '还好' }}</b></div></div>
      <p v-if="mults" class="hint">{{ mults }}</p>
      <p v-if="d.beds" class="hint">全营地共 {{ g.beds() }} 个铺位，住着 {{ g.alive().length }} 人。</p>
      <button v-if="b.type === 'dock' && lv" class="cta" @click="openMap('sea')">去看航线</button>
      <button v-if="b.type === 'market' && lv && g.s.rival.met && !g.s.rival.merged" class="cta" @click="openMap('cove')">跟石湾换东西</button>
      <button v-if="b.type === 'hall' && lv" class="cta" @click="feast">办一场聚餐</button>
      <button v-if="b.type !== 'fire'" class="danger" @click="sure ? demolish(b.id) : (sure = true)">{{ sure ? '确定拆掉？只退回一半材料' : '拆除' }}</button>
    </div>
  </template>
  <Head v-else t="已经不在了" />
</template>
