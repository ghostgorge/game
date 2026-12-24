<script setup lang="ts">
import { computed } from 'vue'
import { assign, G, theStage, touch, ui } from '../app.ts'
import { AILMENTS, JOB_IDS, JOBS, SKILLS } from '../core/data/defs.ts'
import { PEOPLE } from '../core/data/people.ts'
import { XP_LV } from '../core/config.ts'
import type { Focus, SkillId } from '../core/types.ts'
import Face from './Face.vue'
import Head from './Head.vue'
import Icon from './Icon.vue'
import { doing, jobIcon, tone } from './text.ts'
const g = computed(() => G())
const p = computed(() => { G(); return g.value.person((ui.sel as { id: string }).id)! })
const d = computed(() => PEOPLE[p.value.id])
const BARS = [['sat', '饱腹', 'hunger'], ['hyd', '水分', 'water'], ['eng', '体力', 'bolt'], ['hp', '健康', 'heart'], ['mor', '心情', 'smile']] as const
const mood = computed(() => { G(); return g.value.moodFactors(p.value).filter(f => Math.abs(f.val) >= 0.6).sort((a, b) => Math.abs(b.val) - Math.abs(a.val)) })
const trend = computed(() => { const t = mood.value.reduce((a, f) => a + f.val, 0); return Math.max(0, Math.min(100, t)) })
const skills = computed(() => { G(); return (Object.keys(SKILLS) as SkillId[]).map(k => { const l = g.value.level(p.value, k), a = XP_LV[l], b = XP_LV[l + 1] ?? a + 1; return { k, n: SKILLS[k], l, pct: l >= 5 ? 100 : ((p.value.xp[k] - a) / (b - a)) * 100 } }).sort((a, b) => b.l - a.l) })
const FOCUS = computed<[Focus, string][]>(() => (p.value.job === 'gather' ? [['auto', '看缺什么'], ['fruit', '野果'], ['fiber', '纤维'], ['herb', '草药']] : p.value.job === 'stone' && g.value.has('mining') ? [['auto', '看缺什么'], ['stone', '石料'], ['ore', '矿石']] : []))
const sea = computed(() => { G(); return !!g.value.s.voyage?.crew.includes(p.value.id) })
const focus = (f: Focus) => { p.value.focus = f; p.value.task = { k: 'idle' }; touch() }
</script>
<template>
  <template v-if="p">
    <Head :t="d.name" :sub="`${d.role}，${d.age} 岁`"><Face :id="p.id" :s="46" :mood="p.mor" /></Head>
    <div class="pbody">
      <p class="doing"><Icon :n="sea ? 'boat' : p.expedition ? 'explore' : jobIcon(p.job)" :s="17" />{{ doing(g, p) }}<button class="link" @click="theStage().focusPerson(p.id)">跟着看</button></p>
      <div class="bars"><div v-for="[k, n, i] in BARS" :key="k" :class="tone(p[k])"><Icon :n="i" :s="16" /><span>{{ n }}</span><u><i :style="{ width: p[k] + '%' }" /></u><b>{{ Math.round(p[k]) }}</b></div></div>
      <ul v-if="p.ail.length" class="ails"><li v-for="a in p.ail" :key="a.id"><b>{{ AILMENTS[a.id].name }}</b><u><i :style="{ width: a.sev + '%' }" /></u><small>{{ AILMENTS[a.id].self > 0 ? '不治会恶化' : '会慢慢好' }}</small></li></ul>
      <h3>岗位</h3>
      <div class="jobgrid"><button v-for="j in JOB_IDS" :key="j" :class="{ on: !p.expedition && p.job === j }" :disabled="!g.jobOpen(j) || g.atSea(p)" :title="JOBS[j].desc" @click="assign(p.id, j)"><Icon :n="jobIcon(j)" :s="19" />{{ JOBS[j].name }}<small v-if="JOBS[j].skill && g.level(p, JOBS[j].skill!)">{{ g.level(p, JOBS[j].skill!) }}</small></button></div>
      <p class="hint">{{ sea ? '出海期间没法换岗位；还没离岸的话，点岗位会取消这趟航程。' : p.expedition ? '正在探索途中，点任何岗位会把人叫回来。' : JOBS[p.job].desc }}</p>
      <div v-if="FOCUS.length && !p.expedition" class="seg sm"><button v-for="[k, n] in FOCUS" :key="k" :class="{ on: p.focus === k }" @click="focus(k)">{{ n }}</button></div>
      <h3>心情从哪来<small>正走向 {{ Math.round(trend) }}</small></h3>
      <ul class="factors"><li v-for="f in mood" :key="f.label" :class="f.val > 0 ? 'up' : 'dn'"><span>{{ f.label }}</span><b>{{ f.val > 0 ? '+' : '−' }}{{ Math.abs(f.val).toFixed(0) }}</b></li></ul>
      <h3>本事</h3>
      <div class="skills"><div v-for="s in skills" :key="s.k"><span>{{ s.n }}</span><em><i v-for="n in 5" :key="n" :class="{ on: n <= s.l }" /></em><u><i :style="{ width: s.pct + '%' }" /></u></div></div>
      <p class="bio"><strong>{{ d.trait }}</strong>{{ d.traitDesc }}</p><p class="bio">{{ d.bio }}</p>
    </div>
  </template>
</template>
