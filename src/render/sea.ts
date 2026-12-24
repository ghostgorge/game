import * as THREE from 'three'
import type { Island } from '../core/island.ts'
import { depthTexture } from './terrain.ts'

const VERT = `
uniform float uTime; uniform float uWave; uniform float uLvl; varying vec3 vW; varying float vH;
float wv(vec2 p){ return sin(p.x*.23+uTime*.9)*.5+sin(p.y*.31-uTime*.7+p.x*.11)*.35+sin((p.x+p.y)*.13+uTime*.5)*.6; }
void main(){
  vec4 w = modelMatrix*vec4(position,1.);
  float far = smoothstep(20.,90.,length(w.xz));
  vH = wv(w.xz); w.y += vH*uWave*(.12+far*.5)+uLvl;
  vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w;
}`
const FRAG = `
precision highp float;
uniform float uTime; uniform sampler2D uDepth; uniform vec3 uLight; uniform vec3 uSun; uniform vec3 uSunDir; uniform vec3 uFog; uniform float uFogFar; uniform float uStorm; uniform float uNight; uniform float uLvl;
varying vec3 vW; varying float vH;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
void main(){
  vec2 uv = vW.xz/160.+.5;
  float inside = step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
  float tx = texture2D(uDepth, uv*(160./161.)+.5/161.).r;
  float y = mix(-8., tx>.99 ? 40. : tx*12.-8., inside);
  float d = max(0., uLvl-y);
  // 近岸青绿 → 深海蓝，三段配色
  vec3 c = mix(vec3(.55,.93,.83), vec3(.13,.70,.74), smoothstep(.05,1.5,d));
  c = mix(c, vec3(.05,.44,.62), smoothstep(1.2,4.2,d));
  c = mix(c, vec3(.03,.28,.48), smoothstep(4.,8.,d));
  c = mix(c, vec3(.12,.27,.32), uStorm*.7);
  float n = ns(vW.xz*.55+vec2(uTime*.35,uTime*.22)), n2 = ns(vW.xz*1.7-vec2(uTime*.5,-uTime*.3));
  c *= .9+.2*n;
  // 岸边两道往复的浪沫
  float wob = (n-.5)*.35;
  float f1 = smoothstep(.09,.0,abs(d-(.18+.14*sin(uTime*.8+vW.x*.12))+wob*.4));
  float f2 = smoothstep(.1,.0,abs(d-(.62+.3*sin(uTime*.55+vW.z*.1+1.))+wob))*step(.42,n2);
  float cap = smoothstep(.62,.9,n*n2*1.9)*smoothstep(1.5,5.,d)*(.12+uStorm*.75);
  float foam = clamp(f1*.85+f2*.6+cap,0.,1.);
  vec3 V = normalize(cameraPosition-vW);
  vec3 N = normalize(vec3((n-.5)*.55,1.,(n2-.5)*.45));
  float sp = pow(max(dot(reflect(-uSunDir,N),V),0.),70.);
  float fr = pow(1.-max(V.y,0.),3.);
  vec3 col = c*uLight + uFog*fr*.32 + uSun*sp*(1.-uStorm)*(.9-uNight*.62);
  col = mix(col, vec3(1.)*(uLight*.95+.05), foam);
  float haze = smoothstep(uFogFar*.4,uFogFar*.96,length(cameraPosition-vW));
  float a = mix(.55,.97,smoothstep(.0,1.3,d));
  a = max(max(a, foam), haze);
  gl_FragColor = vec4(col, a*smoothstep(-.02,.04,d+.03));
  #include <tonemapping_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, haze); // 天空不走色调映射，雾色要在它之后混，海天才接得上
  #include <colorspace_fragment>
}`

export class Sea {
  mesh: THREE.Mesh
  pond: THREE.Mesh
  u: Record<string, THREE.IUniform>
  constructor(isl: Island) {
    this.u = {
      uTime: { value: 0 }, uWave: { value: 0.5 }, uDepth: { value: depthTexture(isl) }, uLight: { value: new THREE.Color(1, 1, 1) }, uSun: { value: new THREE.Color(1, 1, 1) },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uFog: { value: new THREE.Color('#bfe3ea') }, uFogFar: { value: 420 }, uStorm: { value: 0 }, uNight: { value: 0 }, uLvl: { value: 0 },
    }
    const g = new THREE.PlaneGeometry(1300, 1300, 170, 170); g.rotateX(-Math.PI / 2)
    // 近处网格更密：把顶点往中心收
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 650, z = p.getZ(i) / 650; p.setX(i, Math.sign(x) * Math.pow(Math.abs(x), 1.9) * 650); p.setZ(i, Math.sign(z) * Math.pow(Math.abs(z), 1.9) * 650) }
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true }))
    this.mesh.frustumCulled = false
    const pg = new THREE.CircleGeometry(isl.pond.r + 1.2, 28); pg.rotateX(-Math.PI / 2)
    this.pond = new THREE.Mesh(pg, new THREE.MeshPhongMaterial({ color: '#4fc6c4', transparent: true, opacity: 0.82, shininess: 90, specular: '#ffffff' }))
    this.pond.position.set(isl.pond.x, isl.pond.y, isl.pond.z)
  }
}
