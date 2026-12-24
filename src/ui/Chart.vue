<script setup lang="ts">
import { computed, ref } from 'vue'
import type { HistoryPoint } from '../core/types.ts'
/** 三张共用横轴的小图。每张只有一条线，标题就是图例；指到某天三张一起读数。 */
const p = defineProps<{ h: HistoryPoint[]; phases?: string[] }>()
const W = 320, H = 62, hov = ref(-1), table = ref(false)
const DEF = [{ k: 'food', n: '口粮够几天', max: 10, u: ' 天' }, { k: 'water', n: '淡水够几天', max: 10, u: ' 天' }, { k: 'mor', n: '平均心情', max: 100, u: '' }] as const
/** 横轴至少 60 天；无尽模式活得更久就跟着往后伸 */
const span = computed(() => Math.max(60, p.h.at(-1)?.d ?? 60)), marks = computed(() => [0, 0.25, 0.5, 0.75, 1].map(k => Math.round(1 + (span.value - 1) * k)))
const X = (d: number) => ((d - 1) / (span.value - 1)) * W
const rows = computed(() => DEF.map(d => { const pts = p.h.map(q => [X(q.d), H - 3 - (Math.min(d.max, q[d.k]) / d.max) * (H - 8)] as const); return { ...d, pts, line: pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('') } }))
const at = computed(() => p.h[hov.value >= 0 ? hov.value : p.h.length - 1])
const move = (e: PointerEvent) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), d = 1 + ((e.clientX - r.left) / r.width) * (span.value - 1); let b = 0; p.h.forEach((q, i) => { if (Math.abs(q.d - d) < Math.abs(p.h[b].d - d)) b = i }); hov.value = b }
const val = (q: HistoryPoint, k: 'food' | 'water' | 'mor') => (k === 'mor' ? String(q.mor) : q[k] > 30 ? '30+' : q[k].toFixed(1))
</script>
<template>
  <div class="chart">
    <p v-if="p.h.length < 2" class="hint">过了头两天，这里会画出口粮、淡水和心情的起伏。</p>
    <template v-else>
      <p class="chd">第 {{ at.d }} 天，{{ at.n }} 人<button class="link" @click="table = !table">{{ table ? '看曲线' : '看数字' }}</button></p>
      <div v-if="!table" class="plots" @pointermove="move" @pointerdown="move" @pointerleave="hov = -1">
        <figure v-for="r in rows" :key="r.k"><figcaption>{{ r.n }}<b>{{ val(at, r.k) }}{{ r.u }}</b></figcaption>
          <div class="pl"><svg :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" role="img" :aria-label="`${r.n}，现在 ${val(at, r.k)}`">
            <path v-for="n in 3" :key="n" :d="`M${X(marks[n])} 0V${H}`" class="gl" /><path :d="`M0 ${H - 3}H${W}`" class="ax" />
            <path :d="r.line" class="ln" /><path v-if="hov >= 0" :d="`M${X(at.d)} 0V${H}`" class="cr" />
          </svg><i class="pt" :style="{ left: (X(at.d) / W) * 100 + '%', top: (r.pts[hov >= 0 ? hov : r.pts.length - 1][1] / H) * 100 + '%' }" /></div></figure>
        <div class="xs"><span v-for="(m, i) in marks" :key="i">{{ i ? m : '第 1 天' }}</span></div>
      </div>
      <div v-else class="tb"><table><thead><tr><th>天</th><th>人</th><th>口粮</th><th>淡水</th><th>心情</th></tr></thead><tbody><tr v-for="q in p.h" :key="q.d"><td>{{ q.d }}</td><td>{{ q.n }}</td><td>{{ val(q, 'food') }}</td><td>{{ val(q, 'water') }}</td><td>{{ q.mor }}</td></tr></tbody></table></div>
    </template>
  </div>
</template>
