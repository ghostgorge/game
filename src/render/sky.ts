import * as THREE from 'three'
import { rng } from './geo.ts'

interface Key { h: number; top: string; mid: string; sun: string; si: number; hs: string; hg: string; hi: number }
/** 一天的光。夜里刻意不全黑：玩家要看得清营地。 */
const KEYS: Key[] = [
  { h: 0, top: '#0b1a3a', mid: '#1f3a5f', sun: '#8fb2ff', si: 0.95, hs: '#4d6aa8', hg: '#22313f', hi: 1.15 },
  { h: 4.6, top: '#13234a', mid: '#3b5278', sun: '#8fb2ff', si: 0.8, hs: '#5a74ac', hg: '#2a3844', hi: 1.15 },
  { h: 6, top: '#5b95cf', mid: '#ffd0a0', sun: '#ffc48c', si: 2.3, hs: '#c5d3ea', hg: '#8d8263', hi: 1.75 },
  { h: 7.4, top: '#3f97d6', mid: '#cdeaf0', sun: '#ffe9c4', si: 2.7, hs: '#cfe6f5', hg: '#8c8f68', hi: 1.55 },
  { h: 12.5, top: '#2f8fdb', mid: '#c4ecf4', sun: '#fff6e2', si: 3.1, hs: '#d8eefa', hg: '#97996e', hi: 1.6 },
  { h: 16.5, top: '#3a8bcf', mid: '#d9ece6', sun: '#ffe2ae', si: 2.8, hs: '#d5e2ee', hg: '#94886a', hi: 1.5 },
  { h: 18.4, top: '#5a6fae', mid: '#ff9a6b', sun: '#ff9550', si: 2.0, hs: '#c0a8c4', hg: '#7a5c50', hi: 1.3 },
  { h: 19.8, top: '#26356b', mid: '#a0668a', sun: '#c08cb8', si: 0.9, hs: '#7b7bb8', hg: '#40384a', hi: 1.2 },
  { h: 21.2, top: '#0f1f45', mid: '#29456f', sun: '#8fb2ff', si: 0.9, hs: '#5470ae', hg: '#263543', hi: 1.15 },
  { h: 24, top: '#0b1a3a', mid: '#1f3a5f', sun: '#8fb2ff', si: 0.95, hs: '#4d6aa8', hg: '#22313f', hi: 1.15 },
]

export class Sky {
  group = new THREE.Group()
  sun = new THREE.DirectionalLight('#fff', 3)
  hemi = new THREE.HemisphereLight('#fff', '#888', 1.4)
  top = new THREE.Color(); mid = new THREE.Color(); light = new THREE.Color(); sunCol = new THREE.Color()
  sunDir = new THREE.Vector3(0, 1, 0)
  night = 0
  private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  private stars: THREE.Points
  private clouds: THREE.InstancedMesh
  private cloudP: { x: number; y: number; z: number; s: number; f: number }[] = []
  private flash = 0

  constructor() {
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(480, 24, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: this.top }, b: { value: this.mid }, sd: { value: this.sunDir }, sc: { value: this.sunCol }, k: { value: 1 } },
      vertexShader: 'varying vec3 v; void main(){ v=normalize(position); vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform vec3 a,b,sd,sc; uniform float k; varying vec3 v;
        void main(){ float t=pow(clamp(v.y,0.,1.),.55); vec3 c=mix(b,a,t); float s=max(dot(normalize(v),sd),0.);
        c+=sc*(pow(s,900.)*1.6+pow(s,24.)*.16)*k; gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }`,
    }))
    this.dome.frustumCulled = false; this.dome.renderOrder = -10
    const r = rng(99), sp: number[] = []
    for (let i = 0; i < 700; i++) { const a = r() * 6.283, y = 0.06 + r() * 0.94, q = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * q * 460, y * 460, Math.sin(a) * q * 460) }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3))
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff', size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }))
    this.clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#fff', flatShading: true, transparent: true, opacity: 0.94, emissive: '#5a6470', emissiveIntensity: 0.35, fog: false }), 150)
    for (let k = 0; k < 25; k++) {
      const cx = (r() - 0.5) * 420, cz = (r() - 0.5) * 420 - 20, cy = 58 + r() * 26, f = r()
      for (let j = 0; j < 6; j++) this.cloudP.push({ x: cx + (j - 2.5) * 6.5 + r() * 3, y: cy + (r() - 0.3) * 4, z: cz + (r() - 0.5) * 9, s: 5.5 + r() * 5 - Math.abs(j - 2.5) * 1.1, f })
    }
    this.clouds.frustumCulled = false
    this.sun.castShadow = true
    const sc = this.sun.shadow; sc.mapSize.set(2048, 2048); sc.bias = -0.0006; sc.normalBias = 0.35
    sc.camera.near = 10; sc.camera.far = 260
    this.group.add(this.dome, this.stars, this.clouds, this.hemi, this.sun, this.sun.target)
  }
  lightning() { this.flash = 1 }

  update(hour: number, dark: number, heat: number, focus: THREE.Vector3, span: number, time: number, dt: number, wind: number) {
    let i = 0; while (KEYS[i + 1].h < hour) i++
    const A = KEYS[i], B = KEYS[i + 1], t = (hour - A.h) / (B.h - A.h)
    const mix = (o: THREE.Color, a: string, b: string) => o.set(a).lerp(tmp.set(b), t)
    mix(this.top, A.top, B.top); mix(this.mid, A.mid, B.mid); mix(this.sunCol, A.sun, B.sun)
    this.night = THREE.MathUtils.clamp(1 - (THREE.MathUtils.smoothstep(hour, 5, 7) - THREE.MathUtils.smoothstep(hour, 18.6, 20.4)), 0, 1)
    const day = 1 - this.night
    const grey = tmp2.set('#5f6e78').multiplyScalar(0.35 + day * 0.75)
    this.top.lerp(grey, dark * 0.85); this.mid.lerp(tmp.copy(grey).multiplyScalar(1.25), dark * 0.8)
    if (heat) this.mid.lerp(tmp.set('#ffe2b0'), 0.35 * day * heat)
    let si = THREE.MathUtils.lerp(A.si, B.si, t) * (1 - dark * 0.72), hi = THREE.MathUtils.lerp(A.hi, B.hi, t) * (1 - dark * 0.22)
    if (this.flash > 0) { this.flash -= dt * 3.2; const f = Math.max(0, this.flash) * (Math.random() > 0.4 ? 1 : 0.3); hi += f * 3.5; this.top.lerp(tmp.set('#dfe8ff'), f * 0.6); this.mid.lerp(tmp.set('#eef3ff'), f * 0.7) }
    this.sun.color.copy(this.sunCol); this.sun.intensity = si
    this.hemi.color.set(A.hs).lerp(tmp.set(B.hs), t).lerp(tmp.set('#9fb0bd'), dark * 0.6); this.hemi.groundColor.set(A.hg).lerp(tmp.set(B.hg), t); this.hemi.intensity = hi
    // 太阳从东（+x）升起，绕过南面落到西；夜里换成一盏固定的月亮
    const isDay = hour > 5.4 && hour < 19.6
    const a = isDay ? ((hour - 5.4) / 14.2) * Math.PI : Math.PI * 0.36
    this.sunDir.set(Math.cos(a) * 0.86, Math.max(0.16, Math.sin(a) * 0.95), isDay ? 0.55 : -0.5).normalize()
    this.sun.target.position.copy(focus)
    this.sun.position.copy(focus).addScaledVector(this.sunDir, 130)
    const cam = this.sun.shadow.camera, w = THREE.MathUtils.clamp(span, 26, 78)
    if (Math.abs(cam.right - w) > 2) { cam.left = -w; cam.right = w; cam.top = w; cam.bottom = -w; cam.updateProjectionMatrix() }
    this.dome.material.uniforms.k.value = isDay ? 1 - dark : 0.35 * (1 - dark)
    ;(this.stars.material as THREE.PointsMaterial).opacity = this.night * (1 - dark) * 0.9
    // 海面等自定义材质用的综合光色
    this.light.setRGB(0.2, 0.28, 0.42).lerp(tmp.setRGB(1, 1, 1), day).lerp(tmp.copy(this.sunCol), 0.22 * day).multiplyScalar(1 - dark * 0.42 + Math.max(0, this.flash) * 0.6)
    const cm = this.clouds.material as THREE.MeshLambertMaterial
    cm.color.set('#ffffff').lerp(tmp.set('#5d6872'), dark * 0.85); cm.emissive.set('#8b97a5').lerp(tmp.set('#1a2230'), Math.max(this.night, dark * 0.7))
    const M = new THREE.Matrix4(), cover = 0.35 + dark * 0.75
    this.cloudP.forEach((c, k) => {
      const x = ((c.x + time * (1.2 + wind * 3) + 260) % 520) - 260
      const s = c.f < cover ? c.s * (1 + dark * 0.5) : 0.001
      M.makeScale(s, s * 0.62, s * 0.85).setPosition(x, c.y - dark * 8, c.z)
      this.clouds.setMatrixAt(k, M)
    })
    this.clouds.instanceMatrix.needsUpdate = true
  }
}
const tmp = new THREE.Color(), tmp2 = new THREE.Color()
