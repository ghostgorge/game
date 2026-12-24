import * as THREE from 'three'
import type { BuildingId } from '../core/types.ts'
import { boatGeo, buildingModel, vehicleGeo } from './models.ts'
import type { Model } from './models.ts'

/** 界面里的建筑小像：直接拿游戏里的模型拍照，图标和实物永远一致 */
let R: THREE.WebGLRenderer | null = null
let scene: THREE.Scene, cam: THREE.OrthographicCamera, holder: THREE.Group
const cache = new Map<string, string>()
const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), lit = new THREE.MeshBasicMaterial({ color: '#ffd98a' }), hot = new THREE.MeshBasicMaterial({ vertexColors: true }), glass = new THREE.MeshLambertMaterial({ color: '#cfeef0', transparent: true, opacity: 0.38, depthWrite: false })
const flame = new THREE.MeshBasicMaterial({ color: '#ff9a2e' }), flameIn = new THREE.MeshBasicMaterial({ color: '#ffe08a' })

function init() {
  if (R) return R
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true
  scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80); holder = new THREE.Group()
  const sun = new THREE.DirectionalLight('#fff1d6', 2.7); sun.position.set(-5, 9, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -7, far: 40 }); sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.03
  scene.add(new THREE.HemisphereLight('#dff0f5', '#b59a6a', 1.75), sun, holder)
  return R
}
export function modelGroup(m: Model): THREE.Group {
  const g = new THREE.Group(), add = (geo: THREE.BufferGeometry | undefined, mat: THREE.Material, p?: [number, number, number]) => { if (!geo) return; const o = new THREE.Mesh(geo, mat); if (p) o.position.set(...p); o.castShadow = o.receiveShadow = mat === solid; g.add(o) }
  add(m.geo, solid); add(m.lit, lit); add(m.hot, hot); add(m.glass, glass); for (const s of m.spins) add(s.geo, solid, s.p)
  for (const [x, y, z, s] of m.flames) { const a = new THREE.Mesh(new THREE.ConeGeometry(0.34 * s, 1.0 * s, 6), flame), b = new THREE.Mesh(new THREE.ConeGeometry(0.2 * s, 0.7 * s, 6), flameIn); a.position.set(x, y + 0.5 * s, z); b.position.set(x + 0.08, y + 0.4 * s, z + 0.18 * s); g.add(a, b) }
  return g
}
function shoot(key: string, make: () => THREE.Object3D, px: number, yaw = 0.62): string {
  const hit = cache.get(key); if (hit) return hit
  const r = init(); holder.clear(); const o = make(); holder.add(o)
  const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), dir = new THREE.Vector3(Math.sin(yaw), 0.62, Math.cos(yaw)).normalize()
  cam.position.copy(c).addScaledVector(dir, 30); cam.lookAt(c); cam.updateMatrixWorld()
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const v = new THREE.Vector3()
  o.traverse(q => { const g = (q as THREE.Mesh).geometry; if (!g) return; q.updateWorldMatrix(true, false); const a = g.attributes.position; for (let i = 0; i < a.count; i += 2) { v.fromBufferAttribute(a, i).applyMatrix4(q.matrixWorld).applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) } })
  const h = Math.max(x1 - x0, y1 - y0) / 2 * 1.05, mx = (x0 + x1) / 2, my = (y0 + y1) / 2
  Object.assign(cam, { left: mx - h, right: mx + h, top: my + h, bottom: my - h }); cam.updateProjectionMatrix()
  r.setSize(px, px, false); r.setClearColor(0, 0); r.render(scene, cam)
  const url = r.domElement.toDataURL('image/png'); cache.set(key, url); holder.clear(); return url
}
export const buildingThumb = (t: BuildingId, lvl = 1, px = 192) => shoot(`b${t}${lvl}${px}`, () => modelGroup(buildingModel(t, lvl)), px)
export const boatThumb = (lvl: number, px = 160) => shoot(`s${lvl}${px}`, () => new THREE.Mesh(boatGeo(lvl), solid), px, 0.9)
export const vehicleThumb = (lvl: number, px = 160) => shoot(`v${lvl}${px}`, () => new THREE.Mesh(vehicleGeo(lvl), solid), px, 0.9)
