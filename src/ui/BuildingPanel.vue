<script setup lang="ts">
import { computed, ref } from 'vue'
import { demolish, feast, G, ui, upgradeBeacon } from '../app.ts'
import { BEACON_STAGES, BUILDINGS } from '../core/data/defs.ts'
import Cost from './Cost.vue'
import Head from './Head.vue'
const g = computed(() => G()), sure = ref(false)
const b = computed(() => { G(); return g.value.s.buildings.find(x => x.id === (ui.sel as { id: number }).id) })
const d = computed(() => BUILDINGS[b.value!.type])
const mults = computed(() => { const x = b.value!; if (x.type === 'garden') return `土壤让产量变为 ${Math.round(x.mult * 100)}%`; if (x.type === 'trap') return `这片水域的渔获是 ${Math.round(x.mult * 100)}%`; if (d.value.beds) return `住着的舒适度 ${Math.round(x.mult * 100)}%`; if (x.type === 'beacon' || x.type === 'watch') return `视野 ${Math.round(x.mult * 100)}%`; return '' })
const crew = computed(() => { G(); return g.value.alive().filter(p => p.job === 'craft' && !p.expedition).length })
</script>
<template>
  <template v-if="b">
    <Head :t="d.name + (b.type === 'beacon' ? ` 第 ${b.lvl} 阶` : '')" />
    <div class="pbody">
      <p>{{ d.desc }}</p>
      <div class="bars" v-if="b.progress < 1"><div class="ok"><span>施工进度</span><u><i :style="{ width: b.progress * 100 + '%' }" /></u><b>{{ Math.round(b.progress * 100) }}%</b></div></div>
      <p v-if="b.progress < 1" class="hint">{{ crew ? `${crew} 位工匠轮到这里就会来施工，两个人一起干更快。` : '没有工匠。去「排班」指派一位，工地才会动。' }}</p>
      <div v-if="b.progress >= 1 && d.storm > 0" class="bars"><div :class="b.hp < 40 ? 'bad' : b.hp < 65 ? 'warn' : 'ok'"><span>耐久</span><u><i :style="{ width: b.hp + '%' }" /></u><b>{{ Math.round(b.hp) }}</b></div></div>
      <div v-if="b.type === 'garden' && b.progress >= 1" class="bars"><div class="ok"><span>长势</span><u><i :style="{ width: Math.min(100, b.t * 100) + '%' }" /></u><b>{{ b.t >= 1 ? '可收' : Math.round(b.t * 100) + '%' }}</b></div><div :class="b.store < 0.25 ? 'bad' : 'ok'"><span>照料</span><u><i :style="{ width: Math.min(1, b.store) * 100 + '%' }" /></u><b>{{ b.store < 0.25 ? '缺人' : '还好' }}</b></div></div>
      <p v-if="mults">{{ mults }}</p>
      <p v-if="d.beds">{{ d.beds }} 个铺位。全营地共 {{ g.beds() }} 个，活着的有 {{ g.alive().length }} 人。</p>
      <template v-if="b.type === 'beacon' && b.progress >= 1 && b.lvl < 3"><h3>加高到第 {{ b.lvl + 1 }} 阶</h3><p>{{ b.lvl === 1 ? '搭起木塔，火光能翻过海平线。' : '装上旧灯塔的透镜，夜里会转出一道光柱。' }}</p><Cost :c="BEACON_STAGES[b.lvl].cost" /><button class="cta" @click="upgradeBeacon">开始加高</button></template>
      <button v-if="b.type === 'hall' && b.progress >= 1" class="cta" @click="feast">办一场聚餐</button>
      <button v-if="!(b.type === 'fire')" class="danger" @click="sure ? demolish(b.id) : (sure = true)">{{ sure ? '确定拆掉？只退回一半材料' : '拆除' }}</button>
    </div>
  </template>
  <Head v-else t="已经不在了" />
</template>
