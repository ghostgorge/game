import * as THREE from 'three'
import type { Game } from '../core/game.ts'
import type { HazardId } from '../core/types.ts'
import { Kit, rng } from './geo.ts'
import type { Effects } from './fx.ts'

/** 灾害过场：各自的时长、结算时刻（秒）。画面到了最狠的那一下，模拟才真正结算 */
export const SHOWS: Record<HazardId, { len: number; peak: number }> = { quake: { len: 8.5, peak: 4 }, tsunami: { len: 12, peak: 7.4 }, eruption: { len: 12, peak: 7 }, beasts: { len: 8.5, peak: 4.2 } }
const ss = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color()

export class Strike {
  group = new THREE.Group()
  id: HazardId | null = null
  t = 0; sev = 1
  shake = 0; level = 0; red = 0
  private g: Game; private fx: Effects
  private wave: THREE.Mesh; private foam: THREE.InstancedMesh; private rocks: THREE.InstancedMesh; private rockP: { x: number; z: number; r: number; a: number; d: number; on: boolean }[] = []
  private blobs: THREE.InstancedMesh; private blobP: { a: number; v: number; u: number; d: number; s: number }[] = []
  private lava: { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; n: number }[] = []
  private glow = new THREE.PointLight('#ff6a2a', 0, 90, 1.3); private crack: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private peakLvl = 2; private crater: { x: number; y: number; z: number }; private emit = 0
  private r = rng(4242)

  constructor(g: Game, fx: Effects) {
    this.g = g; this.fx = fx; this.crater = g.isl.crater()
    // 浪墙：横截面前陡后缓，沿 x 拉长，两端往后弯
    const prof: [number, number, number][] = [[-1.4, 0, 0.12], [-2.3, 0.45, 0.45], [-1.9, 0.86, 0.85], [-0.6, 1, 1], [1.6, 0.86, 0.7], [5, 0.55, 0.4], [11, 0.2, 0.2], [18, -0.05, 0.1]], N = 66, pos: number[] = [], col: number[] = []
    const lo = new THREE.Color('#0a6f86'), hi = new THREE.Color('#f2ffff'), at = (i: number, j: number): [number, number, number] => { const x = (i / N - 0.5) * 230, [z, y] = prof[j]; return [x, y * (0.86 + 0.14 * Math.sin(x * 0.21) + 0.08 * Math.sin(x * 0.63)), z + Math.pow(Math.abs(x) / 70, 2) * 9 + Math.sin(x * 0.13) * 1.6] }
    for (let i = 0; i < N; i++) for (let j = 0; j < prof.length - 1; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]] as const) { pos.push(...at(i + a, j + b)); C.copy(lo).lerp(hi, prof[j + b][2]).multiplyScalar(0.93 + ((i * 7 + j * 3) % 5) * 0.03); col.push(C.r, C.g, C.b) }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); wg.computeVertexNormals()
    this.wave = new THREE.Mesh(wg, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity: 0.96, emissive: '#1c7f94', emissiveIntensity: 0.55 })); this.wave.frustumCulled = false
    this.foam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#f4ffff', flatShading: true, emissive: '#8fb6bc', emissiveIntensity: 0.5 }), 420)
    this.rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#85868c', flatShading: true }), 30); this.rocks.castShadow = true
    this.blobs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 150)
    for (let i = 0; i < 150; i++) { this.blobP.push({ a: this.r() * 6.283, v: 9 + this.r() * 11, u: 1 + this.r() * 5.5, d: this.r() * 3, s: 0.18 + this.r() * 0.5 }); this.blobs.setColorAt(i, C.set(['#ffcf4a', '#ff8a2e', '#ff5a1f', '#e2381a'][i % 4])) }
    // 地裂：营地边上几道锯齿黑缝
    const ck = new Kit(), f = g.isl.center('camp')
    for (let q = 0; q < 4; q++) { let a = q * 1.6 + 0.4, x = f.x + Math.cos(a) * 9, z = f.z + Math.sin(a) * 9; a += 1.9; for (let i = 0; i < 9; i++) { const nx = x + Math.cos(a) * 1.5, nz = z + Math.sin(a) * 1.5, w = 0.3 * Math.sin(((i + 0.5) / 9) * Math.PI) + 0.05, ox = -Math.sin(a) * w, oz = Math.cos(a) * w, H = (u: number, v: number) => g.isl.height(u, v) + 0.07; ck.quad([x - ox, H(x - ox, z - oz), z - oz], [x + ox, H(x + ox, z + oz), z + oz], [nx + ox, H(nx + ox, nz + oz), nz + oz], [nx - ox, H(nx - ox, nz - oz), nz - oz], '#1d1512'); x = nx; z = nz; a += (this.r() - 0.5) * 1.5 } }
    this.crack = new THREE.Mesh(ck.build(), new THREE.MeshBasicMaterial({ color: '#1d1512', transparent: true, opacity: 0, depthWrite: false }))
    // 熔岩：两条沿沟的带子，流到哪由 uK 决定；冷下来以后留一层黑壳
    for (const path of g.isl.lava()) {
      const v: number[] = [], u: number[] = [], n = path.length
      for (let i = 0; i < n - 1; i++) { const A = path[i], B = path[i + 1], D = path[Math.min(n - 1, i + 2)], w0 = 0.75 + Math.min(1.1, i * 0.04), w1 = 0.75 + Math.min(1.1, (i + 1) * 0.04), a0 = Math.atan2(B.z - A.z, B.x - A.x), a1 = Math.atan2(D.z - B.z, D.x - B.x) || a0, p = (q: { x: number; z: number }, a: number, w: number, s: number) => { const x = q.x - Math.sin(a) * w * s, z = q.z + Math.cos(a) * w * s; return [x, g.isl.height(x, z) + 0.5 - Math.abs(s) * 0.3, z] }
        for (const [s0, s1] of [[-1, 0], [0, 1]]) { const a = p(A, a0, w0, s0), b = p(A, a0, w0, s1), c = p(B, a1, w1, s1), d = p(B, a1, w1, s0); v.push(...a, ...d, ...c, ...a, ...c, ...b); const t0 = i / n, t1 = (i + 1) / n; u.push(t0, s0, t1, s0, t1, s1, t0, s0, t1, s1, t0, s1) } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2))
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -14, uniforms: { uK: { value: 0 }, uCool: { value: 0 }, uT: { value: 0 } },
        vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float uK,uCool,uT; varying vec2 vU; varying vec3 vP; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
          void main(){ if(vU.x>uK) discard; float q=n(vP.xz*1.6-vec2(0.,uT*.7))*.6+n(vP.xz*3.7+uT*.25)*.4; float edge=smoothstep(1.,.35,abs(vU.y)); float hot=smoothstep(.36,.62,q)*edge+smoothstep(uK-.05,uK,vU.x)*.8; hot*=1.-uCool*.93; vec3 crust=vec3(.10,.07,.065); vec3 c=mix(crust,mix(vec3(.95,.22,.04),vec3(1.,.78,.25),smoothstep(.5,1.1,hot)),clamp(hot,0.,1.)); gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
          }` }))
      m.visible = false; this.lava.push({ m, n }); this.group.add(m)
    }
    for (const o of [this.wave, this.foam, this.rocks, this.blobs, this.crack]) { o.visible = false; o.frustumCulled = false }
    this.glow.position.set(this.crater.x, this.crater.y + 5, this.crater.z)
    this.group.add(this.wave, this.foam, this.rocks, this.blobs, this.crack, this.glow)
  }
  start(id: HazardId, sev: number) {
    this.id = id; this.t = 0; this.sev = sev; this.emit = 0
    const g = this.g
    if (id === 'tsunami') { let pass = 1; for (const b of g.s.buildings) if (b.type === 'seawall' && g.lv(b)) pass *= 1 - g.val(b, 'dam'); this.peakLvl = Math.min(3.9, (1.5 + 2.7 * sev) * 0.9 * (0.45 + 0.55 * pass)) }
    if (id === 'quake') this.rockP = Array.from({ length: 30 }, () => { const a = this.r() * 6.283; return { x: this.crater.x + Math.cos(a) * (2 + this.r() * 5), z: this.crater.z + Math.sin(a) * (2 + this.r() * 5), r: 0.3 + this.r() * 0.75, a: this.r() * 6, d: this.r() * 3, on: true } })
    if (id === 'beasts') this.fx.raid('beast', 16, true)
    this.fx.scare = true
  }
  stop() { this.id = null; this.shake = 0; this.red = 0; this.level = 0; this.fx.scare = false; this.wave.visible = this.foam.visible = this.rocks.visible = this.blobs.visible = this.crack.visible = false; this.glow.intensity = 0 }
  /** 镜头：给出这一刻该站在哪、看向哪 */
  camera(pos: THREE.Vector3, look: THREE.Vector3, tall: boolean) {
    const g = this.g, c = g.isl.center('camp'), m = g.isl.mirror, k = this.t, z = tall ? 1.3 : 1
    if (this.id === 'tsunami') { pos.set(c.x - 9 * m, 14.5 + k * 0.35, c.z - (20 + k * 0.6) * z); look.set(c.x + 2 * m, 0.5, c.z + 20 - k * 1.1) }
    else if (this.id === 'eruption') { const q = this.crater, dx = c.x - q.x, dz = c.z - q.z, L = Math.hypot(dx, dz) || 1, D = (47 - k * 0.7) * z; pos.set(q.x + dx / L * D + dz / L * 11, q.y + 9, q.z + dz / L * D - dx / L * 11); look.set(q.x + dx / L * 6, q.y - 0.5, q.z + dz / L * 6) }
    else if (this.id === 'quake') { pos.set(c.x + (13 - k * 0.5) * m, 15 - k * 0.2, c.z + 25 * z); look.set(c.x, 1.5, c.z - 5) }
    else { pos.set(c.x + (15 - k * 0.7) * m, 15, c.z + 21 * z); look.set(c.x, 1, c.z - 7) }
    pos.y = Math.max(pos.y, g.isl.height(pos.x, pos.z) + 4)
  }

  update(time: number, dt: number) {
    const g = this.g, id = this.id, c = g.isl.center('camp'), t = this.t += id ? dt : 0
    this.emit -= dt; const emit = this.emit < 0; if (emit) this.emit = 0.07
    // 熔岩壳：过场以外也按状态保留几天
    const ash = g.s.flags.ash ?? -999, since = g.s.t - (ash - 60), cool = clamp(since / 60, 0, 1), show = id === 'eruption' || since < 24 * 9
    for (const l of this.lava) { l.m.visible = show; const u = l.m.material.uniforms; u.uT.value = time; u.uCool.value = id === 'eruption' ? 0 : cool; u.uK.value = id === 'eruption' ? ss(t, 2.6, 8.6) * clamp(this.sev * (g.has('drainage') ? 0.55 : 1.05), 0.2, 1) : clamp(this.sev, 0.4, 1) }
    if (!id) { if (ash > g.s.t && emit && Math.random() < 0.35) this.fx.puff(this.crater.x + Math.random() * 2 - 1, this.crater.y + 1, this.crater.z, 1.0, { c: '#5b5650', life: 5, up: 3, grow: 3 }); return }
    const env = (a: number, b: number, c2: number, d: number) => ss(t, a, b) * (1 - ss(t, c2, d))
    this.shake = id === 'quake' ? env(0.4, 1.6, 5.6, 7.6) * (0.4 + this.sev * 0.5) : id === 'eruption' ? env(0.3, 2.2, 4, 9) * 0.28 : id === 'tsunami' ? env(5.4, 7.2, 7.8, 9.5) * 0.32 : env(1.6, 2.8, 4, 5.4) * 0.14
    if (id === 'quake') {
      this.rocks.visible = this.crack.visible = true; this.crack.material.opacity = env(1.2, 3, 6.4, 8.4) * 0.9
      this.rockP.forEach((q, i) => {
        if (t > 1 + q.d && q.on) { let bx = 0, bz = 0, bv = g.isl.height(q.x, q.z); for (let k = 0; k < 8; k++) { const a = k * 0.785, h = g.isl.height(q.x + Math.cos(a) * 1.2, q.z + Math.sin(a) * 1.2); if (h < bv) { bv = h; bx = Math.cos(a); bz = Math.sin(a) } } if (!bx && !bz) q.on = false; q.x += bx * dt * 8.5; q.z += bz * dt * 8.5; q.a += dt * 7; if (Math.random() < dt * 2) this.fx.puff(q.x, g.isl.height(q.x, q.z) + 0.3, q.z, 0.4, { c: '#b9ab93', life: 1.2 }) }
        const y = g.isl.height(q.x, q.z) + q.r * 0.7 + (q.on && t > 1 + q.d ? Math.abs(Math.sin(t * 6 + i)) * 0.7 : 0); this.rocks.setMatrixAt(i, M.compose(P.set(q.x, y, q.z), Q.setFromEuler(E.set(q.a, i, q.a * 0.7)), S.setScalar(t > 0.6 ? q.r * Math.min(1, (8.4 - t) * 2) : 0.0001)))
      }); this.rocks.instanceMatrix.needsUpdate = true
      if (emit && this.shake > 0.12) { const b = g.s.buildings[Math.floor(Math.random() * g.s.buildings.length)]; if (b) this.fx.puff(b.x + Math.random() * 3 - 1.5, g.isl.height(b.x, b.z) + 0.3, b.z + Math.random() * 3 - 1.5, 0.35, { c: '#cbb794', life: 1.4, up: 0.8 }); const a = Math.random() * 6.283, R = 6 + Math.random() * 16; this.fx.puff(c.x + Math.cos(a) * R, g.isl.height(c.x + Math.cos(a) * R, c.z + Math.sin(a) * R) + 0.2, c.z + Math.sin(a) * R, 0.3, { c: '#cbb794', life: 1.1, up: 0.6 }) }
    }
    if (id === 'tsunami') {
      const k = clamp((t - 2.6) / 4.9, 0, 1), z = THREE.MathUtils.lerp(c.z + 92, c.z - 4, Math.pow(k, 1.12)), h = (1.5 + 2.7 * this.sev) * 1.75 * ss(t, 2.6, 5.4) * (1 - ss(t, 7.0, 8.6))
      this.level = t < 2.8 ? -3.4 * ss(t, 0.2, 2.6) : t < 6.4 ? -3.4 : t < 7.9 ? THREE.MathUtils.lerp(-3.4, this.peakLvl, ss(t, 6.4, 7.9)) : THREE.MathUtils.lerp(this.peakLvl, 0, ss(t, 8.7, 12))
      this.wave.visible = this.foam.visible = h > 0.03; this.wave.position.set(c.x, Math.max(-0.4, this.level * 0.3), z); this.wave.scale.set(1, Math.max(0.01, h), 1)
      for (let i = 0; i < 420; i++) { const x = ((i + 0.5) / 420 - 0.5) * 200, zz = z + Math.pow(Math.abs(x) / 70, 2) * 9 + Math.sin(x * 0.13) * 1.6 - 1.2 - (i % 3) * 0.8, f = Math.sin(time * 5 + i * 1.9); this.foam.setMatrixAt(i, M.compose(P.set(c.x + x, this.wave.position.y + h * (i % 3 ? 1.0 : 0.3) + f * 0.2, zz), Q.setFromEuler(E.set(time * 2 + i, i, 0)), S.setScalar(h > 0.03 ? (0.32 + ((i * 7) % 5) * 0.13) * Math.min(1, h * 0.4) : 0.0001))) } this.foam.instanceMatrix.needsUpdate = true
      if (emit && t > 6.6 && t < 8.6) for (let i = 0; i < 3; i++) { const x = c.x + (Math.random() - 0.5) * 34, q = c.z + 6 - (t - 6.6) * 9 + Math.random() * 6; this.fx.puff(x, Math.max(0.3, g.isl.height(x, q)) + 0.6, q, 0.75, { c: '#eafafa', life: 0.9, up: 2.2, grow: 1.8 }) }
    }
    if (id === 'eruption') {
      const q = this.crater, on = env(1.9, 2.4, 8.2, 10.8); this.red = env(1.4, 3.2, 9, 12) * 0.75; this.blobs.visible = on > 0.01; this.glow.intensity = on * 900 * (0.8 + Math.sin(time * 11) * 0.2)
      this.blobP.forEach((b, i) => { const T = 2.6, k = ((t - 2 + b.d) % T), live = t > 2 + b.d * 0.2 && on > 0.02, x = q.x + Math.cos(b.a) * b.u * k, y = q.y + 1.2 + b.v * k - 6.2 * k * k, z = q.z + Math.sin(b.a) * b.u * k; this.blobs.setMatrixAt(i, M.compose(P.set(x, Math.max(y, g.isl.height(x, z)), z), Q.setFromEuler(E.set(k * 6, i, 0)), S.setScalar(live ? b.s * (1 - k / T * 0.6) * on : 0.0001))) }); this.blobs.instanceMatrix.needsUpdate = true
      if (emit) { const n = t > 1.9 ? 2 : 1; for (let i = 0; i < n; i++) this.fx.puff(q.x + (Math.random() - 0.5) * 3, q.y + 2 + Math.random() * 3, q.z + (Math.random() - 0.5) * 3, t > 1.9 ? 1.9 + Math.random() : 0.9, { c: Math.random() < 0.3 ? '#7a5a48' : '#4a4541', life: 3.4, up: t > 1.9 ? 6.5 : 3, grow: 3.2 }) }
    }
  }
}
