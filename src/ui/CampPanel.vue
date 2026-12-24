<script setup lang="ts">
import { computed } from 'vue'
import { feast, G, openBuilding, openMap, openPanel, openRegion, openTech, refuge, touch, ui } from '../app.ts'
import type { CampTab } from '../app.ts'
import { T } from '../core/config.ts'
import { FIRES, HOURS, RATIONS } from '../core/data/defs.ts'
import { ERAS } from '../core/data/levels.ts'
import { ITEMS, REGIONS } from '../core/data/regions.ts'
import { CHARTERS, TRAITS } from '../core/data/traits.ts'
import { dayWord, HAZARDS, readiness } from '../core/disaster.ts'
import type { Ready } from '../core/disaster.ts'
import { evaluate } from '../core/ending.ts'
import type { HazardId, RegionId, TechId } from '../core/types.ts'
import Head from './Head.vue'
import Icon from './Icon.vue'
import { HAZ_ICON } from './text.ts'
const g = computed(() => G()), P = computed(() => { G(); return g.value.s.policies })
const set = <K extends 'ration' | 'hours' | 'fire' | 'watch'>(k: K, v: number | boolean) => { (P.value as unknown as Record<string, unknown>)[k] = v; touch() }
const avg = computed(() => { const a = G().alive(); return Math.round(a.reduce((s, p) => s + p.mor, 0) / Math.max(1, a.length)) })
const TABS: [CampTab, string][] = [['rules', '规矩'], ['guard', '防备'], ['isle', '这座岛']]
const haz = computed(() => { const x = G(); return (Object.keys(HAZARDS) as HazardId[]).map(id => { const list = readiness(x, id), ok = list.filter(r => r.ok).length, d = x.s.dooms.find(d => d.id === id && d.known > 0), hits = x.s.counters['hit_' + id] ?? 0
  return { id, n: HAZARDS[id].name, omen: HAZARDS[id].omen, list, ok, when: d ? dayWord(x, d.t) + (d.known === 2 ? '' : '前后') : '', hits, word: ok === list.length ? '准备周全' : ok >= list.length / 2 ? '有些准备' : ok ? '勉强应付' : '毫无防备', tone: ok >= list.length * 0.75 ? 'ok' : ok >= list.length / 2 ? 'warn' : 'bad' } }).sort((a, b) => Number(!!b.when) - Number(!!a.when)) })
const guard = computed(() => { const x = G(); return { list: x.guard(), sum: Math.round(x.guardSum()) } })
const go = (r: Ready) => { const a = r.act; if (!a) return; if (a.k === 'tech') openTech(a.id as TechId); else if (a.k === 'build') openPanel('build'); else if (a.k === 'map') openRegion(a.id as RegionId); else ui.campTab = 'rules' }
const civ = computed(() => (G().s.mode === 'endless' ? evaluate(G()) : null))
const tense = computed(() => { const t = G().tension; return { t, w: t > 60 ? '一点就着' : t > 35 ? '有火药味' : t > 15 ? '有些小摩擦' : '相处得还行', tone: t > 60 ? 'bad' : t > 35 ? 'warn' : 'ok' } })
</script>
<template>
  <Head :t="ERAS[g.era].name" :sub="`${g.alive().length} 人，平均心情 ${avg}`" />
  <div class="ctabs"><button v-for="[k, n] in TABS" :key="k" :class="{ on: ui.campTab === k }" @click="ui.campTab = k">{{ n }}<i v-if="k === 'guard' && haz.some(h => h.when)" class="al">!</i></button></div>
  <div v-if="ui.campTab === 'rules'" class="pbody">
    <h3>口粮</h3><div class="seg"><button v-for="(r, i) in RATIONS" :key="i" :class="{ on: P.ration === i }" @click="set('ration', i)">{{ r.name }}</button></div><p class="hint">{{ RATIONS[P.ration].desc }}</p>
    <h3>工时</h3><div class="seg"><button v-for="(r, i) in HOURS" :key="i" :class="{ on: P.hours === i }" @click="set('hours', i)">{{ r.name }}</button></div><p class="hint">{{ HOURS[P.hours].desc }}</p>
    <h3>篝火</h3><div class="seg"><button v-for="(r, i) in FIRES" :key="i" :class="{ on: P.fire === i }" @click="set('fire', i)">{{ r.name }}</button></div><p class="hint">{{ FIRES[P.fire].desc }}</p>
    <h3>守夜</h3><div class="seg"><button :class="{ on: !P.watch }" @click="set('watch', false)">都去睡</button><button :class="{ on: P.watch }" @click="set('watch', true)">轮流守夜</button></div><p class="hint">{{ P.watch ? '每晚一个人醒着，守备 +6，但那个人第二天会累。' : '所有人都能睡好。第 6 天以后，夜里可能会有东西来翻粮食。' }}</p>
    <h3>人心</h3>
    <div class="bars"><div v-if="g.strain > 0.5" :class="g.strain > 5.5 ? 'bad' : g.strain > 3 ? 'warn' : ''"><Icon n="bolt" :s="16" /><span>劳累</span><u><i :style="{ width: g.strain / T.strainMax * 100 + '%' }" /></u><b>{{ g.strain.toFixed(1) }}</b></div><div :class="tense.tone"><Icon n="people2" :s="16" /><span>争端</span><u><i :style="{ width: tense.t + '%' }" /></u><b>{{ Math.round(tense.t) }}</b></div><div :class="g.crowd() ? 'warn' : 'ok'"><Icon n="home" :s="16" /><span>住得下</span><u><i :style="{ width: Math.min(100, g.alive().length / g.room() * 100) + '%' }" /></u><b>{{ g.alive().length }}/{{ g.room() }}</b></div></div>
    <p class="hint">{{ tense.w }}。{{ g.crowd() ? '住得太挤，争端会一天天往上攒。' : '挤、饿、连着赶工，都会让争端上升。' }}</p>
    <button v-if="g.built('hall').length" class="cta" @click="feast">办一场聚餐</button><p v-else class="hint">有了长桌才能办聚餐，争端和心情都会好转。</p>
  </div>
  <div v-else-if="ui.campTab === 'guard'" class="pbody">
    <div class="gsum"><Icon n="shield" :s="30" /><div><b>守备 {{ guard.sum }}</b><p>{{ guard.list.map(x => `${x.label} ${x.val > 0 ? '+' : '−'}${Math.abs(Math.round(x.val))}`).join('，') }}</p></div></div>
    <article v-for="h in haz" :key="h.id" class="haz" :class="[h.id, { soon: h.when }]">
      <header><span class="hi"><Icon :n="HAZ_ICON[h.id]" :s="24" /></span><div><b>{{ h.n }}</b><small>{{ h.when ? h.when + '会来' : h.hits ? `来过 ${h.hits} 次` : `前兆：${h.omen}` }}</small></div><em :class="h.tone">{{ h.word }}</em></header>
      <ul><li v-for="r in h.list" :key="r.label" :class="{ ok: r.ok }"><Icon :n="r.ok ? 'check' : 'close'" :s="15" /><span><b>{{ r.label }}</b>{{ r.note }}</span><button v-if="r.act" class="link" @click="go(r)">去准备</button></li></ul>
    </article>
    <template v-if="g.item('refuge')"><h3>回声洞</h3><p class="hint">{{ g.s.flags.refuge ? '所有人都在洞里。安全了记得叫大家回来。' : '风暴、海啸和火山来时可以全员撤进洞里：人安全了，但营地没人管。' }}</p><button class="cta" @click="refuge">{{ g.s.flags.refuge ? '回营地' : '全员撤进山洞' }}</button></template>
  </div>
  <div v-else class="pbody">
    <div v-if="civ" class="gsum"><Icon n="trophy" :s="30" /><div><b>文明分 {{ civ.score }}</b><p>{{ civ.parts.map(p => `${p.label} ${p.got}`).join('，') }}</p></div></div>
    <template v-if="g.cycle"><h3>第 {{ g.cycle + 1 }} 轮<small>每过六十天再难一截</small></h3><div class="twists"><div class="bad"><b>岛被用久了</b><span>吃喝 +{{ Math.round(T.cycleEat * g.cycle * 100) }}%，野外产量 −{{ Math.round(Math.min(0.35, T.cycleWear * g.cycle) * 100) }}%，灾害 +{{ 22 * g.cycle }}%。靠据点、出海和更高级的建筑补回来</span></div></div></template>
    <h3>岛的脾气</h3><div class="twists"><div v-for="t in g.s.traits" :key="t" :class="TRAITS[t].tag"><b>{{ TRAITS[t].name }}</b><span>{{ TRAITS[t].desc }}</span></div><p v-if="!g.s.traits.length" class="hint">这是一份老存档，那时候的岛还没有脾气。</p></div>
    <h3>立过的约<small>每次升格立一条</small></h3><div class="twists"><div v-for="c in g.s.charters" :key="c" :class="CHARTERS[c].tag"><b>{{ CHARTERS[c].name }}</b><span>{{ CHARTERS[c].desc }}</span></div><p v-if="!g.s.charters.length" class="hint">把营地升成村落，就能立下第一条约。<button class="link" @click="openBuilding('fire')">看升格条件</button></p></div>
    <h3>探明的地方带来的好处</h3><div class="twists"><template v-for="(r, id) in REGIONS" :key="id"><div v-if="r.perk && g.regionOpen(id)" class="good"><b>{{ r.perk.name }}</b><span>{{ r.name }}：{{ r.perk.desc }}</span></div></template></div>
    <button class="link" @click="openMap('isle')">还有哪些地方没去过</button>
    <template v-if="g.s.items.length"><h3>找到的东西</h3><ul class="items"><li v-for="i in g.s.items" :key="i"><b>{{ ITEMS[i].name }}</b>{{ ITEMS[i].desc }}</li></ul></template>
  </div>
</template>
