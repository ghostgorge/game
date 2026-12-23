<script setup lang="ts">
import { closeAll } from '../app.ts'
import Icon from './Icon.vue'
defineProps<{ t: string; sub?: string }>()
</script>
<template><header class="phead"><h2>{{ t }}<small v-if="sub">{{ sub }}</small></h2><slot /><button class="iconb" aria-label="关闭" @click="closeAll"><Icon n="close" /></button></header></template>
