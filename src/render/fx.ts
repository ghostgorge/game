import * as THREE from 'three'
import type { Game } from '../core/game.ts'
import { REGIONS, REGION_IDS } from '../core/data/regions.ts'
import { dotTexture, Kit, plain, rng } from './geo.ts'
import { buildingModel } from './models.ts'
import { Structures, folkGeo } from './structures.ts'

const UP = new THREE.Vector3(0, 1, 0), WHITE = new THREE.Color('#ffffff'), C = new THREE.Color()
const PUFFS = 220, GREY = '#cfd4d6'
interface Puff { x: number; y: number; z: number; t: number; life: number; s: number; c: THREE.Color; up: number; grow: number }
interface Raider { o: THREE.Object3D; a: number; d: number; ph: number; r0: number }
interface Fire { g: THREE.Group; light?: THREE.PointLight; sets: { g: THREE.Group; f: THREE.Mesh[]; s: number }[]; key: string }

/** 雨、灰、火、烟、萤火虫、海鸥、未探明区域上空的云，以及夜袭与庆典 */
export class Effects {
  group = new THREE.Group()
  private rain: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>
  private ash: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  quiet = false // 结局镜头里收起炊烟
  private fires = new Map<number, Fire>()
  private smoke: THREE.InstancedMesh; private smokeP: Puff[] = []; private smokeT = 0
  private sparks: THREE.Points; private sparkV: number[] = []
  private flies: THREE.Points
  private gulls: { g: THREE.Group; l: THREE.Mesh; r: THREE.Mesh; a: number; rad: number; h: number; sp: number }[] = []
  private mist: THREE.InstancedMesh; private mistP: { x: number; y: number; z: number; s: number; reg: number; f: number }[] = []; private mistK: number[]
  clear = false; scare = false
  private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private P = new THREE.Vector3(); private S = new THREE.Vector3()
  private raidT = -1; private raidWon = true; private raiders: Raider[] = []; private raidG = new THREE.Group()
  private conf: THREE.InstancedMesh; private confP: { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; r: number }[] = []
  private rings: { m: THREE.Mesh; t: number; r: number }[] = []

  constructor(g: Game) {
    const r = rng(17)
    // 雨：一箱线段跟着镜头焦点走，位移在着色器里循环
    const N = 1500, p: number[] = [], e: number[] = []
    for (let i = 0; i < N; i++) { const x = r() * 90 - 45, y = r() * 40, z = r() * 90 - 45; p.push(x, y, z, x, y, z); e.push(0, 1) }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); rg.setAttribute('e', new THREE.Float32BufferAttribute(e, 1))
    this.rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, w: { value: 0 }, k: { value: 0 }, col: { value: new THREE.Color('#d6e8f0') } },
      vertexShader: `attribute float e; uniform float t,w,k; uniform vec3 c; varying float a;
        void main(){ vec3 q=position; q.y=mod(q.y-t*38.,40.); q.x=mod(q.x+q.y*w*.5-c.x+45.,90.)-45.; q.z=mod(q.z-c.z+45.,90.)-45.; vec3 o=vec3(c.x+q.x,c.y+q.y-4.,c.z+q.z); o+=e*vec3(-w*.55,1.25,0.); a=(1.-e*.8)*k; gl_Position=projectionMatrix*viewMatrix*vec4(o,1.); }`,
      fragmentShader: 'uniform vec3 col; varying float a; void main(){ gl_FragColor=vec4(col,a*.5); }',
    }))
    this.rain.frustumCulled = false; this.rain.visible = false
    // 火山灰：同一套循环，慢得多
    const ap: number[] = []; for (let i = 0; i < 900; i++) ap.push(r() * 80 - 40, r() * 30, r() * 80 - 40)
    const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(ap, 3))
    this.ash = new THREE.Points(ag, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, k: { value: 0 }, px: { value: 260 } },
      vertexShader: `uniform float t,px; uniform vec3 c; void main(){ vec3 q=position; q.y=mod(q.y-t*1.7,30.); q.x=mod(q.x+sin(t*.6+position.y)*1.2+t*.8-c.x+40.,80.)-40.; q.z=mod(q.z+cos(t*.5+position.x)*1.1-c.z+40.,80.)-40.; vec4 v=viewMatrix*vec4(c+vec3(q.x,q.y-3.,q.z),1.); gl_PointSize=clamp(px*.16/-v.z,1.5,7.); gl_Position=projectionMatrix*v; }`,
      fragmentShader: 'uniform float k; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.62,.6,.59),smoothstep(.5,.2,d)*k); }',
    })); this.ash.frustumCulled = false; this.ash.visible = false
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.42, depthWrite: false, flatShading: true }), PUFFS); this.smoke.frustumCulled = false
    for (let i = 0; i < PUFFS; i++) this.smoke.setColorAt(i, WHITE)
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(40 * 3), 3))
    this.sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffb347', size: 0.16, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.sparks.frustumCulled = false
    for (let i = 0; i < 40; i++) this.sparkV.push(r())
    const fp: number[] = []
    for (let i = 0; i < 130; i++) { let x = 0, z = 0; for (let t = 0; t < 20; t++) { x = (r() - 0.5) * 110; z = (r() - 0.5) * 100; if (g.isl.height(x, z) > 1.6 && g.isl.height(x, z) < 8) break } fp.push(x, g.isl.height(x, z) + 0.5 + r() * 1.6, z) }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.userData.base = fp
    this.flies = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#d8ff7a', size: 0.32, map: dotTexture(1), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); this.flies.frustumCulled = false
    const wing = (s: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.15, s * 0.62, 0.1, 0.1, 0, 0, -0.13, s * 0.62, 0.1, 0.1, s * 0.6, 0.1, -0.06, 0, 0, -0.13, s * 0.62, 0.1, 0.1, s * 1.25, 0, -0.16, s * 0.6, 0.1, -0.06], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute([...Array(18).fill(1), 1, 1, 1, 0.2, 0.22, 0.25, 0.8, 0.8, 0.82], 3)); return g }
    const gm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
    const bodyG = new THREE.ConeGeometry(0.1, 0.62, 5); bodyG.rotateX(Math.PI / 2); const bodyM = new THREE.MeshBasicMaterial({ color: '#e9eeee' })
    for (let i = 0; i < 9; i++) { const o = new THREE.Group(), l = new THREE.Mesh(wing(1), gm), q = new THREE.Mesh(wing(-1), gm); o.add(l, q, new THREE.Mesh(bodyG, bodyM)); this.gulls.push({ g: o, l, r: q, a: r() * 6, rad: 22 + r() * 42, h: 13 + r() * 9, sp: 0.1 + r() * 0.09 }); this.group.add(o) }
    // 棋盘式战争迷雾：没去过的地方压着一层厚云
    REGION_IDS.forEach((id, ri) => {
      if (id === 'camp') return
      const c = g.isl.center(id), R = REGIONS[id].id === 'mountain' ? 9 : 11
      const camp = g.isl.center('camp')
      for (let k = 0; k < 7; k++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * R, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d * 0.9
        if (Math.hypot(x - camp.x, z - camp.z) < 21) continue
        const y = Math.max(0.4, g.isl.height(x, z)) + 6 + r() * 2.4, n = 4 + Math.floor(r() * 3), dir = r() * 1.2 - 0.6
        // 一朵云 = 一串大小不一的圆球，底部平、中间鼓
        for (let j = 0; j < n; j++) { const u = (j / (n - 1)) * 2 - 1, big = 1 - u * u * 0.62; this.mistP.push({ x: x + u * 2.7 * Math.cos(dir), y: y + big * 0.7 + r() * 0.3, z: z + u * 2.7 * Math.sin(dir) + (r() - 0.5) * 1.4, s: (1.15 + r() * 0.5) * (0.55 + big * 0.75), reg: ri, f: r() * 0.6 + k }) }
      }
    })
    this.mist = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#f2f7f7', flatShading: true, transparent: true, opacity: 0.93, emissive: '#8fa3ab', emissiveIntensity: 0.3 }), this.mistP.length); this.mist.frustumCulled = false
    this.mistK = REGION_IDS.map(id => (g.regionOpen(id) ? 0 : 1))
    this.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.13), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 170); this.conf.frustumCulled = false; this.conf.visible = false
    for (let i = 0; i < 170; i++) this.conf.setColorAt(i, C.set(['#ff4b33', '#ffd45c', '#4fb3a5', '#ffffff', '#ff8fab'][i % 5]))
    this.group.add(this.rain, this.ash, this.smoke, this.sparks, this.flies, this.mist, this.raidG, this.conf)
  }
  resetMist(g: Game) { this.mistK = REGION_IDS.map(id => (this.clear || g.regionOpen(id) ? 0 : 1)) }
  puff(x: number, y: number, z: number, s = 0.4, o: { c?: string; life?: number; up?: number; grow?: number } = {}) { if (this.smokeP.length < PUFFS) this.smokeP.push({ x, y, z, t: 0, life: (o.life ?? 2.4) + Math.random() * 1.6, s, c: new THREE.Color(o.c ?? GREY), up: o.up ?? 1.1, grow: o.grow ?? 2.6 }) }
  /** 一圈土：塌房、落成都用它 */
  dust(x: number, y: number, z: number, r = 1.4, n = 14, c = '#c9b48e') { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; this.puff(x + Math.cos(a) * r, y + Math.random() * 0.8, z + Math.sin(a) * r, 0.45 + Math.random() * 0.4, { c, life: 1.5, up: 0.7, grow: 2.2 }) } }
  ringAt(x: number, y: number, z: number, r: number) { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffd45c', transparent: true, opacity: 1, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.2, z); this.group.add(m); this.rings.push({ m, t: 0, r }) }
  confetti(x: number, y: number, z: number) { this.confP = Array.from({ length: 170 }, () => { const a = Math.random() * 6.283, v = 1.5 + Math.random() * 4; return { x, y, z, vx: Math.cos(a) * v, vy: 7 + Math.random() * 6, vz: Math.sin(a) * v, t: 0, r: Math.random() * 6 } }) }

  /** 夜里来的：野兽或石湾的人。从林边冲进来，再退回去 */
  raid(who: 'beast' | 'folk', n: number, won: boolean) {
    this.raidG.clear(); this.raidWon = won; this.raidT = 0
    this.raiders = Array.from({ length: Math.min(16, n) }, (_, i) => { const o = who === 'beast' ? new THREE.Mesh(BEAST, MAT) : new THREE.Group(); if (who === 'folk') { const b = new THREE.Mesh(folkGeo(i), MAT); b.castShadow = true; o.add(b, new THREE.Mesh(TORCH, FLAME)) } o.castShadow = true; this.raidG.add(o); return { o, a: -1.571 + (i - n / 2) * 0.2 + Math.random() * 0.12, d: Math.random() * 0.9, ph: Math.random() * 6, r0: 30 + Math.random() * 7 } })
  }
  get raiding() { return this.raidT >= 0 }

  update(g: Game, time: number, dt: number, focus: THREE.Vector3, rain: number, wind: number, night: number, light: THREE.Color, busy: Set<number>, cove: THREE.Vector3 | null) {
    const ru = this.rain.material.uniforms
    ru.t.value = time; ru.w.value = wind * 0.5; ru.k.value += ((rain > 0 ? 0.35 + rain * 0.5 : 0) - ru.k.value) * Math.min(1, dt * 1.5); (ru.c.value as THREE.Vector3).copy(focus)
    ru.col.value.copy(light).lerp(WHITE, 0.45)
    this.rain.visible = ru.k.value > 0.02
    const au = this.ash.material.uniforms; au.t.value = time; (au.c.value as THREE.Vector3).copy(focus); au.k.value += ((g.ashy && !this.clear ? 0.8 : 0) - au.k.value) * Math.min(1, dt); this.ash.visible = au.k.value > 0.02
    this.burn(g, time, dt, night, busy, cove)
    // 烟
    this.smokeP = this.smokeP.filter(p => (p.t += dt) < p.life && !this.quiet)
    for (let i = 0; i < PUFFS; i++) {
      const p = this.smokeP[i]
      if (p) { const k = p.t / p.life; p.x += wind * dt * 0.9; p.y += dt * p.up; this.S.setScalar(p.s * (0.5 + k * p.grow) * (1 - Math.max(0, k - 0.7) * 3)); this.P.set(p.x, p.y, p.z); this.smoke.setColorAt(i, p.c) } else this.S.setScalar(0.0001)
      this.smoke.setMatrixAt(i, this.M.compose(this.P, this.Q.setFromAxisAngle(UP, i), this.S))
    }
    this.smoke.instanceMatrix.needsUpdate = true; if (this.smoke.instanceColor) this.smoke.instanceColor.needsUpdate = true
    // 萤火虫
    const fm = this.flies.material as THREE.PointsMaterial; fm.opacity = night * (rain > 0 || this.scare ? 0 : 0.9) * (0.75 + Math.sin(time * 2) * 0.2)
    if (fm.opacity > 0.02) { const a = this.flies.geometry.attributes.position as THREE.BufferAttribute, b = this.flies.geometry.userData.base as number[]; for (let i = 0; i < a.count; i++) a.setXYZ(i, b[i * 3] + Math.sin(time * 0.5 + i) * 1.1, b[i * 3 + 1] + Math.sin(time * 0.9 + i * 2) * 0.4, b[i * 3 + 2] + Math.cos(time * 0.4 + i * 1.7) * 1.1); a.needsUpdate = true }
    // 海鸥：天气坏或大难临头就不见了，本身也是一种提示
    const calm = night < 0.4 && rain < 0.4 && !this.scare && !g.ashy
    for (const b of this.gulls) {
      b.a += dt * b.sp; b.g.visible = calm
      if (!calm) continue
      b.g.position.set(Math.cos(b.a) * b.rad, b.h + Math.sin(time * 0.5 + b.rad) * 1.5, 18 + Math.sin(b.a) * b.rad * 0.8); b.g.rotation.y = -b.a
      const f = Math.sin(time * 5 + b.rad) * (Math.sin(time * 0.4 + b.rad) > 0 ? 0.55 : 0.12); b.l.rotation.z = f; b.r.rotation.z = -f
    }
    // 云雾
    let any = false
    this.mistK.forEach((k, i) => { const w = this.clear || g.regionOpen(REGION_IDS[i]) ? 0 : 1; if (k !== w) this.mistK[i] = Math.max(0, k - dt * 0.55); if (this.mistK[i] > 0) any = true })
    this.mist.visible = any
    if (any) {
      this.mistP.forEach((p, i) => { const k = this.mistK[p.reg], s = p.s * (k * k * (3 - 2 * k)) * (1 + Math.sin(time * 0.6 + p.f) * 0.05); this.M.makeScale(Math.max(0.0001, s * 1.12), Math.max(0.0001, s * 0.86), Math.max(0.0001, s)).setPosition(p.x + Math.sin(time * 0.17 + p.f) * 0.9, p.y + (1 - k) * 5, p.z + Math.cos(time * 0.13 + p.f) * 0.7); this.mist.setMatrixAt(i, this.M) })
      this.mist.instanceMatrix.needsUpdate = true
      const mm = this.mist.material as THREE.MeshLambertMaterial; mm.emissive.set('#8fa3ab').multiplyScalar(0.25 + (1 - night) * 0.75)
    }
    // 落成的光环、庆典的彩纸
    this.rings = this.rings.filter(q => { q.t += dt; const k = q.t / 0.9; if (k >= 1) { this.group.remove(q.m); q.m.geometry.dispose(); return false } q.m.scale.setScalar(q.r * (0.4 + k * 1.5)); (q.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.9; return true })
    this.conf.visible = this.confP.length > 0
    if (this.confP.length) {
      this.confP = this.confP.filter(p => (p.t += dt) < 6)
      for (let i = 0; i < 170; i++) { const p = this.confP[i]; if (p) { p.vy -= dt * 7; if (p.vy < -1.4) p.vy = -1.4; p.vx *= 1 - dt * 0.8; p.vz *= 1 - dt * 0.8; p.x += p.vx * dt; p.y = Math.max(g.isl.height(p.x, p.z) + 0.05, p.y + p.vy * dt); p.z += p.vz * dt; this.conf.setMatrixAt(i, this.M.compose(this.P.set(p.x, p.y, p.z), this.Q.setFromEuler(EU.set(p.t * 4 + p.r, p.r, p.t * 3)), this.S.setScalar(Math.min(1, (6 - p.t) * 2)))) } else this.conf.setMatrixAt(i, this.M.makeScale(0.0001, 0.0001, 0.0001)) }
      this.conf.instanceMatrix.needsUpdate = true
    }
    if (this.raidT >= 0) this.runRaid(g, dt)
  }
  private runRaid(g: Game, dt: number) {
    this.raidT += dt; const f = g.firePos(), stop = this.raidWon ? (g.built('fence').length ? 14.5 : 9.5) : 4.2
    if (this.raidT > 7.4) { this.raidT = -1; this.raidG.clear(); return }
    for (const r of this.raiders) {
      const t = this.raidT - r.d, k = t < 2.7 ? Math.max(0, t) / 2.7 : t < 3.9 ? 1 : 1 - (t - 3.9) / 2.8, out = t >= 3.9, R = r.r0 + (stop + (r.ph % 1.6) - r.r0) * Math.min(1, Math.max(0, k)), bump = t >= 2.7 && t < 3.9 ? Math.sin((t - 2.7) * 9 + r.ph) * 0.9 : 0
      const a = r.a + Math.sin(r.ph + t) * 0.04, x = f.x + Math.cos(a) * (R + bump), z = f.z + Math.sin(a) * (R + bump)
      r.o.position.set(x, Math.max(0, g.isl.height(x, z)) + Math.abs(Math.sin(t * 11 + r.ph)) * 0.22, z); r.o.rotation.set(Math.sin(t * 11 + r.ph) * 0.12, Math.atan2(-Math.cos(a), -Math.sin(a)) + (out ? Math.PI : 0), 0); r.o.visible = k > 0.02
      if (Math.random() < dt * 2.4) this.puff(x, r.o.position.y + 0.2, z, 0.25, { c: '#b9a37c', life: 0.8, up: 0.4 })
    }
  }

  private flameSet(s: number) {
    const o = new THREE.Group(), f: THREE.Mesh[] = []
    ;([['#ff5a1f', 0.36, 1.05], ['#ff9a2e', 0.25, 0.85], ['#ffe08a', 0.14, 0.55]] as const).forEach(([c, w, h]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 6), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false })); m.renderOrder = 4 + f.length; m.geometry.translate(0, h / 2, 0); o.add(m); f.push(m) })
    return { g: o, f, s }
  }
  /** 明火与烟囱：位置由模型给出，烧不烧由模拟状态决定 */
  private burn(g: Game, time: number, dt: number, night: number, busy: Set<number>, cove: THREE.Vector3 | null) {
    const live = new Set<number>(), meal = (g.hour > 5.5 && g.hour < 8.5) || g.hour > 16.5
    this.smokeT -= dt; const emit = this.smokeT < 0 && !this.quiet; if (emit) this.smokeT = 0.3
    let main = false
    const one = (id: number, key: string, x: number, y: number, z: number, rot: number, fl: [number, number, number, number][], on: boolean, big: number, lamp: number) => {
      live.add(id); let f = this.fires.get(id)
      if (f && f.key !== key) { this.group.remove(f.g); this.fires.delete(id); f = undefined }
      if (!f) { f = { g: new THREE.Group(), sets: fl.map(q => { const s = this.flameSet(q[3]); s.g.position.set(q[0], q[1], q[2]); return s }), key }; for (const s of f.sets) f.g.add(s.g); if (lamp) { f.light = new THREE.PointLight('#ff9a45', 0, 26, 1.5); f.light.position.y = 1.5 + (fl[0]?.[1] ?? 0) * 0.6; f.g.add(f.light) } this.fires.set(id, f); this.group.add(f.g) }
      f.g.position.set(x, y, z); f.g.rotation.y = rot
      f.sets.forEach((q, j) => q.f.forEach((m, i) => { const s = on ? big * q.s * (0.85 + Math.sin(time * (9 + i * 3) + i * 2 + id + j) * 0.16) : 0.0001; m.scale.set(s, s * (1 + Math.sin(time * 13 + i + j) * 0.14), s); m.rotation.y = time * (1 + i); m.position.x = Math.sin(time * 5 + i * 2 + j) * 0.05 * big }))
      if (f.light) f.light.intensity = on ? lamp * big * (6 + night * 34) * (0.9 + Math.sin(time * 17) * 0.06 + Math.sin(time * 7.3) * 0.05) : 0
    }
    for (const b of g.s.buildings) {
      const lv = g.lv(b); if (lv < 1 || b.type === 'fence') continue
      const m = buildingModel(b.type, lv); if (!m.flames.length && !m.smoke.length) continue
      const y = Structures.baseY(g, b), isFire = b.type === 'fire', work = busy.has(b.id)
      const on = isFire ? !g.s.fireOut : b.type === 'beacon' ? night > 0.3 : work, big = isFire && g.s.policies.fire ? 1.3 : 1
      if (m.flames.length) one(b.id, b.type + lv, b.x, y, b.z, b.rot, m.flames, on, big, isFire ? 1 : b.type === 'beacon' ? 0.9 : 0)
      const c = Math.cos(b.rot), n = Math.sin(b.rot), at = (p: readonly number[]) => [b.x + p[0] * c + p[2] * n, y + p[1], b.z - p[0] * n + p[2] * c] as const
      if (emit) {
        if (isFire && on && m.flames.length === 1) { const q = at([m.flames[0][0], m.flames[0][1] + 1.0 * big, m.flames[0][2]]); this.puff(q[0], lv === 3 ? y + 5.4 : q[1], q[2], 0.22 * big) }
        const heavy = b.type === 'factory' || b.type === 'smelter' || b.type === 'mine', home = b.type === 'hut' || b.type === 'infirmary' || b.type === 'hall'
        if (heavy ? work : home ? meal && !g.s.fireOut : work) for (const p of m.smoke) if (Math.random() < (heavy ? 0.75 : 0.3)) { const q = at(p); this.puff(q[0], q[1], q[2], heavy ? 0.36 : 0.17, heavy ? { c: '#8b8f94', life: 3.6, up: 1.5 } : {}) }
      }
      if (isFire && on && !main) {
        main = true; const a = this.sparks.geometry.attributes.position as THREE.BufferAttribute, q = at(m.flames[0])
        for (let i = 0; i < 40; i++) { const k = (time * (0.35 + this.sparkV[i] * 0.3) + this.sparkV[i] * 7) % 1; a.setXYZ(i, q[0] + Math.sin(time * 2 + i) * 0.35 * k + (this.sparkV[i] - 0.5) * 0.5, q[1] + 0.4 + k * 2.6 * big, q[2] + Math.cos(time * 1.7 + i * 2) * 0.35 * k) }
        a.needsUpdate = true
      }
    }
    if (cove) { one(-7, 'cove', cove.x, cove.y, cove.z, 0, [[0, 0, 0, 0.9]], true, 1, 0.8); if (emit && Math.random() < 0.6) this.puff(cove.x, cove.y + 1, cove.z, 0.2) }
    // 还没碰面的那群人：天擦黑时，北边总有一缕说不清来历的烟
    else if (emit && !g.s.rival.met && !g.s.rival.merged && g.day >= 9 && g.hour > 16 && g.hour < 20.5 && Math.random() < 0.7) { const h = g.isl.center('haven'); this.puff(h.x, g.isl.height(h.x, h.z) + 9, h.z, 0.55, { life: 5, up: 1.7, c: '#a9afb3' }) }
    ;(this.sparks.material as THREE.PointsMaterial).opacity = g.s.fireOut ? 0 : 0.4 + night * 0.6
    for (const [id, f] of this.fires) if (!live.has(id)) { this.group.remove(f.g); this.fires.delete(id) }
  }
}
const EU = new THREE.Euler(), MAT = plain(), FLAME = new THREE.MeshBasicMaterial({ color: '#ffb347' })
const TORCH = new THREE.ConeGeometry(0.13, 0.42, 6); TORCH.translate(0.36, 1.35, 0.2)
/** 夜里的野猪比白天看见的大一圈，背上竖着鬃毛，眼睛发亮 */
export const BEAST = new Kit().ball(0.55, 1, '#5b463c', { p: [0, 0.62, 0], s: [0.78, 0.78, 1.3] }).ball(0.34, 1, '#4c3a32', { p: [0, 0.6, 0.74], s: [0.85, 0.85, 1.15] }).cyl(0.11, 0.15, 0.24, 6, '#7a5a4c', { p: [0, 0.52, 1.1], r: [1.57, 0, 0] }).cone(0.045, 0.3, 4, '#f4eedd', { p: [0.16, 0.6, 1.02], r: [0.5, 0, -0.3] }).cone(0.045, 0.3, 4, '#f4eedd', { p: [-0.16, 0.6, 1.02], r: [0.5, 0, 0.3] })
  .box(0.09, 0.08, 0.08, '#ffdc5a', { p: [0.15, 0.78, 1.0] }).box(0.09, 0.08, 0.08, '#ffdc5a', { p: [-0.15, 0.78, 1.0] }).cone(0.08, 0.42, 4, '#241b18', { p: [0, 1.12, 0.25], r: [-0.5, 0, 0] }).cone(0.08, 0.38, 4, '#241b18', { p: [0, 1.12, -0.1], r: [-0.5, 0, 0] }).cone(0.07, 0.32, 4, '#241b18', { p: [0, 1.05, -0.42], r: [-0.5, 0, 0] })
  .box(0.12, 0.4, 0.12, '#241b18', { p: [0.24, 0.2, 0.42] }).box(0.12, 0.4, 0.12, '#241b18', { p: [-0.24, 0.2, 0.42] }).box(0.12, 0.4, 0.12, '#241b18', { p: [0.24, 0.2, -0.42] }).box(0.12, 0.4, 0.12, '#241b18', { p: [-0.24, 0.2, -0.42] }).build()
