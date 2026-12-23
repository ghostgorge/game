import * as THREE from 'three'
import type { Game } from '../core/game.ts'
import { REGIONS, REGION_IDS } from '../core/data/regions.ts'
import { dotTexture, rng } from './geo.ts'

const UP = new THREE.Vector3(0, 1, 0)

/** 雨、火、烟、萤火虫、海鸥、未探明区域上空的云 */
export class Effects {
  group = new THREE.Group()
  private rain: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>
  quiet = false // 结局镜头里收起炊烟
  private fires = new Map<number, { g: THREE.Group; light: THREE.PointLight; flames: THREE.Mesh[] }>()
  private smoke: THREE.InstancedMesh; private smokeP: { x: number; y: number; z: number; t: number; life: number; s: number }[] = []; private smokeT = 0
  private sparks: THREE.Points; private sparkV: number[] = []
  private flies: THREE.Points
  private gulls: { g: THREE.Group; l: THREE.Mesh; r: THREE.Mesh; a: number; rad: number; h: number; sp: number }[] = []
  private mist: THREE.InstancedMesh; private mistP: { x: number; y: number; z: number; s: number; reg: number; f: number }[] = []; private mistK: number[]
  clear = false
  private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private P = new THREE.Vector3(); private S = new THREE.Vector3()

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
    const puff = new THREE.IcosahedronGeometry(1, 0)
    this.smoke = new THREE.InstancedMesh(puff, new THREE.MeshLambertMaterial({ color: '#cfd4d6', transparent: true, opacity: 0.32, depthWrite: false, flatShading: true }), 46); this.smoke.frustumCulled = false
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
    this.group.add(this.rain, this.smoke, this.sparks, this.flies, this.mist)
  }
  resetMist(g: Game) { this.mistK = REGION_IDS.map(id => (this.clear || g.regionOpen(id) ? 0 : 1)) }
  puff(x: number, y: number, z: number, s = 0.4) { if (this.smokeP.length < 46) this.smokeP.push({ x, y, z, t: 0, life: 2.4 + Math.random() * 1.6, s }) }

  update(g: Game, time: number, dt: number, focus: THREE.Vector3, rain: number, wind: number, night: number, light: THREE.Color) {
    const ru = this.rain.material.uniforms
    ru.t.value = time; ru.w.value = wind * 0.5; ru.k.value += ((rain > 0 ? 0.35 + rain * 0.5 : 0) - ru.k.value) * Math.min(1, dt * 1.5); (ru.c.value as THREE.Vector3).copy(focus)
    ru.col.value.copy(light).lerp(WHITE, 0.45)
    this.rain.visible = ru.k.value > 0.02
    // 篝火
    const live = new Set<number>()
    let fi = 0
    for (const b of g.s.buildings) {
      const isFire = b.type === 'fire', isRack = b.type === 'rack', isB = b.type === 'beacon' && b.lvl === 1
      if (!(isFire || isRack || isB) || b.progress < 1) continue
      live.add(b.id)
      let f = this.fires.get(b.id)
      if (!f) {
        const o = new THREE.Group(), flames: THREE.Mesh[] = []
        ;[['#ff5a1f', 0.36, 1.05], ['#ff9a2e', 0.25, 0.85], ['#ffe08a', 0.14, 0.55]].forEach(([c, w, h]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(w as number, h as number, 6), new THREE.MeshBasicMaterial({ color: c as string, transparent: true, opacity: 0.92 })); m.geometry.translate(0, (h as number) / 2, 0); o.add(m); flames.push(m) })
        const light = new THREE.PointLight('#ff9a45', 0, 26, 1.5); light.position.y = 1.5; o.add(light)
        f = { g: o, light, flames }; this.fires.set(b.id, f); this.group.add(o)
      }
      const on = isFire ? !g.s.fireOut : isRack ? g.s.people.some(p => p.task.k === 'smoke') : night > 0.3
      const big = isFire ? (g.s.policies.fire ? 1.35 : 1) : isB ? 1.3 : 0.5
      f.g.position.set(b.x, g.isl.height(b.x, b.z) + (isB ? 1.4 : 0.12), b.z)
      f.flames.forEach((m, i) => { const s = on ? big * (0.85 + Math.sin(time * (9 + i * 3) + i * 2 + b.id) * 0.16) : 0.0001; m.scale.set(s, s * (1 + Math.sin(time * 13 + i) * 0.14), s); m.rotation.y = time * (1 + i); m.position.x = Math.sin(time * 5 + i * 2) * 0.05 * big })
      f.light.intensity = on ? big * (6 + night * 34) * (0.9 + Math.sin(time * 17) * 0.06 + Math.sin(time * 7.3) * 0.05) : 0
      if (on && isFire && fi === 0) {
        fi++
        const a = this.sparks.geometry.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < 40; i++) { const k = (time * (0.35 + this.sparkV[i] * 0.3) + this.sparkV[i] * 7) % 1; a.setXYZ(i, b.x + Math.sin(time * 2 + i) * 0.35 * k + (this.sparkV[i] - 0.5) * 0.5, f.g.position.y + 0.4 + k * 2.6 * big, b.z + Math.cos(time * 1.7 + i * 2) * 0.35 * k) }
        a.needsUpdate = true
      }
      this.smokeT -= dt
      if (on && this.smokeT < 0 && !this.quiet) { this.smokeT = 0.32; this.puff(b.x, f.g.position.y + 1.1 * big, b.z, 0.22 * big) }
    }
    ;(this.sparks.material as THREE.PointsMaterial).opacity = g.s.fireOut ? 0 : 0.4 + night * 0.6
    for (const [id, f] of this.fires) if (!live.has(id)) { this.group.remove(f.g); this.fires.delete(id) }
    this.smokeP = this.smokeP.filter(p => (p.t += dt) < p.life && !this.quiet)
    for (let i = 0; i < 46; i++) {
      const p = this.smokeP[i]
      if (p) { const k = p.t / p.life; p.x += wind * dt * 0.9; p.y += dt * 1.1; this.S.setScalar(p.s * (0.5 + k * 2.6) * (1 - Math.max(0, k - 0.7) * 3)); this.P.set(p.x, p.y, p.z) } else this.S.setScalar(0.0001)
      this.smoke.setMatrixAt(i, this.M.compose(this.P, this.Q.setFromAxisAngle(UP, i), this.S))
    }
    this.smoke.instanceMatrix.needsUpdate = true
    // 萤火虫
    const fm = this.flies.material as THREE.PointsMaterial; fm.opacity = night * (rain > 0 ? 0 : 0.9) * (0.75 + Math.sin(time * 2) * 0.2)
    if (fm.opacity > 0.02) { const a = this.flies.geometry.attributes.position as THREE.BufferAttribute, b = this.flies.geometry.userData.base as number[]; for (let i = 0; i < a.count; i++) a.setXYZ(i, b[i * 3] + Math.sin(time * 0.5 + i) * 1.1, b[i * 3 + 1] + Math.sin(time * 0.9 + i * 2) * 0.4, b[i * 3 + 2] + Math.cos(time * 0.4 + i * 1.7) * 1.1); a.needsUpdate = true }
    // 海鸥：天气坏就不见了，本身也是一种天气提示
    const calm = night < 0.4 && rain < 0.4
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
  }
}
const WHITE = new THREE.Color('#ffffff')
