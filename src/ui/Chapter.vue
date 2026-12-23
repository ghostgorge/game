<script setup lang="ts">
import { computed } from 'vue'
import { closeChapter, G, ui } from '../app.ts'
import { GOALS, PHASES } from '../core/data/defs.ts'
import { DIARY } from '../core/data/regions.ts'
const d = computed(() => PHASES[ui.chapter!]), i = computed(() => G().phaseIdx)
</script>
<template>
  <div class="veil chap" :class="ui.chapter!"><article role="dialog" aria-modal="true" :aria-label="d.name">
    <span class="no">第 {{ i * 15 + 1 }} 天至第 {{ i * 15 + 15 }} 天</span><h2>{{ d.name }}</h2><em>{{ d.sub }}</em>
    <p>{{ d.desc }}</p>
    <blockquote v-if="ui.chapter === 'landing'">{{ DIARY[0].text }}</blockquote>
    <div class="two"><ul><li v-for="e in d.effects" :key="e">{{ e }}</li></ul><ul class="g"><li v-for="g in GOALS.filter(g => g.phase === i)" :key="g.id">{{ g.text }}<small>{{ g.reward }}</small></li></ul></div>
    <button class="big" @click="closeChapter">{{ ui.chapter === 'landing' ? '活下去' : '继续' }}</button>
  </article></div>
</template>
