<script setup lang="ts">
import { computed } from 'vue'
import { closeChapter, G, ui } from '../app.ts'
import { T } from '../core/config.ts'
import { GOALS, PHASES } from '../core/data/defs.ts'
import { DIARY } from '../core/data/regions.ts'
import { TRAITS } from '../core/data/traits.ts'
const d = computed(() => PHASES[ui.chapter!]), i = computed(() => G().phaseIdx), first = computed(() => ui.chapter === 'landing')
const traits = computed(() => G().s.traits.map(t => TRAITS[t]))
</script>
<template>
  <div class="veil chap" :class="ui.chapter!"><article role="dialog" aria-modal="true" :aria-label="d.name">
    <span class="no">第 {{ i * 15 + 1 }} 天至第 {{ i * 15 + 15 }} 天<template v-if="G().cycle">，第 {{ G().cycle + 1 }} 轮</template></span><h2>{{ d.name }}</h2><em>{{ d.sub }}</em>
    <p v-if="!first || !traits.length">{{ d.desc }}</p>
    <blockquote v-if="first">{{ DIARY[0].text }}</blockquote>
    <section v-if="first && traits.length" class="tcards"><h3>这座岛有自己的脾气</h3><div><article v-for="t in traits" :key="t.id" :class="t.tag"><b>{{ t.name }}</b><p>{{ t.desc }}</p><small>{{ t.tips }}</small></article></div></section>
    <p v-if="G().cycle && i % 4 === 0" class="cyc">又过了六十天。人多了，嘴刁了，岛也用久了：吃喝 +{{ Math.round(T.cycleEat * G().cycle * 100) }}%，野外产量 −{{ Math.round(Math.min(0.35, T.cycleWear * G().cycle) * 100) }}%，灾害也更重。</p>
    <div class="two"><ul><li v-for="e in d.effects" :key="e">{{ e }}</li></ul><ul class="g"><li v-for="g in GOALS.filter(g => g.phase === Math.min(4, i))" :key="g.id">{{ g.text }}<small>{{ g.reward }}</small></li></ul></div>
    <button class="big" @click="closeChapter">{{ first ? '活下去' : '继续' }}</button>
  </article></div>
</template>
