<script setup lang="ts">
import { computed, ref } from 'vue'
import { G } from '../app.ts'
import { DIARY } from '../core/data/regions.ts'
import Chart from './Chart.vue'
import Head from './Head.vue'
import { clock } from './text.ts'
const tab = ref<'log' | 'diary' | 'chart'>('log')
const log = computed(() => [...G().s.log].reverse().slice(0, 90))
const g = computed(() => G())
</script>
<template>
  <Head t="日志" />
  <div class="pbody">
    <div class="seg"><button :class="{ on: tab === 'log' }" @click="tab = 'log'">经过</button><button :class="{ on: tab === 'chart' }" @click="tab = 'chart'">曲线</button><button :class="{ on: tab === 'diary' }" @click="tab = 'diary'">沈渡的日记 {{ g.s.diary.length }}/{{ DIARY.length }}</button></div>
    <ol v-if="tab === 'log'" class="loglist"><li v-for="(l, i) in log" :key="log.length - i" :class="l.tone"><time>{{ Math.floor(l.t / 24) + 1 }} 日 {{ clock(l.t % 24) }}</time>{{ l.text }}</li></ol>
    <Chart v-else-if="tab === 'chart'" :h="g.s.history" />
    <div v-else class="diary"><article v-for="(d, i) in DIARY" :key="i" :class="{ no: !g.s.diary.includes(i) }"><template v-if="g.s.diary.includes(i)"><h3>{{ d.title }}</h3><p>{{ d.text }}</p></template><p v-else>还没找到这一页</p></article></div>
  </div>
</template>
