<script setup lang="ts">
import { cancelPlace, confirmPlace, rotatePlace, ui } from '../app.ts'
import { BUILDINGS } from '../core/data/defs.ts'
import Icon from './Icon.vue'
</script>
<template>
  <div v-if="ui.place" class="placebar" :class="{ no: !ui.place.ok }">
    <div><b>{{ BUILDINGS[ui.place.type].name }}</b><p v-if="!ui.place.ok" class="why">{{ ui.place.why }}</p>
      <ul v-else><li v-for="n in ui.place.notes" :key="n.label" :class="{ good: n.good }">{{ n.label }}</li><li v-if="!ui.place.notes.length" class="good">{{ BUILDINGS[ui.place.type].siteHint }}</li></ul></div>
    <div class="row"><button class="iconb" aria-label="旋转" title="R 键旋转" @click="rotatePlace"><Icon n="rotate" /></button><button class="ghost" @click="cancelPlace">取消</button><button class="cta" :disabled="!ui.place.ok" @click="confirmPlace">就盖这儿</button></div>
  </div>
</template>
