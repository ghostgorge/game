<script setup lang="ts">
import { computed } from 'vue'
import { feast, G, openPanel, refuge, touch } from '../app.ts'
import { T } from '../core/config.ts'
import { BEACON_STAGES, FIRES, HOURS, RATIONS } from '../core/data/defs.ts'
import { ITEMS } from '../core/data/regions.ts'
import Cost from './Cost.vue'
import Head from './Head.vue'
import Icon from './Icon.vue'
import { upgradeBeacon } from '../app.ts'
const g = computed(() => G()), P = computed(() => { G(); return g.value.s.policies })
const set = <K extends 'ration' | 'hours' | 'fire' | 'watch'>(k: K, v: number | boolean) => { (P.value as unknown as Record<string, unknown>)[k] = v; touch() }
const avg = computed(() => { const a = G().alive(); return Math.round(a.reduce((s, p) => s + p.mor, 0) / Math.max(1, a.length)) })
const bl = computed(() => { G(); const b = g.value.s.buildings.find(b => b.type === 'beacon'); return b ? { lvl: g.value.beaconLevel(), work: b.progress < 1, next: b.progress >= 1 && b.lvl < 3 ? BEACON_STAGES[b.lvl] : null } : null })
</script>
<template>
  <Head t="营地的规矩" :sub="`平均心情 ${avg}`" />
  <div class="pbody">
    <h3>口粮</h3><div class="seg"><button v-for="(r, i) in RATIONS" :key="i" :class="{ on: P.ration === i }" @click="set('ration', i)">{{ r.name }}</button></div><p class="hint">{{ RATIONS[P.ration].desc }}</p>
    <h3>工时</h3><div class="seg"><button v-for="(r, i) in HOURS" :key="i" :class="{ on: P.hours === i }" @click="set('hours', i)">{{ r.name }}</button></div><p class="hint">{{ HOURS[P.hours].desc }}</p><div v-if="g.strain > 0.5" class="bars"><div :class="g.strain > 5.5 ? 'bad' : g.strain > 3 ? 'warn' : ''"><Icon n="bolt" :s="16" /><span>劳累</span><u><i :style="{ width: g.strain / T.strainMax * 100 + '%' }" /></u><b>{{ g.strain.toFixed(1) }}</b></div></div>
    <h3>篝火</h3><div class="seg"><button v-for="(r, i) in FIRES" :key="i" :class="{ on: P.fire === i }" @click="set('fire', i)">{{ r.name }}</button></div><p class="hint">{{ FIRES[P.fire].desc }}</p>
    <h3>守夜</h3><div class="seg"><button :class="{ on: !P.watch }" @click="set('watch', false)">都去睡</button><button :class="{ on: P.watch }" @click="set('watch', true)">轮流守夜</button></div><p class="hint">{{ P.watch ? '每晚一个人醒着，野兽偷粮的损失大减，但那个人第二天会累。' : '所有人都能睡好。第 6 天以后，夜里可能会有东西来翻粮食。' }}</p>
    <h3>聚餐</h3><p class="hint">{{ g.built('hall').length ? '吃掉每人两份食物，换来三天半的好心情。五天才能办一次。' : '有了长桌才能办。' }}</p><button v-if="g.built('hall').length" class="cta" @click="feast">办一场聚餐</button>
    <template v-if="g.item('refuge')"><h3>回声洞</h3><p class="hint">{{ g.s.flags.refuge ? '所有人都在洞里。天晴了记得叫大家回来。' : '风暴来时可以全员撤进洞里：人安全了，但营地没人管。' }}</p><button class="cta" @click="refuge">{{ g.s.flags.refuge ? '回营地' : '全员撤进山洞' }}</button></template>
    <h3>求救信标</h3><p class="hint">{{ !g.has('beaconry') ? '船反正会来。但先学会「灯塔原理」把灯点起来，等待会好过很多。' : !bl ? '可以动工了，选一处高地。' : bl.work ? '正在施工。' : bl.lvl >= 3 ? '灯塔级的信标每晚都在转。' : `现在是第 ${bl.lvl} 阶。` }}</p>
    <template v-if="bl?.next"><Cost :c="bl.next.cost" /><button class="cta" @click="upgradeBeacon">加高到第 {{ bl.lvl + 1 }} 阶</button></template><button v-else-if="!bl && g.has('beaconry')" class="cta" @click="openPanel('build')">去建造</button>
    <template v-if="g.s.items.length"><h3>找到的东西</h3><ul class="items"><li v-for="i in g.s.items" :key="i"><b>{{ ITEMS[i].name }}</b>{{ ITEMS[i].desc }}</li></ul></template>
  </div>
</template>
