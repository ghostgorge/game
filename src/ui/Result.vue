<script setup lang="ts">
import { computed } from 'vue'
import { ERAS, G, toTitle, ui } from '../app.ts'
import { DIFFS } from '../core/data/defs.ts'
import { PEOPLE } from '../core/data/people.ts'
import { evaluate } from '../core/ending.ts'
import { buildingThumb } from '../render/thumbs.ts'
import Chart from './Chart.vue'
import Face from './Face.vue'
import Icon from './Icon.vue'
const g = G(), e = computed(() => evaluate(g)), old = computed(() => ui.best[g.s.mode])
/** 无尽模式的分项没有上限，条长按最高的一项来比 */
const top = computed(() => Math.max(1, ...e.value.parts.map(p => p.got)))
const again = () => { toTitle(); ui.mode = 'setup' }
</script>
<template>
  <main class="result"><div class="sheet">
    <header :class="{ lose: !e.win && !e.endless }"><div class="rank"><b>{{ e.rank }}</b><small>{{ e.score }} 分</small></div><div class="rt"><h1>{{ e.title }}</h1><p>{{ e.line }}</p><small>{{ e.endless ? '无尽模式' : '六十日' }}，{{ g.s.seedText }}，{{ DIFFS[g.s.difficulty].name }}难度</small><span v-if="ui.record" class="rec"><Icon n="trophy" :s="16" />这是你在这个模式里的最好成绩</span><span v-else-if="old" class="rec no">最好成绩：{{ old.score }} 分，第 {{ old.day }} 天</span></div><img class="rera" :src="buildingThumb('fire', g.era + 1, 256)" :alt="ERAS[g.era].name" width="120" height="120"></header>
    <div class="rgrid">
      <section><h3>{{ e.endless ? '文明分' : '这六十天算下来' }}</h3><div class="parts"><div v-for="p in e.parts" :key="p.label"><span>{{ p.label }}</span><u><i :style="{ width: Math.max(0, p.got / (p.max || top)) * 100 + '%' }" /></u><b>{{ p.got }}<small v-if="p.max">/{{ p.max }}</small></b><em>{{ p.note }}</em></div></div>
        <h3>起伏</h3><Chart :h="g.s.history" />
        <ul v-if="e.extra.length" class="extra"><li v-for="x in e.extra" :key="x">{{ x }}</li></ul></section>
      <section><h3>{{ e.win ? '后来' : '他们' }}</h3><article v-for="p in e.people" :key="p.id" class="later" :class="{ gone: !p.alive }"><Face :id="p.id" :s="48" :dim="!p.alive" :mood="p.alive ? 80 : 40" /><div><b>{{ PEOPLE[p.id].name }}</b><em>{{ p.tag }}</em><p v-if="p.text">{{ p.text }}</p></div></article></section>
    </div>
    <footer><button class="big" @click="again">换一座岛再来</button><button class="big alt" @click="toTitle">回到标题</button></footer>
  </div></main>
</template>
