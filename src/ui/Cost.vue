<script setup lang="ts">
import { computed } from 'vue'
import { G } from '../app.ts'
import { RES } from '../core/data/defs.ts'
import type { Cost, ResId } from '../core/types.ts'
import Icon from './Icon.vue'
import { num } from './text.ts'
const p = defineProps<{ c: Cost }>()
const list = computed(() => { const g = G(); return (Object.entries(p.c) as [ResId, number][]).map(([r, n]) => ({ r, n, have: g.s.stock[r], ok: g.s.stock[r] >= n })) })
</script>
<template><span class="cost"><i v-for="x in list" :key="x.r" :class="{ no: !x.ok }" :title="`${RES[x.r].name}：需要 ${x.n}，现有 ${num(x.have)}`"><Icon :n="x.r" :s="15" />{{ x.n }}</i></span></template>
