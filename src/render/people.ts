import * as THREE from 'three'
import type { Game } from '../core/game.ts'
import type { Person, ResId } from '../core/types.ts'
import { PEOPLE } from '../core/data/people.ts'
import { bedInside, bedSpot } from '../core/data/beds.ts'
import { Kit, plain } from './geo.ts'
import { vehicleGeo } from './models.ts'
import { Structures } from './structures.ts'

const MAT = plain()
const mesh = (k: Kit) => { const m = new THREE.Mesh(k.build(), MAT); m.castShadow = true; return m }
const CARRY: Partial<Record<ResId, string>> = { wood: '#8f6b46', stone: '#8c8f96', water: '#58b7d8', fruit: '#e8743a', fish: '#5f9fbd', fiber: '#a9bf5c', scrap: '#7c6a5f', herb: '#4fae7c', meat: '#b5544a', ore: '#e0703a', ingot: '#c4d0d8', parts: '#8fa3ae' }
/** 能装车的活：木料、石头、矿石、废铁 */
const HAULS = new Set(['wood', 'stone', 'salvage'])
/** 露天睡觉的人身下铺一张草席 */
const MATG = new Kit().box(0.78, 0.07, 1.78, '#d6b874', { p: [0, 0.05, 0], j: 0.04 }).box(0.8, 0.03, 0.09, '#b5904e', { p: [0, 0.095, 0.55] }).box(0.8, 0.03, 0.09, '#b5904e', { p: [0, 0.095, -0.5] }).box(0.5, 0.13, 0.22, '#efe6d2', { p: [0, 0.13, -0.74], j: 0.03 }).build()
const CAPE = new Kit().cone(0.42, 0.2, 9, '#c9a85f', { p: [0, 1.6, 0] }).cyl(0.2, 0.36, 0.62, 9, '#b5904e', { p: [0, 0.86, -0.02] }).build()

interface Rig { root: THREE.Group; body: THREE.Group; head: THREE.Group; armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group; tools: Record<string, THREE.Mesh>; pack: THREE.Mesh; mat: THREE.Mesh; cape: THREE.Mesh; cart: THREE.Mesh; cl: number; tier: number; ring: THREE.Mesh; lamp: THREE.Mesh; ph: number; yaw: number; h: number }

function hair(k: Kit, style: string, c: string) {
  if (style === 'bald') { k.box(0.32, 0.08, 0.12, '#3a2a22', { p: [0, -0.09, 0.12] }); return }
  if (style === 'cap') { k.cyl(0.2, 0.215, 0.13, 8, '#f4f6f5', { p: [0, 0.18, 0] }).cyl(0.215, 0.215, 0.05, 8, '#1f2d44', { p: [0, 0.11, 0] }).box(0.3, 0.025, 0.16, '#1f2d44', { p: [0, 0.1, 0.22], r: [0.15, 0, 0] }).box(0.36, 0.14, 0.06, c, { p: [0, 0.02, -0.17] }); return }
  k.ball(0.225, 1, c, { p: [0, 0.09, -0.035], s: [1.02, 0.82, 1] })
  if (style === 'long') k.box(0.36, 0.36, 0.1, c, { p: [0, -0.08, -0.17] }).box(0.05, 0.3, 0.1, c, { p: [0.18, -0.03, 0] }).box(0.05, 0.3, 0.1, c, { p: [-0.18, -0.03, 0] })
  if (style === 'bob') k.box(0.42, 0.22, 0.3, c, { p: [0, 0.0, -0.06] })
  if (style === 'bun') k.ball(0.11, 1, c, { p: [0, 0.27, -0.12] })
  if (style === 'tails') k.ball(0.1, 0, c, { p: [0.22, -0.02, -0.06], s: [0.8, 1.7, 0.8] }).ball(0.1, 0, c, { p: [-0.22, -0.02, -0.06], s: [0.8, 1.7, 0.8] })
  if (style === 'beard') k.box(0.27, 0.13, 0.1, c, { p: [0, -0.13, 0.12] })
}

function build(id: string): Rig {
  const L = PEOPLE[id].look, root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group()
  root.add(body)
  const torso = new Kit().cyl(0.17, 0.215, 0.5, 7, L.top, { p: [0, 0.82, 0], s: [1.12, 1, 0.78] }).cyl(0.2, 0.19, 0.17, 7, L.bottom, { p: [0, 0.54, 0], s: [1.1, 1, 0.8] }).cyl(0.07, 0.08, 0.09, 6, L.skin, { p: [0, 1.1, 0] })
  if (id === 'ya') torso.box(0.13, 0.04, 0.02, '#fff', { p: [0.07, 0.94, 0.15] }).box(0.04, 0.13, 0.02, '#fff', { p: [0.07, 0.94, 0.15] })
  if (id === 'lin') torso.box(0.05, 0.42, 0.02, '#27405c', { p: [0, 0.84, 0.15] })
  if (id === 'mei') torso.box(0.26, 0.4, 0.03, '#f7f1e3', { p: [0, 0.7, 0.165] })
  if (id === 'chen') torso.box(0.13, 0.1, 0.09, '#23262b', { p: [0, 0.84, 0.19] }).cyl(0.035, 0.035, 0.06, 6, '#555', { p: [0, 0.84, 0.26], r: [1.57, 0, 0] })
  body.add(mesh(torso))
  const hk = new Kit().ball(0.2, 1, L.skin, { s: [0.95, 1.05, 0.95] }).box(0.032, 0.042, 0.02, '#20242a', { p: [0.072, 0.02, 0.185] }).box(0.032, 0.042, 0.02, '#20242a', { p: [-0.072, 0.02, 0.185] })
  hair(hk, L.style, L.hair)
  head.add(mesh(hk)); head.position.y = 1.31; body.add(head)
  const limb = (x: number, y: number, up: string, lo: string, len: number, r: number) => {
    const g = new THREE.Group(); g.position.set(x, y, 0)
    g.add(mesh(new Kit().cyl(r, r * 0.92, len * 0.52, 6, up, { p: [0, -len * 0.26, 0] }).cyl(r * 0.88, r * 0.8, len * 0.48, 6, lo, { p: [0, -len * 0.75, 0] })))
    body.add(g); return g
  }
  const armL = limb(0.245, 1.0, L.top, L.skin, 0.5, 0.06), armR = limb(-0.245, 1.0, L.top, L.skin, 0.5, 0.06)
  const legL = limb(0.1, 0.5, L.bottom, L.f ? L.skin : L.bottom, 0.5, 0.078), legR = limb(-0.1, 0.5, L.bottom, L.f ? L.skin : L.bottom, 0.5, 0.078)
  const pack = new THREE.Mesh(new Kit().ball(0.24, 1, '#ffffff', { s: [1, 0.85, 0.75], j: 0.05 }).build(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
  pack.position.set(0, 0.86, -0.28); pack.castShadow = true; body.add(pack)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.68, 28), new THREE.MeshBasicMaterial({ color: '#ff4b33', transparent: true, opacity: 0.95, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; ring.renderOrder = 3; root.add(ring)
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.36, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22, depthWrite: false })); lamp.rotation.x = -Math.PI / 2; lamp.position.y = 0.05; root.add(lamp)
  const mat = new THREE.Mesh(MATG, MAT); mat.receiveShadow = true; mat.visible = false; root.add(mat)
  const cape = new THREE.Mesh(CAPE, MAT); cape.castShadow = true; cape.visible = false; body.add(cape)
  const cart = new THREE.Mesh(new THREE.BufferGeometry(), MAT); cart.castShadow = true; cart.visible = false; root.add(cart)
  root.scale.setScalar(L.h * 1.12)
  return { root, body, head, armL, armR, legL, legR, tools: {}, pack, mat, cape, cart, cl: 0, tier: -1, ring, lamp, ph: Math.random() * 6, yaw: 0, h: L.h }
}

/** 工具分三代：绑石片的木柄、铁器、精钢。换代时手里的家伙立刻换样子 */
function arm(r: Rig, tier: number) {
  if (r.tier === tier) return
  r.tier = tier; for (const n in r.tools) { r.armR.remove(r.tools[n]); r.tools[n].geometry.dispose() }
  const H = ['#8f6b46', '#6f4a2c', '#b8362a'][tier], S = ['#8c8f96', '#3f5568', '#dfe8ee'][tier], E = ['#a3a6ab', '#9fb6c6', '#ffffff'][tier], G = '#ffd45c', k = 1 + tier * 0.14
  const tool = (n: string, q: Kit) => { const m = mesh(q); m.position.y = -0.5; m.visible = false; m.scale.setScalar(k); r.armR.add(m); r.tools[n] = m }
  const wrap = (q: Kit, z: number) => (tier === 0 ? q.box(0.06, 0.07, 0.07, '#d6c08a', { p: [0, 0, z] }) : tier === 2 ? q.cyl(0.036, 0.036, 0.06, 6, G, { p: [0, 0, z], r: [1.57, 0, 0] }) : q)
  const axe = new Kit().log([0, 0, -0.12], [0, 0, 0.62], 0.025, H, 5).box(0.05, 0.22, 0.13, S, { p: [0, -0.07, 0.55] }); if (tier) axe.box(0.03, 0.1, 0.24, E, { p: [0, -0.2, 0.55] }); if (tier === 2) axe.box(0.05, 0.16, 0.13, S, { p: [0, 0.1, 0.55] }).box(0.03, 0.08, 0.22, E, { p: [0, 0.2, 0.55] })
  tool('axe', wrap(axe, 0.44))
  const pick = new Kit().log([0, 0, -0.12], [0, 0, 0.62], 0.025, H, 5).cone(0.05 + tier * 0.01, 0.5, 4, S, { p: [0, -0.05, 0.6] }); if (tier) pick.cone(0.05, 0.34, 4, E, { p: [0, 0.16, 0.6], r: [Math.PI, 0, 0] })
  tool('pick', wrap(pick, 0.5))
  tool('hammer', wrap(new Kit().log([0, 0, -0.08], [0, 0, 0.42], 0.022, H, 5).box(0.09 + tier * 0.02, 0.2 + tier * 0.03, 0.09 + tier * 0.02, S, { p: [0, 0, 0.4] }), 0.3))
  tool('rod', new Kit().log([0, 0, -0.2], [0, 0.9, 1.6], 0.018, tier ? '#5a3a24' : '#b08a5a', 4).log([0, 0.9, 1.6], [0, -0.9, 2.0], 0.006, '#eef3f3', 3).ball(0.05, 0, '#ff4b33', { p: [0, -0.9, 2.0] }))
  const sp = new Kit().log([0, 0, -0.7], [0, 0, 0.95], 0.022, H, 5).cone(0.05 + tier * 0.012, 0.22 + tier * 0.07, 4, tier ? E : '#c4c9ce', { p: [0, 0, 1.05 + tier * 0.03], r: [1.57, 0, 0] })
  tool('spear', wrap(sp, 0.88))
  tool('ladle', new Kit().log([0, 0, 0], [0, -0.3, 0.3], 0.018, '#b08a5a', 4).ball(0.06, 0, '#8a8f95', { p: [0, -0.32, 0.32] }))
  tool('torch', new Kit().log([0, 0, 0], [0, 0.42, 0.2], 0.025, '#6f5138', 5).ball(0.1, 0, '#ffb347', { p: [0, 0.5, 0.24], s: [0.8, 1.5, 0.8] }))
}

/** 角色：程序化骨架动画，动作直接由模拟里的 task 决定，看动作就知道在干什么 */
export class Actors {
  group = new THREE.Group()
  private rigs = new Map<string, Rig>()
  private graves = new Map<string, THREE.Object3D>()
  selected = ''; hover = ''
  wave = false

  sync(g: Game, alpha: number, time: number, dt: number) {
    for (const [id, r] of this.rigs) if (!g.person(id)?.alive) { this.group.remove(r.root); this.rigs.delete(id) }
    let gi = 0
    for (const p of g.s.people) {
      if (!p.alive) { if (!this.graves.has(p.id)) this.grave(g, p, gi); gi++; continue }
      let r = this.rigs.get(p.id)
      if (!r) { r = build(p.id); this.rigs.set(p.id, r); this.group.add(r.root); r.yaw = p.face }
      this.pose(g, p, r, alpha, time, dt)
    }
  }
  pos(id: string, out: THREE.Vector3): boolean { const r = this.rigs.get(id); if (!r) return false; out.copy(r.root.position); out.y += 1.95 * r.h; return true }
  root(id: string) { return this.rigs.get(id)?.root }

  private grave(g: Game, _p: Person, i: number) {
    const c = g.isl.center('camp'), x = c.x + (14 + i * 1.7) * g.isl.mirror, z = c.z - 5 + i * 0.5
    const m = new THREE.Mesh(new Kit().ball(0.55, 1, '#b79a6b', { p: [0, 0.05, 0.5], s: [0.8, 0.42, 1.5] }).log([0, 0, -0.35], [0, 0.95, -0.35], 0.045, '#8f6b46', 5).log([-0.28, 0.66, -0.35], [0.28, 0.66, -0.35], 0.04, '#8f6b46', 5).ball(0.1, 0, '#ff8fab', { p: [0.2, 0.3, 0.2] }).ball(0.08, 0, '#ffffff', { p: [-0.12, 0.31, 0.45] }).build(), MAT)
    m.position.set(x, g.isl.height(x, z), z); m.castShadow = true
    this.group.add(m); this.graves.set(_p.id, m)
  }

  private pose(g: Game, p: Person, r: Rig, alpha: number, time: number, dt: number) {
    const x = p.px + (p.x - p.px) * alpha, z = p.pz + (p.z - p.pz) * alpha
    const v = Math.hypot(p.x - p.px, p.z - p.pz)
    const walking = v > 0.02 && !this.wave
    let y = Math.max(g.isl.height(x, z), -0.42)
    let t = p.task
    const sleeping = (t.k === 'sleep' && !walking) || p.coma > 0
    const bed = t.k === 'sleep' ? g.s.buildings.find(b => b.id === (t as { b: number }).b) : undefined
    if (sleeping) {
      // 躺下时位置和朝向都以床位为准，一次到位：身体中心在床中心，头朝枕头
      if (bed) y = Structures.baseY(g, bed) - 0.03 + bedSpot(bed.type, g.lv(bed), p.slot).h
      else y = Math.max(y, g.isl.height(x + Math.sin(p.face) * 0.7, z + Math.cos(p.face) * 0.7), g.isl.height(x - Math.sin(p.face) * 0.7, z - Math.cos(p.face) * 0.7)) + 0.09
      r.root.position.set(p.x, y, p.z); r.yaw = p.face + Math.PI
    } else {
      if (!walking && (t.k === 'camp' || t.k === 'idle')) { const b = g.s.buildings.find(b => b.type === 'leanto' && b.progress >= 1 && !bedInside(b.type, g.lv(b)) && Math.hypot(b.x - x, b.z - z) < 1); if (b) y = Structures.baseY(g, b) + 0.22 }
      r.root.position.set(x, y, z)
      let dy = p.face - r.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.yaw += dy * Math.min(1, dt * 9)
    }
    r.root.rotation.y = r.yaw
    r.root.visible = this.wave || !(g.atSea(p) || (!walking && g.indoors(p)))
    r.mat.visible = sleeping && !bed
    r.cape.visible = !sleeping && g.wx.rain > 0.25 && g.has('raincoat') && !this.wave
    arm(r, g.has('steel') ? 2 : g.has('iron') ? 1 : 0)
    if (t.k === 'goto') t = t.then
    r.ph += dt * (walking ? 9.5 : 4)
    const s = Math.sin(r.ph), k = Math.min(1, dt * 12)
    const to = (o: THREE.Group, rx: number, rz = 0) => { o.rotation.x += (rx - o.rotation.x) * k; o.rotation.z += (rz - o.rotation.z) * k }
    let tool = '', bodyX = 0, bob = 0, headX = 0
    const tired = p.eng < 25 ? 0.22 : 0
    const job = t.k === 'work' ? t.job : ''
    const cart = !sleeping && !this.wave && HAULS.has(p.job) && (job !== '' || !!p.carry) ? g.best('garage') : 0, push = cart > 0 && walking && (!!p.carry || job !== '')
    if (this.wave) { to(r.armL, -2.7, 0.35 + Math.sin(time * 9 + r.ph) * 0.35); to(r.armR, -2.7, -0.35 + Math.sin(time * 9 + r.ph) * 0.35); to(r.legL, 0); to(r.legR, 0); bob = Math.abs(Math.sin(time * 5 + p.x)) * 0.14 }
    else if (sleeping) { to(r.armL, 0.1, 0.15); to(r.armR, 0.1, -0.15); to(r.legL, 0); to(r.legR, 0) }
    else if (walking) {
      to(r.legL, s * 0.75); to(r.legR, -s * 0.75); to(r.armL, -s * 0.6, 0.06); to(r.armR, p.carry ? -0.5 : s * 0.6, -0.06)
      bob = Math.abs(Math.cos(r.ph)) * 0.045; bodyX = 0.07 + (p.carry ? 0.13 : 0) + tired
      if (push) { to(r.armL, -0.95, 0.05); to(r.armR, -0.95, -0.05); bodyX = 0.2 }
      else if (t.k === 'work') tool = TOOL[t.job] ?? ''
      if (t.k === 'explore') tool = 'torch'
    } else if (t.k === 'work') {
      const node = g.nodeById(t.node)?.type
      tool = TOOL[t.job] ?? ''
      if (t.job === 'wood' || t.job === 'stone' || t.job === 'salvage') { const c = Math.max(0, Math.sin(r.ph * 1.15)); to(r.armR, -2.3 + c * 2.0, 0); to(r.armL, -1.9 + c * 1.5, 0.12); bodyX = 0.05 + c * 0.28; to(r.legL, -0.18); to(r.legR, 0.2) }
      else if (t.job === 'fish') { to(r.armR, -1.15 + Math.sin(time * 1.4 + p.x) * 0.09, 0); to(r.armL, -1.05, 0.2); to(r.legL, 0); to(r.legR, 0); headX = 0.12 }
      else if (t.job === 'hunt') { const c = Math.sin(r.ph * 0.8); to(r.armR, -1.5 - c * 0.5); to(r.armL, -1.1, 0.2); bodyX = 0.18; to(r.legL, -0.4); to(r.legR, 0.4) }
      else if (node === 'palm') { to(r.armL, -2.6 + s * 0.2, 0.15); to(r.armR, -2.6 - s * 0.2, -0.15); headX = -0.35 }
      else { bodyX = 0.55; to(r.armL, -1.1 + s * 0.4, 0.1); to(r.armR, -1.1 - s * 0.4, -0.1); to(r.legL, -0.4); to(r.legR, -0.2); bob = -0.07 }
    } else if (t.k === 'build' || t.k === 'repair' || t.k === 'make') { tool = 'hammer'; const c = Math.max(0, Math.sin(r.ph * 1.5)); to(r.armR, -1.9 + c * 1.3); to(r.armL, -0.9, 0.15); bodyX = 0.14; to(r.legL, 0); to(r.legR, 0) }
    else if (t.k === 'cook' || t.k === 'smoke') { tool = 'ladle'; to(r.armR, -0.95 + Math.sin(time * 3) * 0.14, Math.cos(time * 3) * 0.2); to(r.armL, -0.4, 0.2); bodyX = 0.2; to(r.legL, 0); to(r.legR, 0) }
    else if (t.k === 'pave') { tool = 'hammer'; const c = Math.max(0, Math.sin(r.ph * 1.5)); to(r.armR, -1.7 + c * 1.2); to(r.armL, -1.0, 0.1); bodyX = 0.55; to(r.legL, -0.9); to(r.legR, 0.35); bob = -0.16 }
    else if (t.k === 'tend' || t.k === 'heal') { bodyX = 0.6; to(r.armL, -1.0 + s * 0.2, 0.1); to(r.armR, -1.0 - s * 0.2, -0.1); to(r.legL, -0.5); to(r.legR, -0.1); bob = -0.12 }
    else if (t.k === 'study') { to(r.armL, -1.0, -0.2); to(r.armR, -1.05 + s * 0.08, 0.15); headX = 0.3; to(r.legL, 0); to(r.legR, 0) }
    else if (t.k === 'explore') { tool = 'torch'; to(r.armR, -1.3, -0.1); to(r.armL, 0, 0.1); r.root.rotation.y += Math.sin(time * 0.9) * 0.9; to(r.legL, 0); to(r.legR, 0) }
    else if (t.k === 'camp' || t.k === 'refuge' || t.k === 'comfort') { // 坐在火边
      bob = -0.36; to(r.legL, -1.45, 0.12); to(r.legR, -1.45, -0.12); to(r.armL, -0.75 + Math.sin(time * 0.7 + p.x) * 0.06, 0.1); to(r.armR, t.k === 'comfort' ? -1.1 + Math.sin(time * 2.2) * 0.25 : -0.75, -0.1); bodyX = 0.1; headX = p.mor < 35 ? 0.4 : 0.08
    } else { to(r.legL, 0); to(r.legR, 0); to(r.armL, 0.02, 0.08); to(r.armR, 0.02, -0.08); bodyX = tired }
    if (sleeping) { r.body.rotation.x = -Math.PI / 2; r.body.position.y = 0.17 + Math.sin(time * 1.1 + r.ph * 0.01 + p.x) * 0.008; r.body.position.z = 0.78; for (const o of [r.legL, r.legR, r.armL, r.armR]) o.rotation.x = 0 }
    else { r.body.rotation.x += (bodyX - r.body.rotation.x) * k; r.body.position.y += (bob - r.body.position.y) * k; r.body.position.z = 0 }
    r.head.rotation.x += (headX + tired - r.head.rotation.x) * k
    for (const n in r.tools) r.tools[n].visible = n === tool && !sleeping && !this.wave
    r.pack.visible = !!p.carry && p.carry.n > 0.4 && !sleeping
    if (r.pack.visible) { (r.pack.material as THREE.MeshLambertMaterial).color.set(CARRY[p.carry!.res] ?? '#c0a070'); r.pack.scale.setScalar(0.55 + Math.min(1, p.carry!.n / 9) * 0.65) }
    if (cart && r.cl !== cart) { r.cl = cart; r.cart.geometry = carts[cart] ??= vehicleGeo(cart) }
    r.cart.visible = cart > 0; r.cart.position.set(push ? 0 : 0.9, push ? 0 : 0, push ? 0 : -0.6); r.cart.rotation.y = push ? 0 : 0.5
    if (push) r.pack.visible = false
    r.ring.visible = this.selected === p.id || this.hover === p.id
    ;(r.ring.material as THREE.MeshBasicMaterial).opacity = this.selected === p.id ? 0.95 : 0.45
  }
}
const carts: THREE.BufferGeometry[] = []
const TOOL: Record<string, string> = { wood: 'axe', stone: 'pick', salvage: 'pick', fish: 'rod', hunt: 'spear' }
