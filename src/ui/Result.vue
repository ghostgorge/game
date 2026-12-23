<script setup lang="ts">
import { computed } from 'vue'
import { G, toTitle, ui } from '../app.ts'
import { DIFFS } from '../core/data/defs.ts'
import { PEOPLE } from '../core/data/people.ts'
import { evaluate } from '../core/ending.ts'
import Chart from './Chart.vue'
import Face from './Face.vue'
const g = G(), e = computed(() => evaluate(g))
const again = () => { toTitle(); ui.mode = 'setup' }
</script>
<template>
  <main class="result"><div class="sheet">
    <header :class="{ lose: !e.win }"><div class="rank"><b>{{ e.rank }}</b><small>{{ e.score }} 分</small></div><div><h1>{{ e.title }}</h1><p>{{ e.line }}</p><small>{{ g.s.seedText }}，{{ DIFFS[g.s.difficulty].name }}难度</small></div></header>
    <div class="rgrid">
      <section><h3>这六十天算下来</h3><div class="parts"><div v-for="p in e.parts" :key="p.label"><span>{{ p.label }}</span><u><i :style="{ width: (p.got / p.max) * 100 + '%' }" /></u><b>{{ p.got }}<small>/{{ p.max }}</small></b><em>{{ p.note }}</em></div></div>
        <h3>起伏</h3><Chart :h="g.s.history" />
        <ul v-if="e.extra.length" class="extra"><li v-for="x in e.extra" :key="x">{{ x }}</li></ul></section>
      <section><h3>{{ e.win ? '后来' : '他们' }}</h3><article v-for="p in e.people" :key="p.id" class="later" :class="{ gone: !p.alive }"><Face :id="p.id" :s="48" :dim="!p.alive" :mood="p.alive ? 80 : 40" /><div><b>{{ PEOPLE[p.id].name }}</b><em>{{ p.tag }}</em><p v-if="p.text">{{ p.text }}</p></div></article></section>
    </div>
    <footer><button class="big" @click="again">再来一次</button><button class="big alt" @click="toTitle">回到标题</button></footer>
  </div></main>
</template>
