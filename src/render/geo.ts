import * as THREE from 'three'

type V3 = [number, number, number]
export interface Put { p?: V3; r?: V3; s?: V3 | number; j?: number }
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3()

/**
 * 低多边形积木箱：把一堆带颜色的基本体按顺序拼进同一个 BufferGeometry。
 * 整个物体只有一次 draw call；施工进度用 drawRange 逐块显露。
 */
export class Kit {
  private pos: number[] = []
  private col: number[] = []
  readonly ends: number[] = [] // 每个部件结束时的顶点数
  private seed = 7

  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647 }

  add(g: THREE.BufferGeometry, color: string | number, o: Put = {}): this {
    const src = g.index ? g.toNonIndexed() : g
    const a = src.getAttribute('position') as THREE.BufferAttribute
    tmpE.set(...(o.r ?? [0, 0, 0])); tmpQ.setFromEuler(tmpE)
    const s = o.s ?? 1
    tmpM.compose(tmpP.set(...(o.p ?? [0, 0, 0])), tmpQ, typeof s === 'number' ? tmpS.set(s, s, s) : tmpS.set(...s))
    const c = new THREE.Color(color), v = new THREE.Vector3()
    const jit = o.j ?? 0
    const seen = new Map<string, V3>()
    for (let i = 0; i < a.count; i += 3) {
      const k = 1 + (this.rnd() - 0.5) * 0.09 // 每个面一点明度差，手工感
      for (let t = 0; t < 3; t++) {
        v.fromBufferAttribute(a, i + t)
        if (jit) {
          const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`
          let d = seen.get(key)
          if (!d) { d = [(this.rnd() - 0.5) * jit, (this.rnd() - 0.5) * jit, (this.rnd() - 0.5) * jit]; seen.set(key, d) }
          v.x += d[0]; v.y += d[1]; v.z += d[2]
        }
        v.applyMatrix4(tmpM)
        this.pos.push(v.x, v.y, v.z)
        this.col.push(c.r * k, c.g * k, c.b * k)
      }
    }
    this.ends.push(this.pos.length / 3)
    return this
  }
  box(w: number, h: number, d: number, color: string, o?: Put) { return this.add(new THREE.BoxGeometry(w, h, d), color, o) }
  cyl(rt: number, rb: number, h: number, seg: number, color: string, o?: Put) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, o) }
  cone(r: number, h: number, seg: number, color: string, o?: Put) { return this.add(new THREE.ConeGeometry(r, h, seg), color, o) }
  ball(r: number, det: number, color: string, o?: Put) { return this.add(new THREE.IcosahedronGeometry(r, det), color, o) }
  /** 两点之间的一根圆木 */
  log(a: V3, b: V3, r: number, color: string, seg = 5) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length()
    const g = new THREE.CylinderGeometry(r * 0.9, r, L, seg)
    g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)))
    return this.add(g, color)
  }
  /** 任意四边形（双面） */
  quad(a: V3, b: V3, c: V3, d: V3, color: string) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c], 3))
    return this.add(g, color)
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.computeVertexNormals()
    g.userData.ends = this.ends
    return g
  }
}

/** 全岛共享的着色器变量 */
export const shared = {
  uTime: { value: 0 },
  uWind: { value: 0.3 },
  uMask: { value: null as THREE.Texture | null }, // r = 踩踏程度，g = 已探明，b = 铺好的路
  uMist: { value: new THREE.Color('#b9cdd0') },
  uWet: { value: 0 },
}
export interface PatchOpts { sway?: number; terrain?: boolean; mist?: boolean }

/** 给标准材质加上：未探明区域的雾色、风摆、小路与信息视图 */
export function patch<T extends THREE.Material>(m: T, o: PatchOpts = {}, extra: Record<string, THREE.IUniform> = {}): T {
  const mist = o.mist ?? true
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shared, extra)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIsl;\nuniform float uTime;\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 iPos = instanceMatrix[3].xyz;
        #else
          vec3 iPos = modelMatrix[3].xyz;
        #endif
        ${o.sway ? `{
          float hh = max(position.y, 0.0);
          float bend = pow(hh, 1.5) * ${o.sway.toFixed(3)} * uWind;
          float ph = iPos.x * 0.21 + iPos.z * 0.17;
          transformed.x += (sin(uTime * 1.7 + ph) * 0.6 + sin(uTime * 3.9 + ph * 2.3 + position.x) * 0.22 + uWind * 0.55) * bend;
          transformed.z += (cos(uTime * 1.3 + ph) * 0.4 + sin(uTime * 3.1 + ph + position.z * 1.7) * 0.18) * bend;
        }` : ''}
        #ifdef USE_INSTANCING
          vIsl = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vIsl = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vIsl; uniform sampler2D uMask; uniform vec3 uMist; uniform float uWet;
        ${o.terrain ? 'uniform sampler2D uOver; uniform float uOverK;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 isl = texture2D(uMask, vIsl.xz / 160.0 + 0.5);
        ${o.terrain ? `{
          float tr = smoothstep(0.16, 0.6, isl.r) * step(0.05, vIsl.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.44, 0.25), tr * 0.72);
          float rd = smoothstep(0.3, 0.52, isl.b);
          if (rd > 0.01) { // 铺石路：碎石底上嵌着大小不一的石板
            vec2 q = vIsl.xz * 1.55, ip = floor(q), fp = fract(q); float d1 = 9.0, d2 = 9.0, hs = 0.0;
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 n = vec2(float(i), float(j)), o = fract(sin(vec2(dot(ip + n, vec2(127.1, 311.7)), dot(ip + n, vec2(269.5, 183.3)))) * 43758.5453) * 0.7 + 0.15; float dd = length(n + o - fp); if (dd < d1) { d2 = d1; d1 = dd; hs = o.x; } else if (dd < d2) d2 = dd; }
            vec3 slab = mix(vec3(0.44, 0.43, 0.41), vec3(0.60, 0.58, 0.54), hs);
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.27, 0.22, 0.16), slab, smoothstep(0.05, 0.13, d2 - d1)), rd);
          }
          float shore = smoothstep(0.42, 0.0, vIsl.y);
          diffuseColor.rgb *= 1.0 - shore * 0.18 - uWet * 0.13;
          vec4 ov = texture2D(uOver, vIsl.xz / 160.0 + 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, ov.rgb, ov.a * uOverK);
        }` : ''}
        ${mist ? `{
          float unk = 1.0 - isl.g;
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(uMist * (0.55 + lum * 0.7), uMist, 0.35), unk * 0.78);
        }` : ''}`)
  }
  m.customProgramCacheKey = () => `isl${o.sway ?? 0}${o.terrain ? 't' : ''}${mist ? 'm' : ''}`
  return m
}

export const lambert = (o: PatchOpts = {}, p: THREE.MeshLambertMaterialParameters = {}) =>
  patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...p }), o)
export const plain = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })

export function dotTexture(soft = 0.0): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 2, 32, 32, 31)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35 + soft * 0.1, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
export function rng(seed: number) { let s = seed || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } }
