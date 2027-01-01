/* Шейдер мятого кузова: трилинейный сдвиг по решётке плюс складки металла (из GRIDLOCK '02, Unlicense).
   Машина рисуется одним мешем: номер детали лежит в атрибуте part, оторванные детали шейдер прячет, болтающиеся крутит на петле */
import * as THREE from 'three';
import { STOP } from './config.js';
import { TAIL } from './tail.js';
import { lamplit } from './night.js';

const LAMP = new THREE.Color(TAIL).toArray().map(v => v.toFixed(5)).join();
export const BODY = 31;                        // номер "детали" для несъёмной части кузова
const BEND = `
uniform highp sampler2D uLat; uniform vec3 uHalf; uniform float uCy, uBent;
uniform int uBroken; uniform mat3 uTurn[8]; uniform vec3 uHinge[8]; attribute float part;
float fold(float x){ x=abs(fract(x)-.5)*2.; return x*x*1.7+x*.3-1.; }
vec4 folds(vec3 p){ float s=p.z*.9+p.y*1.15,w=sin(s*1.7+p.x*2.9)*.30+sin(p.x*4.7-s*3.1+1.)*.17,u=.5+.5*sin(p.x*2.3-s*3.7+w*3.),v=1.-.75*u; return vec4(fold(p.x*1.7+s*.95+w)*(.35+.65*u),fold(p.x*2.1-s*1.4-w*.8+.3)*v,fold(p.x*4.3+s*2.7+w*2.+.1)*(1.-abs(u*2.-1.)*.6),fold(s*2.3+p.x*.5+w)*(.4+.6*v)); }
float crease(vec4 f,vec3 k){ return k.x*(.085*f.x+.075*f.y+.022*f.z)+k.y*(.085*f.w+.04*f.y)+k.z*(.03*f.x+.03*f.y); }
vec3 bend(vec3 p){ if(uBent<.5) return p; vec3 h=uHalf,g=clamp((vec3(p.x,p.y-uCy,p.z)/h*.5+.5)*vec3(6.,2.,3.),vec3(0.),vec3(5.999,1.999,2.999)); ivec3 i=ivec3(g); vec3 f=g-vec3(i),o=vec3(0.),dx=o,dy=o,dz=o;
 for(int c=0;c<8;c++){ ivec3 e=ivec3(c&1,(c>>1)&1,c>>2); vec3 d=texelFetch(uLat,ivec2(((i.x+e.x)*3+i.y+e.y)*4+i.z+e.z,0),0).xyz,w=mix(1.-f,f,vec3(e)),s=vec3(e)*2.-1.; o+=d*(w.x*w.y*w.z); dx+=d*(s.x*w.y*w.z); dy+=d*(s.y*w.x*w.z); dz+=d*(s.z*w.x*w.y); }
 vec3 X=vec3(1,0,0)+dx*3./h.x,Y=vec3(0,1,0)+dy/h.y,Z=vec3(0,0,1)+dz*1.5/h.z,sq=clamp(vec3(1.-X.x,1.-Z.z,.5*(abs(X.y)+abs(X.z)+abs(Z.x)+abs(Z.y))),vec3(0.),vec3(.8,.8,.5));
 return p+o+normalize(vec3(0.,.35+max(p.y-uCy,-.2*h.y),p.z))*(crease(folds(p),sq)*.55); }
vec3 body(vec3 p){ int n=int(part+.5); if(((uBroken>>n)&1)==1) return vec3(0.); p=bend(p); return n<8?uTurn[n]*(p-uHinge[n])+uHinge[n]:p; }
`;
export function latTex() { const t = new THREE.DataTexture(new Float32Array(84 * 4), 84, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }
export function latSet(t, a, b = a, k = 1) { const d = t.image.data; for (let n = 0; n < 84; n++) for (let i = 0; i < 3; i++) d[n * 4 + i] = a[n * 3 + i] + (b[n * 3 + i] - a[n * 3 + i]) * k; t.needsUpdate = true; }
/* краска и стекло машин: мятых здесь, стоящих у обочин в parkedMesh.js */
export const PAINT = { vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: .36, metalness: .35 }, GLASS = { color: 0x10171a, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity: .84, roughness: .08, metalness: .5 };
/* matte - краска без блеска, как у будок и домов */
export function bendMats(s, tex, matte = false) {
  const u = { uLat: { value: tex }, uHalf: { value: new THREE.Vector3(...s.half) }, uCy: { value: s.cy }, uBent: { value: 0 }, uBroken: { value: 0 }, uTurn: { value: Array.from({ length: 8 }, () => new THREE.Matrix3()) }, uHinge: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uStop: { value: 0 } };
  const hook = m => { m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLamp;\n' + BEND).replace('#include <begin_vertex>', `vec3 transformed = body(position); vLamp = 0.;\n#ifdef USE_COLOR\n vLamp = step(distance(color, vec3(${LAMP})), .002);\n#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLamp; uniform float uStop;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1., .06, .03) * vLamp * uStop * ${STOP.glow.toFixed(2)};`); }; m.customProgramCacheKey = () => 'bend'; return lamplit(m); };
  return { u, body: hook(matte ? new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial(PAINT)),
    glass: hook(new THREE.MeshStandardMaterial(GLASS)),
    depth: hook(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })) };
}
