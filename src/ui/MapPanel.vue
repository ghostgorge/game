<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { assign, explore, G, openRegion, openTech, post, road, theStage, ui } from '../app.ts'
import type { MapTab } from '../app.ts'
import { REGION_IDS, REGIONS } from '../core/data/regions.ts'
import { NODES, RES } from '../core/data/defs.ts'
import { PEOPLE } from '../core/data/people.ts'
import { G as N, SIZE } from '../core/island.ts'
import { connected, planRoad, POST_COST, postMax, postYield, roadTo } from '../core/travel.ts'
import type { NodeType, RegionId, ResId } from '../core/types.ts'
import Cost from './Cost.vue'
import CoveTab from './CoveTab.vue'
import Face from './Face.vue'
import Head from './Head.vue'
import Icon from './Icon.vue'
import Res from './Res.vue'
import SeaTab from './SeaTab.vue'
const cv = ref<HTMLCanvasElement>()
const g = computed(() => G())
const TABS: [MapTab, string, string][] = [['isle', '岛上', 'map'], ['sea', '出海', 'boat'], ['cove', '石湾', 'cove']]
const spots = computed(() => { const x = G(); return REGION_IDS.map(id => { const c = x.isl.center(id); return { id, x: (c.x / SIZE + 0.5) * 100, y: (c.z / SIZE + 0.5) * 100, open: x.regionOpen(id), can: x.canExplore(id), crew: x.alive().filter(p => p.expedition === id), post: x.s.outposts[id] ?? 0, claim: x.s.rival.claim === id } }) })
const folk = computed(() => { const x = G(); return x.home().map(p => ({ id: p.id, x: (p.x / SIZE + 0.5) * 100, y: (p.z / SIZE + 0.5) * 100 })) })
const drawKey = computed(() => spots.value.map(s => (s.open ? 1 : 0)).join('') + G().s.roads.reduce((a, r) => a + r.n + 1, 0))
function draw() {
  const c = cv.value; if (!c) return
  const x = G(), I = x.isl, q = c.getContext('2d')!, im = q.createImageData(N, N), D = im.data
  const op = REGION_IDS.map(id => x.regionOpen(id)), pave = new Set<number>(), plan = new Set<number>()
  for (const r of x.s.roads) r.cells.forEach((k, i) => (i < r.n ? pave : plan).add(k))
  for (let k = 0; k < N * N; k++) {
    const p = I.cellPos(k), y = I.height(p.x, p.z), ok = op[I.region[k]]
    let [r, gg, b] = y < -2.5 ? [22, 92, 112] : y < -0.4 ? [44, 138, 150] : y < 0.1 ? [120, 205, 200] : y < 1.4 ? [236, 217, 164] : y > 9.5 ? [140, 138, 134] : [116 - I.soil[k] * 50, 172 - I.soil[k] * 28, 78]
    if (I.inPond(p.x, p.z, 0)) [r, gg, b] = [79, 198, 196]
    if (!ok && y > -0.4) { const l = (r + gg + b) / 3; r = 100 + l * 0.3; gg = 118 + l * 0.3; b = 122 + l * 0.3 }
    if (pave.has(k)) [r, gg, b] = [250, 244, 226]; else if (plan.has(k)) [r, gg, b] = [214, 168, 96]
    const sh = 1 + (I.height(p.x - 1.2, p.z - 1.2) - y) * -0.1; D[k * 4] = r * sh; D[k * 4 + 1] = gg * sh; D[k * 4 + 2] = b * sh; D[k * 4 + 3] = 255
  }
  q.putImageData(im, 0, 0)
}
onMounted(draw); watch([drawKey, cv], draw)
const daily = (l: [ResId | 'insight', number][]) => l.map(([r, n]) => ({ r, n: +n.toFixed(1), name: r === 'insight' ? '灵感' : RES[r].name }))
const sel = computed(() => { const id = ui.region; if (!id || id === 'camp') return null; const x = G(), r = REGIONS[id], lv = x.canExplore(id), open = x.regionOpen(id)
  const cnt = new Map<NodeType, number>(); for (const n of x.s.nodes) if (n.region === id && !n.dead) cnt.set(n.type, (cnt.get(n.type) ?? 0) + 1)
  const pl = x.s.outposts[id] ?? 0, rd = roadTo(x, id), can = open && id !== 'haven'
  return { id, r, lv, open, info: x.exploreInfo(id), cnt: [...cnt], claim: x.s.rival.claim === id,
    post: r.post ? { lv: pl, now: daily(postYield(x, id)), next: pl < 2 ? daily(postYield(x, id, pl + 1)) : [], cost: pl < 2 ? x.adj(POST_COST[pl]) : null, room: Object.keys(x.s.outposts).length < postMax(x) || pl > 0 } : null,
    road: can || (open && id === 'haven') ? { has: rd, done: connected(x, id), pct: rd ? rd.n / rd.cells.length : 0, plan: !rd && x.has('roads') ? planRoad(x, id) : null, know: x.has('roads') } : null,
    crew: x.home().filter(p => p.coma <= 0 && !x.s.voyage?.crew.includes(p.id)).map(p => ({ p, l: x.level(p, 'explore'), risk: x.exploreInfo(id, p).risk, on: p.expedition === id, bed: x.bedridden(p) })).sort((a, b) => a.risk - b.risk) } })
const risk = (v: number) => (v < 0.08 ? '很低' : v < 0.16 ? '不高' : v < 0.28 ? '不小' : '很大')
const send = (id: string, r: RegionId, on: boolean) => (on ? assign(id, G().person(id)!.job === 'rest' ? 'gather' : G().person(id)!.job, -1) : explore(id, r))
const goto = () => { const a = ui.region && theStage().marks.anchors[ui.region]; if (a) theStage().focusOn(a.x, a.z, 40) }
const posts = computed(() => { const x = G(); return { n: Object.keys(x.s.outposts).length, max: postMax(x) } })
</script>
<template>
  <Head t="地图" :sub="`探明 ${spots.filter(s => s.open).length - 1} / ${spots.length - 1} 处，据点 ${posts.n} / ${posts.max}`" />
  <div class="ctabs"><button v-for="[k, n, i] in TABS" :key="k" :class="{ on: ui.mapTab === k }" @click="ui.mapTab = k"><Icon :n="i" :s="17" />{{ n }}</button></div>
  <div v-if="ui.mapTab === 'isle'" class="pbody mapcols">
    <div class="mleft"><div class="minimap"><canvas ref="cv" :width="N" :height="N" />
      <i v-for="f in folk" :key="f.id" class="me" :style="{ left: f.x + '%', top: f.y + '%' }" />
      <button v-for="s in spots" :key="s.id" :class="{ open: s.open, can: s.can === 1, deep: s.can === 2, on: ui.region === s.id, busy: s.crew.length, foe: s.claim }" :style="{ left: s.x + '%', top: s.y + '%' }" @click="s.id === 'camp' ? null : openRegion(s.id)"><Icon v-if="s.post" n="post" :s="13" /><Icon v-if="s.claim" n="swords" :s="13" />{{ s.open || s.can ? REGIONS[s.id].name : '？' }}</button></div>
      <ul class="mkey"><li class="k1">现在能去</li><li class="k2">还能深入</li><li class="k3">已探明</li></ul></div>
    <div class="detail">
    <template v-if="sel">
      <h3 class="rname">{{ sel.open || sel.lv ? sel.r.name : '看不清的地方' }}<button class="link" @click="goto">看过去</button></h3>
      <p>{{ sel.open ? sel.r.found : sel.r.tip }}</p>
      <p v-if="sel.claim" class="note">石湾的人占着这里，在这儿干活只剩一半收成。去「石湾」那一页想办法。</p>
      <p v-if="sel.open && sel.cnt.length" class="yields"><span v-for="[t, n] in sel.cnt" :key="t">{{ NODES[t].name }} {{ n }}</span></p>
      <p v-if="!sel.open && !sel.lv" class="hint">还隔着别的地方，要先探明它的邻居：{{ sel.r.near.filter(n => g.canExplore(n) || g.regionOpen(n)).map(n => REGIONS[n].name).join('、') || '暂时够不着' }}。</p>

      <div v-if="sel.r.perk || sel.post" class="gains" :class="{ dimg: !sel.open }">
        <div v-if="sel.r.perk"><Icon n="star" :s="18" /><span><b>{{ sel.open ? '一直有效' : '探明后一直有效' }}：{{ sel.r.perk.name }}</b>{{ sel.r.perk.desc }}</span></div>
        <div v-if="sel.post"><Icon n="post" :s="18" /><span><b>{{ sel.post.lv ? `${sel.r.post!.name}${sel.post.lv > 1 ? '（扩建过）' : ''}` : `${sel.open ? '可以' : '探明后能'}设据点：${sel.r.post!.name}` }}</b><span class="yl">每天<template v-for="y in sel.post.lv ? sel.post.now : sel.post.next" :key="y.r"><Res :r="y.r" :s="17" />{{ y.name }} {{ y.n }}</template></span></span></div>
      </div>
      <template v-if="sel.open">
        <div v-if="sel.post?.cost" class="act2"><div><b>{{ sel.post.lv ? '扩建据点' : '设据点' }}</b><small v-if="sel.post.lv">每天 {{ sel.post.next.map(y => `${y.name} ${y.n}`).join('，') }}</small><Cost :c="sel.post.cost" /></div><button class="cta sm" :disabled="!sel.post.room || !g.canPay(sel.post.cost)" @click="post(sel.id)">{{ !sel.post.room ? '人手照看不过来' : sel.post.lv ? '扩建' : '设立' }}</button></div>
        <div v-if="sel.road" class="act2">
          <div v-if="sel.road.done"><b>路已修通</b><small>路上快一倍多{{ sel.post ? '，据点产出 +60%' : '' }}{{ g.built('garage').length ? '，车能跑到这里' : '' }}</small></div>
          <div v-else-if="sel.road.has"><b>正在修路 {{ Math.round(sel.road.pct * 100) }}%</b><small>工匠会一段一段铺过去</small></div>
          <div v-else-if="sel.road.plan"><b>修一条路过去</b><small>路上快一倍多{{ sel.post ? '，据点产出 +60%' : '' }}；要铺 {{ sel.road.plan.fresh }} 段</small><Cost :c="{ stone: sel.road.plan.stone, wood: sel.road.plan.wood }" /></div>
          <div v-else><b>修一条路过去</b><small>先要学会「铺路」</small></div>
          <button v-if="sel.road.plan" class="cta sm" :disabled="!g.canPay({ stone: sel.road.plan.stone, wood: sel.road.plan.wood })" @click="road(sel.id)">修路</button><button v-else-if="!sel.road.know" class="ghost sm" @click="openTech('roads')">去看手艺</button>
        </div>
      </template>
      <template v-if="sel.lv">
        <h3>{{ sel.lv === 2 ? `深入：${sel.r.deep!.title}` : '派人去探路' }}</h3>
        <p class="yields"><span><Icon n="route" :s="15" />单程 {{ Math.round(sel.info.dist) }} 米</span><span><Icon n="explore" :s="15" />来回约 {{ sel.info.hours.toFixed(0) }} 小时</span><Cost v-if="sel.lv === 2" :c="sel.info.cost" /></p>
        <p class="hint">{{ sel.lv === 2 ? '再往里走一步，会找到独一份的东西和沈渡的一页日记。' : '除了带回物资和灵感，每处地方都还藏着一样意外的东西，每局都不一样。' }}</p>
        <div class="picks"><button v-for="c in sel.crew" :key="c.p.id" :class="{ on: c.on }" :disabled="c.bed" @click="send(c.p.id, sel.id, c.on)"><Face :id="c.p.id" :s="38" :mood="c.p.mor" /><span>{{ PEOPLE[c.p.id].name }}<small>{{ c.on ? '已在路上，点此叫回' : c.bed ? '下不了床' : `受伤风险${risk(c.risk)} ${Math.round(c.risk * 100)}%` }}</small></span></button></div>
        <p class="hint">两个人结伴，风险减半。探路的人不干活，还要带一份口粮。</p>
      </template>
      <p v-else-if="sel.open" class="hint">{{ sel.r.deep ? '这里已经彻底摸清了。' : '这里没有更多秘密了，好好利用它。' }}</p>
    </template>
    <template v-else>
      <h3 class="rname">探明一处，得三样好处</h3>
      <ul class="why3"><li><Icon n="gift" :s="20" /><span><b>立即所得</b>一批物资和灵感，外加一样意外的发现</span></li><li><Icon n="star" :s="20" /><span><b>一直有效</b>每处地方都有自己的长处，全岛受益</span></li><li><Icon n="post" :s="20" /><span><b>细水长流</b>设据点，每天送东西回来；修了路，产出再加六成</span></li></ul>
      <p class="hint">点地图上的名字。黄色是现在就能去的，蓝色是还能再深入的。</p>
    </template>
    </div>
  </div>
  <SeaTab v-else-if="ui.mapTab === 'sea'" /><CoveTab v-else />
</template>
