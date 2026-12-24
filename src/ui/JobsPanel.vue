<script setup lang="ts">
import { computed } from 'vue'
import { assign, autoAssign, G, select, toggleAuto } from '../app.ts'
import { JOB_IDS, JOBS } from '../core/data/defs.ts'
import { PEOPLE } from '../core/data/people.ts'
import { REGIONS } from '../core/data/regions.ts'
import type { JobId } from '../core/types.ts'
import Face from './Face.vue'
import Head from './Head.vue'
import Icon from './Icon.vue'
import { jobIcon } from './text.ts'
const g = computed(() => G())
const rows = computed(() => { const x = G(); return x.alive().map(p => ({ p, bed: x.bedridden(p), sea: !!x.s.voyage?.crew.includes(p.id), cells: JOB_IDS.map(j => ({ j, l: JOBS[j].skill ? x.level(p, JOBS[j].skill!) : 0, on: !p.expedition && p.job === j, dis: !x.jobOpen(j) })) })) })
const cnt = computed(() => { const x = G(), o = {} as Record<JobId, number>; for (const j of JOB_IDS) o[j] = x.alive().filter(p => p.job === j && !p.expedition).length; return o })
</script>
<template>
  <Head t="排班" sub="格子里的点数是熟练度"><button class="cta sm" @click="autoAssign">按建议排</button></Head>
  <div class="pbody">
    <div class="grid" role="table" :style="{ '--jobs': JOB_IDS.length }">
      <div class="gh"><span /><b v-for="j in JOB_IDS" :key="j" :class="{ off: !g.jobOpen(j) }" :title="JOBS[j].desc"><Icon :n="jobIcon(j)" :s="19" /><small>{{ JOBS[j].name }}</small><em>{{ cnt[j] || '' }}</em></b></div>
      <div v-for="r in rows" :key="r.p.id" class="gr">
        <button class="gp" @click="select({ k: 'person', id: r.p.id }, true)"><Face :id="r.p.id" :s="34" :mood="r.p.mor" /><span>{{ PEOPLE[r.p.id].name }}</span></button>
        <button v-for="c in r.cells" :key="c.j" class="gc" :class="{ on: c.on, off: c.dis, soft: !!r.p.expedition || r.sea }" :disabled="c.dis || r.sea" :aria-label="`${PEOPLE[r.p.id].name}：${JOBS[c.j].name}，熟练 ${c.l}`" :aria-pressed="c.on" @click="assign(r.p.id, c.j)"><i v-for="n in c.l" :key="n" /><Icon v-if="c.on && !c.l" n="check" :s="14" /></button>
        <p v-if="r.p.expedition || r.bed || r.sea" class="gnote">{{ r.sea ? '出海去了，回来再接着干' : r.p.coma > 0 ? '昏迷中' : r.bed ? '病得下不了床，会自己去躺着' : `正在探索${REGIONS[r.p.expedition!].name}，点别的岗位会叫回来` }}</p>
      </div>
    </div>
    <button class="autob" :aria-pressed="!!g.s.flags.autojobs" @click="toggleAuto"><i :class="{ on: g.s.flags.autojobs }" /><span><b>每天清晨自动排班</b>按当时的缺口重新分派；你点名去某处干活的人不会动</span></button>
    <p class="hint">岗位定一次就会一直做下去：自己去、自己背回来、饿了自己吃。只有形势变了，才需要你重新安排。</p>
  </div>
</template>
