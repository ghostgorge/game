<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { closeAll, dropPlan, G, planTo, research, ui } from '../app.ts'
import { BUILDINGS, BUILDING_IDS, TECHS, TECH_IDS } from '../core/data/defs.ts'
import { BRANCHES, chainTo, COLS, TREE_ROWS } from '../core/data/techs.ts'
import type { Branch } from '../core/data/techs.ts'
import { LEVELS } from '../core/data/levels.ts'
import type { BuildingId, TechId } from '../core/types.ts'
import { buildingThumb } from '../render/thumbs.ts'
import Cost from './Cost.vue'
import Icon, { TECH_ICON } from './Icon.vue'
import Res from './Res.vue'

const narrow = ui.narrow
// 版面：一列一个阶段，一行一条链。节点之间的空当留给箭头走线
const NW = narrow ? 112 : 136, NH = narrow ? 50 : 48, GX = narrow ? 34 : 44, GY = narrow ? 14 : 13, LEFT = narrow ? 8 : 116, TOP = 34
const X = (c: number) => LEFT + c * (NW + GX), Y = (r: number) => TOP + r * (NH + GY)
const W = X(COLS.length - 1) + NW + 18, H = Y(TREE_ROWS - 1) + NH + 14
const branches = Object.entries(BRANCHES).map(([k, v]) => ({ k: k as Branch, ...v, y: Y(v.rows[0]) - GY / 2, h: (v.rows[1] - v.rows[0] + 1) * (NH + GY) }))

/** 走线：同一行直接连；要换行的先进目标列前面的竖井，再横着进去。竖井里按行区间分道，避免叠在一起 */
interface Edge { from: TechId; to: TechId; d: string; ax: number; ay: number }
const edges: Edge[] = (() => {
  const at = new Set(TECH_IDS.map(t => TECHS[t].col + '_' + TECHS[t].row)), out: Edge[] = [], used: { a: number; b: number; src: string; k: number }[][] = COLS.map(() => [])
  const lane = (c: number, a: number, b: number, src: string) => {
    const L = used[c], same = L.find(u => u.src === src)
    if (same) { same.a = Math.min(same.a, a); same.b = Math.max(same.b, b); return same.k }
    let k = 0; while (L.some(u => u.k === k && a <= u.b && b >= u.a)) k++
    L.push({ a, b, src, k }); return k
  }
  const r = 6, line = (p: [number, number][]) => { let d = `M${p[0][0]} ${p[0][1]}`; for (let i = 1; i < p.length; i++) { const [x, y] = p[i], n = p[i + 1]; if (!n) { d += `L${x} ${y}`; break } const [px, py] = p[i - 1], q = Math.min(r, Math.hypot(x - px, y - py) / 2, Math.hypot(n[0] - x, n[1] - y) / 2); d += `L${x - Math.sign(x - px) * q} ${y - Math.sign(y - py) * q}Q${x} ${y} ${x + Math.sign(n[0] - x) * q} ${y + Math.sign(n[1] - y) * q}` } return d }
  const jobs = TECH_IDS.flatMap(t => TECHS[t].need.map(n => ({ t, n }))).sort((a, b) => Math.abs(TECHS[a.t].row - TECHS[a.n].row) - Math.abs(TECHS[b.t].row - TECHS[b.n].row))
  for (const { t, n } of jobs) {
    const A = TECHS[n], B = TECHS[t], x0 = X(A.col) + NW, y0 = Y(A.row) + NH / 2, x1 = X(B.col), y1 = Y(B.row) + NH / 2
    let blocked = false; for (let c = A.col + 1; c < B.col; c++) if (at.has(c + '_' + A.row)) blocked = true
    const pts: [number, number][] = [[x0, y0]]
    if (A.row === B.row && !blocked) pts.push([x1 - 7, y1])
    else if (!blocked) { const k = lane(B.col, Math.min(A.row, B.row), Math.max(A.row, B.row), n), gx = x1 - 13 - k * 6; pts.push([gx, y0], [gx, y1], [x1 - 7, y1]) }
    else { // 中间有别的手艺挡着：贴着行与行之间的缝走
      const dn = B.row > A.row ? 1 : B.row < A.row ? -1 : -1, yl = y0 + dn * (NH / 2 + GY / 2), gx0 = x0 + 9
      if (A.row === B.row) { const gx = x1 - 13; pts.push([gx0, y0], [gx0, yl], [gx, yl], [gx, y1], [x1 - 7, y1]) }
      else { const k = lane(B.col, Math.min(A.row, B.row), Math.max(A.row, B.row), n), gx = x1 - 13 - k * 6; pts.push([gx0, y0], [gx0, yl], [gx, yl], [gx, y1], [x1 - 7, y1]) }
    }
    out.push({ from: n, to: t, d: line(pts), ax: x1 - 1, ay: y1 })
  }
  return out
})()

const g = computed(() => G()), hover = ref<TechId | null>(null)
const pick = computed<TechId>(() => ui.tech ?? g.value.s.research?.id ?? TECH_IDS.find(t => g.value.techOpen(t) && !g.value.has(t)) ?? 'axe')
const chain = computed(() => chainTo(pick.value, t => G().has(t)))
/** 高亮：选中的这门往回一直到根 */
const lit = computed(() => { const s = new Set<TechId>(), walk = (t: TechId) => { if (s.has(t)) return; s.add(t); TECHS[t].need.forEach(walk) }; walk(hover.value ?? pick.value); return s })
const nodes = computed(() => { const x = G(), plan = x.s.plan ?? []; return TECH_IDS.map(t => {
  const d = TECHS[t], has = x.has(t), cur = x.s.research?.id === t, open = !has && x.techOpen(t), need = x.techNeed(t), p = cur ? x.s.research!.p : x.s.flags['rs_' + t] ?? 0
  const [k, n] = d.ek, got = Math.min(n, Math.floor(x.s.counters[k] ?? 0))
  return { t, d, has, cur, open, eu: x.s.eureka.includes(t), pct: has ? 100 : Math.min(100, (p / need) * 100), need: Math.round(need), got, n, plan: plan.indexOf(t), pay: x.canPay(d.cost) || p > 0, st: has ? 'has' : cur ? 'cur' : open ? 'open' : 'lock' }
}) })
const by = computed(() => new Map(nodes.value.map(n => [n.t, n])))
const wires = computed(() => edges.map(e => { const a = by.value.get(e.from)!, b = by.value.get(e.to)!; return { ...e, st: b.has ? 'has' : a.has ? 'go' : 'lock', hot: lit.value.has(e.from) && lit.value.has(e.to) } }).sort((a, b) => Number(a.hot) - Number(b.hot)))
const sel = computed(() => by.value.get(pick.value)!)
/** 学会以后能盖什么、能把什么升上去 */
const unlocks = computed(() => { const t = pick.value, o: { type: BuildingId; lvl: number; name: string; note: string }[] = []
  for (const b of BUILDING_IDS) { if (BUILDINGS[b].tech === t) o.push({ type: b, lvl: 1, name: BUILDINGS[b].name, note: '可以建造' }); LEVELS[b].forEach((l, i) => { if (i && l.tech === t) o.push({ type: b, lvl: i + 1, name: l.name, note: `${LEVELS[b][i - 1].name}可以升级` }) }) }
  return o })
const next = computed(() => TECH_IDS.filter(t => TECHS[t].need.includes(pick.value)))
const cur = computed(() => { const x = G(), r = x.s.research; return r ? { n: TECHS[r.id].name, pct: Math.min(100, (r.p / x.techNeed(r.id)) * 100), p: r.p, need: x.techNeed(r.id) } : null })
const plan = computed(() => (G().s.plan ?? []).filter(t => !G().has(t)))
const study = computed(() => { const x = G(); return !!x.built('bench').length && x.alive().some(p => p.job === 'craft') })
const costs = computed(() => { const sum: Record<string, number> = {}; for (const t of chain.value) if (g.value.s.flags['rs_' + t] === undefined && g.value.s.research?.id !== t) for (const [k, v] of Object.entries(TECHS[t].cost)) sum[k] = (sum[k] ?? 0) + v!; return sum })
const total = computed(() => Math.round(chain.value.reduce((a, t) => a + g.value.techNeed(t), 0)))
const sheet = ref(!!ui.tech || !narrow)
const tap = (t: TechId) => { ui.tech = t; sheet.value = true }
const box = ref<HTMLElement>()
const reveal = (t: TechId, smooth = false) => { const e = box.value; if (e) e.scrollTo({ left: X(TECHS[t].col) - e.clientWidth / 2 + NW / 2, top: Y(TECHS[t].row) - e.clientHeight / 2, behavior: smooth ? 'smooth' : 'auto' }) }
const jump = (b: { rows: [number, number] }) => box.value?.scrollTo({ top: Y(b.rows[0]) - TOP - 4, left: 0, behavior: 'smooth' })
onMounted(() => nextTick(() => reveal(pick.value)))
</script>
<template>
  <div class="tree">
    <header class="thead">
      <h2>手艺树<small>已掌握 {{ g.s.tech.length }} / {{ TECH_IDS.length }}</small></h2>
      <div v-if="cur" class="tnow"><Res r="insight" :s="26" /><span><b>正在琢磨 {{ cur.n }}</b><u><i :style="{ width: cur.pct + '%' }" /></u></span><em>{{ cur.p.toFixed(0) }} / {{ Math.round(cur.need) }}</em></div>
      <div v-else-if="g.s.tech.length >= TECH_IDS.length" class="tnow"><Res r="insight" :s="26" /><span><b>精进第 {{ g.mastery }} 重，野外产量 +{{ g.mastery * 2 }}%</b><u><i :style="{ width: Math.min(100, g.s.insight / g.masteryNeed() * 100) + '%' }" /></u></span></div>
      <div v-else class="tnow idle"><Res r="insight" :s="26" /><span><b>还没选定手艺</b><small>灵感先攒着，最多 40 点</small></span><em>{{ g.s.insight.toFixed(0) }}</em></div>
      <ul class="tkey"><li class="has">已会</li><li class="open">能学</li><li class="lock">缺前置</li></ul>
      <button class="iconb" aria-label="关闭手艺树" @click="closeAll"><Icon n="close" /></button>
    </header>
    <nav v-if="narrow" class="tjump"><button v-for="b in branches" :key="b.k" @click="jump(b)"><Icon :n="TECH_ICON[b.icon.slice(5) as TechId]" :s="16" />{{ b.k }}</button></nav>
    <div class="tmain" :class="{ opened: sheet }">
      <div ref="box" class="tbox"><div class="tcanvas" :style="{ width: W + 'px', height: H + 'px' }">
        <div v-for="b in branches" :key="b.k" class="tband" :style="{ top: b.y + 'px', height: b.h + 'px' }"><span v-if="!narrow"><Icon :n="TECH_ICON[b.icon.slice(5) as TechId]" :s="22" /><b>{{ b.k }}</b></span></div>
        <div v-for="(c, i) in COLS" :key="c" class="tcol" :style="{ left: X(i) + 'px', width: NW + 'px' }"><b>{{ c }}</b><Icon v-if="i < COLS.length - 1" n="right" :s="13" /></div>
        <svg :width="W" :height="H" class="twires" aria-hidden="true"><g v-for="e in wires" :key="e.from + e.to" :class="[e.st, { hot: e.hot }]"><path :d="e.d" /><path v-if="e.st === 'go'" :d="e.d" class="flow" /><path :d="`M${e.ax} ${e.ay}l-8 -4.500v9z`" class="ah" /></g></svg>
        <button v-for="n in nodes" :key="n.t" class="tn" :class="[n.st, { on: n.t === pick, hot: lit.has(n.t) }]" :style="{ left: X(n.d.col) + 'px', top: Y(n.d.row) + 'px', width: NW + 'px', height: NH + 'px' }" :aria-label="`${n.d.name}，${n.has ? '已掌握' : n.cur ? '琢磨中' : n.open ? '可以学' : '缺前置'}`" @click="tap(n.t)" @dblclick="n.open && research(n.t)" @pointerenter="hover = n.t" @pointerleave="hover = null">
          <span class="ti"><Icon :n="TECH_ICON[n.t]" :s="22" /></span>
          <span class="tt"><b>{{ n.d.name }}</b><small v-if="n.has">已会</small><small v-else-if="n.cur">{{ Math.floor(n.pct) }}%</small><small v-else :class="{ eu: n.eu }"><Icon v-if="n.eu" n="star" :s="11" />{{ n.need }}<template v-if="!n.eu && n.got > 0 && n.n > 1"> · 顿悟 {{ n.got }}/{{ n.n }}</template></small></span>
          <Icon v-if="n.has" n="check" :s="14" class="tk" /><i v-if="n.plan >= 0 && !n.has" class="tp">{{ n.plan + 1 }}</i>
          <u v-if="!n.has && n.pct > 0"><i :style="{ width: n.pct + '%' }" /></u>
        </button>
      </div></div>
      <aside v-if="sheet" class="tside" :key="sel.t">
        <button v-if="narrow" class="iconb tclose" aria-label="收起" @click="sheet = false"><Icon n="down" /></button>
        <div class="tbig" :class="sel.st"><span class="ti"><Icon :n="TECH_ICON[sel.t]" :s="34" /></span><div><small>{{ sel.d.branch }} · {{ COLS[sel.d.col] }}</small><h3>{{ sel.d.name }}</h3></div></div>
        <p class="tdesc">{{ sel.d.desc }}</p>
        <div v-if="unlocks.length" class="tun"><div v-for="u in unlocks" :key="u.type + u.lvl"><img :src="buildingThumb(u.type, u.lvl, 128)" alt="" width="60" height="60"><span><b>{{ u.name }}</b><small>{{ u.note }}</small></span></div></div>
        <template v-if="!sel.has">
          <p class="teu" :class="{ ok: sel.eu }"><Icon n="star" :s="16" /><span><b>{{ sel.eu ? '已顿悟，灵感减半' : '顿悟能省一半灵感' }}</b>{{ sel.d.eureka }}<template v-if="!sel.eu && sel.n > 1">（{{ sel.got }}/{{ sel.n }}）</template></span></p>
          <template v-if="sel.cur"><div class="tprog"><u><i :style="{ width: sel.pct + '%' }" /></u><b>{{ Math.floor(sel.pct) }}%</b></div><p class="hint">{{ study ? '工匠空下来会去工作台琢磨，灵感来得快。' : '大家日常会冒出一点灵感。有工作台和工匠会快很多。' }}</p></template>
          <template v-else-if="sel.open"><div class="tneed"><span><Res r="insight" :s="20" />{{ sel.need }}</span><Cost :c="sel.d.cost" /></div><button class="cta" :disabled="!sel.pay" @click="research(sel.t)">{{ sel.pay ? (cur ? '改学这门' : '开始琢磨') : '材料不够' }}</button></template>
          <template v-else>
            <h4>学到这里还差 {{ chain.length }} 门</h4>
            <ol class="tchain"><template v-for="(t, i) in chain" :key="t"><li><button :class="by.get(t)!.st" @click="tap(t); reveal(t, true)"><Icon :n="TECH_ICON[t]" :s="16" />{{ TECHS[t].name }}</button></li><li v-if="i < chain.length - 1" class="ar"><Icon n="arrow" :s="14" /></li></template></ol>
            <div class="tneed"><span><Res r="insight" :s="20" />共 {{ total }}</span><Cost :c="costs" /></div>
            <button class="cta" @click="planTo(sel.t)">按这条路一直学过去</button>
          </template>
        </template>
        <div v-if="next.length" class="tnext"><h4>学会以后通往</h4><button v-for="t in next" :key="t" :class="by.get(t)!.st" @click="tap(t); reveal(t, true)"><Icon :n="TECH_ICON[t]" :s="16" />{{ TECHS[t].name }}</button></div>
        <div v-if="plan.length" class="tplan"><h4>学习路线<button class="link" @click="dropPlan">取消</button></h4><p>{{ plan.map(t => TECHS[t].name).join(' → ') }}</p></div>
      </aside>
    </div>
  </div>
</template>
