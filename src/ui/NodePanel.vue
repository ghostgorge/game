<script setup lang="ts">
import { computed } from 'vue'
import { assign, G, ui } from '../app.ts'
import { JOBS, NODES, RES } from '../core/data/defs.ts'
import { PEOPLE } from '../core/data/people.ts'
import { REGIONS } from '../core/data/regions.ts'
import Face from './Face.vue'
import Head from './Head.vue'
import { num } from './text.ts'
const g = computed(() => G())
const n = computed(() => { G(); return g.value.nodeById((ui.sel as { id: number }).id) })
const d = computed(() => NODES[n.value!.type])
const crew = computed(() => { G(); const x = n.value!, j = d.value.job, s = JOBS[j].skill; return g.value.alive().filter(p => p.coma <= 0).map(p => ({ p, l: s ? g.value.level(p, s) : 0, here: p.job === j && p.nodePin === x.id })).sort((a, b) => b.l - a.l) })
const note = computed(() => { const t = n.value!.type, k = n.value!.amt / n.value!.max; return t === 'fish' ? (k < 0.4 ? '鱼已经不多了，再捞下去很久都缓不过来。' : k < 0.7 ? '鱼少了一些，让它歇两天会恢复。' : '鱼群兴旺，正是长得最慢的时候，放心捕。') : t === 'boar' ? '野猪会反扑，狩猎很容易受伤。留几头，它们会自己繁衍。' : t === 'scrap' ? '拆完就没有了。' : t === 'tree' ? '砍倒之后十八天才会长回来。' : t === 'spring' ? '每天都会涌出来，旱季会少很多。' : t === 'rock' ? '恢复得极慢，用完要去别处。' : t === 'vein' ? '矿石炼成铁锭，才盖得起楼房、造得出机器。地震以后会露出新的矿脉。' : '摘完会慢慢再长。' })
</script>
<template>
  <template v-if="n">
    <Head :t="d.name" :sub="REGIONS[n.region].name" />
    <div class="pbody">
      <div class="bars"><div :class="n.amt / n.max < 0.3 ? 'warn' : 'ok'"><span>{{ d.res ? RES[d.res].name : '' }}</span><u><i :style="{ width: (n.amt / n.max) * 100 + '%' }" /></u><b>{{ num(n.amt) }}/{{ n.max }}</b></div></div>
      <p>{{ note }}</p>
      <template v-if="g.jobOpen(d.job)"><h3>派谁专门来这里{{ JOBS[d.job].name }}</h3>
        <div class="picks"><button v-for="c in crew" :key="c.p.id" :class="{ on: c.here }" @click="assign(c.p.id, d.job, n.id)"><Face :id="c.p.id" :s="38" :mood="c.p.mor" /><span>{{ PEOPLE[c.p.id].name }}<small>{{ JOBS[c.p.job].name }}中 · {{ JOBS[d.job].skill ? `熟练 ${c.l}` : '' }}</small></span></button></div></template>
      <p v-else class="hint">还不会{{ JOBS[d.job].name }}。{{ d.job === 'hunt' ? '先琢磨出「长矛」。' : n.type === 'vein' ? '先琢磨出「石镐与采矿」。' : '' }}</p>
    </div>
  </template>
</template>
