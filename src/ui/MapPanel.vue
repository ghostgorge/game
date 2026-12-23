<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { assign, explore, G, openRegion, theStage, ui } from '../app.ts'
import { REGION_IDS, REGIONS } from '../core/data/regions.ts'
import { NODES } from '../core/data/defs.ts'
import { PEOPLE } from '../core/data/people.ts'
import { G as N, SIZE } from '../core/island.ts'
import type { NodeType, RegionId } from '../core/types.ts'
import Cost from './Cost.vue'
import Face from './Face.vue'
import Head from './Head.vue'
import Icon from './Icon.vue'
const cv = ref<HTMLCanvasElement>()
const g = computed(() => G())
const spots = computed(() => { const x = G(); return REGION_IDS.map(id => { const c = x.isl.center(id); return { id, x: (c.x / SIZE + 0.5) * 100, y: (c.z / SIZE + 0.5) * 100, open: x.regionOpen(id), can: x.canExplore(id), crew: x.alive().filter(p => p.expedition === id) } }) })
const folk = computed(() => { const x = G(); return x.alive().map(p => ({ id: p.id, x: (p.x / SIZE + 0.5) * 100, y: (p.z / SIZE + 0.5) * 100 })) })
const openKey = computed(() => spots.value.map(s => (s.open ? 1 : 0)).join(''))
function draw() {
  const c = cv.value; if (!c) return
  const I = G().isl, q = c.getContext('2d')!, im = q.createImageData(N, N), D = im.data
  const op = REGION_IDS.map(id => G().regionOpen(id))
  for (let k = 0; k < N * N; k++) {
    const p = I.cellPos(k), y = I.height(p.x, p.z), ok = op[I.region[k]]
    let [r, gg, b] = y < -2.5 ? [22, 92, 112] : y < -0.4 ? [44, 138, 150] : y < 0.1 ? [120, 205, 200] : y < 1.4 ? [236, 217, 164] : y > 9.5 ? [140, 138, 134] : [116 - I.soil[k] * 50, 172 - I.soil[k] * 28, 78]
    if (I.inPond(p.x, p.z, 0)) [r, gg, b] = [79, 198, 196]
    if (!ok && y > -0.4) { const l = (r + gg + b) / 3; r = 100 + l * 0.3; gg = 118 + l * 0.3; b = 122 + l * 0.3 }
    const sh = 1 + (I.height(p.x - 1.2, p.z - 1.2) - y) * -0.1; D[k * 4] = r * sh; D[k * 4 + 1] = gg * sh; D[k * 4 + 2] = b * sh; D[k * 4 + 3] = 255
  }
  q.putImageData(im, 0, 0)
}
onMounted(draw); watch(openKey, draw)
const sel = computed(() => { const id = ui.region; if (!id) return null; const x = G(), r = REGIONS[id], lv = x.canExplore(id), open = x.regionOpen(id)
  const cnt = new Map<NodeType, number>(); for (const n of x.s.nodes) if (n.region === id && !n.dead) cnt.set(n.type, (cnt.get(n.type) ?? 0) + 1)
  return { id, r, lv, open, info: x.exploreInfo(id), cnt: [...cnt], crew: x.alive().map(p => ({ p, l: x.level(p, 'explore'), risk: x.exploreInfo(id, p).risk, on: p.expedition === id, bed: x.bedridden(p) })).sort((a, b) => a.risk - b.risk) } })
const risk = (v: number) => (v < 0.08 ? '很低' : v < 0.16 ? '不高' : v < 0.28 ? '不小' : '很大')
const send = (id: string, r: RegionId, on: boolean) => (on ? assign(id, G().person(id)!.job === 'rest' ? 'gather' : G().person(id)!.job, -1) : explore(id, r))
const goto = () => { const a = ui.region && theStage().marks.anchors[ui.region]; if (a) theStage().focusOn(a.x, a.z, 40) }
</script>
<template>
  <Head t="探索" :sub="`探明 ${spots.filter(s => s.open).length - 1} / 9 处`" />
  <div class="pbody mapcols">
    <div class="minimap"><canvas ref="cv" :width="N" :height="N" />
      <i v-for="f in folk" :key="f.id" class="me" :style="{ left: f.x + '%', top: f.y + '%' }" />
      <button v-for="s in spots" :key="s.id" :class="{ open: s.open, can: s.can === 1, deep: s.can === 2, on: ui.region === s.id, busy: s.crew.length }" :style="{ left: s.x + '%', top: s.y + '%' }" @click="s.id === 'camp' ? null : openRegion(s.id)">{{ s.open || s.can ? REGIONS[s.id].name : '？' }}</button></div>
    <div class="detail">
    <template v-if="sel">
      <h3 class="rname">{{ sel.open || sel.lv ? sel.r.name : '看不清的地方' }}<button class="link" @click="goto">看过去</button></h3>
      <p>{{ sel.open ? sel.r.found : sel.r.tip }}</p>
      <p v-if="sel.open" class="yields"><span v-for="[t, n] in sel.cnt" :key="t">{{ NODES[t].name }} {{ n }}</span></p>
      <p v-if="!sel.open && !sel.lv" class="hint">还隔着别的地方，要先探明它的邻居：{{ sel.r.near.filter(n => g.canExplore(n) || g.regionOpen(n)).map(n => REGIONS[n].name).join('、') || '暂时够不着' }}。</p>
      <template v-if="sel.lv">
        <h3>{{ sel.lv === 2 ? `深入：${sel.r.deep!.title}` : '派人去探路' }}</h3>
        <p class="yields"><span><Icon n="map" :s="15" />单程 {{ Math.round(sel.info.dist) }} 米</span><span><Icon n="explore" :s="15" />来回约 {{ sel.info.hours.toFixed(0) }} 小时</span><Cost v-if="sel.lv === 2" :c="sel.info.cost" /></p>
        <div class="picks"><button v-for="c in sel.crew" :key="c.p.id" :class="{ on: c.on }" :disabled="c.bed" @click="send(c.p.id, sel.id, c.on)"><Face :id="c.p.id" :s="38" :mood="c.p.mor" /><span>{{ PEOPLE[c.p.id].name }}<small>{{ c.on ? '已在路上，点此叫回' : c.bed ? '下不了床' : `受伤风险${risk(c.risk)} ${Math.round(c.risk * 100)}%` }}</small></span></button></div>
        <p class="hint">两个人结伴，风险减半。探路的人不干活，还要带一份口粮。</p>
      </template>
      <p v-else-if="sel.open && sel.id !== 'camp'" class="hint">{{ sel.r.deep ? '这里已经彻底摸清了。' : '这里没有更多秘密了，好好利用它。' }}</p>
    </template>
    <p v-else class="hint">点地图上的名字。黄色是现在就能去的，蓝色是还能再深入的。</p>
    </div>
  </div>
</template>
