<script setup lang="ts">
import { computed } from 'vue'
import { G, research } from '../app.ts'
import { TECH_IDS, TECHS } from '../core/data/defs.ts'
import Cost from './Cost.vue'
import Head from './Head.vue'
import Icon from './Icon.vue'
const cur = computed(() => { const r = G().s.research; return r ? { d: TECHS[r.id], pct: Math.min(100, (r.p / G().techNeed(r.id)) * 100), p: r.p, need: G().techNeed(r.id) } : null })
const cols = computed(() => { const g = G(); return (['工具', '生计', '营地'] as const).map(b => ({ b, list: TECH_IDS.filter(t => TECHS[t].branch === b).map(t => { const d = TECHS[t]; const [k, n] = d.ek; return { t, d, has: g.has(t), cur: g.s.research?.id === t, eu: g.s.eureka.includes(t), got: Math.min(n, Math.floor(g.s.counters[k] ?? 0)), n, need: Math.round(g.techNeed(t)), lock: d.need && !g.has(d.need) ? TECHS[d.need].name : '' } }).sort((a, b) => Number(a.has) - Number(b.has)) })) })
const study = computed(() => { const g = G(); return !!g.built('bench').length && g.alive().some(p => p.job === 'craft') })
</script>
<template>
  <Head t="手艺" :sub="`已掌握 ${G().s.tech.length} 门`" />
  <div class="pbody">
    <div v-if="cur" class="study"><b>正在琢磨：{{ cur.d.name }}</b><u><i :style="{ width: cur.pct + '%' }" /></u><small>灵感 {{ cur.p.toFixed(1) }} / {{ Math.round(cur.need) }}</small></div>
    <p v-else class="note">选一门开始琢磨。没选定时灵感最多攒 40 点。</p>
    <p class="hint">{{ study ? '工匠空下来会在工作台琢磨，灵感来得快。' : '大家日常也会冒出一点灵感；有了工作台和工匠，会快很多。' }}做到「顿悟」里写的事，需要的灵感减半。</p>
    <div class="cols"><section v-for="c in cols" :key="c.b"><h3>{{ c.b }}</h3>
      <button v-for="x in c.list" :key="x.t" class="tech" :class="{ has: x.has, cur: x.cur, lock: x.lock }" :disabled="x.has || x.cur || !!x.lock" @click="research(x.t)">
        <span class="bh"><b>{{ x.d.name }}</b><em v-if="x.has"><Icon n="check" :s="14" />已掌握</em><em v-else-if="x.cur">琢磨中</em><em v-else>灵感 {{ x.need }}</em></span>
        <p>{{ x.d.desc }}</p>
        <template v-if="!x.has"><small class="eu" :class="{ ok: x.eu }"><Icon n="star" :s="12" />{{ x.eu ? '已顿悟，灵感减半' : `顿悟：${x.d.eureka}${x.n > 1 ? `（${x.got}/${x.n}）` : ''}` }}</small><small v-if="x.lock" class="lk">先要会「{{ x.lock }}」</small><Cost v-else-if="!x.cur" :c="x.d.cost" /></template>
      </button></section></div>
  </div>
</template>
