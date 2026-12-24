<script setup lang="ts">
import { computed } from 'vue'
import { skipShow, ui } from '../app.ts'
import { HAZARDS } from '../core/disaster.ts'
import Icon from './Icon.vue'
const LINE = { quake: '地在脚底下翻身', tsunami: '海站起来了', eruption: '山醒了', beasts: '林子里全是眼睛' }
const h = computed(() => ui.show!)
</script>
<template><div class="cinema strike" :class="h"><p><b>{{ HAZARDS[h].name }}</b>{{ LINE[h] }}</p><button class="ghost" @click="skipShow">跳过<Icon n="skip" :s="16" /></button></div></template>
