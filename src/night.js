/* Ночной свет в шейдерах: к каждому материалу, на который светит солнце, добавляется свет фонарей (lampField.js) и фар игрока. Днём материалы не меняются совсем.
   Фонари - одна выборка из готовой карты, фары - десяток действий; настоящие лампы three.js стоили бы в разы дороже */
import * as THREE from 'three';
import { NIGHT } from './config.js';
import { SIZE, TOP } from './lampField.js';

const f = v => v.toFixed(3), P = THREE.Material.prototype;
export const night = { on: false }, U = { uField: { value: null }, uHeadP: { value: new THREE.Vector3() }, uHeadF: { value: new THREE.Vector3(1, 0, 0) }, uHeadR: { value: new THREE.Vector3(0, 0, 1) }, uHeadK: { value: new THREE.Vector2(1, 1) }, uOwn: { value: new THREE.Vector4() } };      // uOwn - мягкая подсветка у машины игрока: место и сила; uHeadK - целы ли левая и правая фара
const HEAD = 'uniform sampler2D uField;uniform vec3 uHeadP,uHeadF,uHeadR;uniform vec2 uHeadK;uniform vec4 uOwn;\n#define NIGHT\n';
const LIGHT = `#include <aomap_fragment>
{ vec3 wP=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz,wN=(vec4(normal,0.)*viewMatrix).xyz;
  reflectedLight.indirectDiffuse*=vec3(${NIGHT.ambient.map(f).join()});
  vec3 L=texture2D(uField,(wP.xz+wN.xz*1.3)/${f(SIZE)}+.5).rgb;L*=L*${f(TOP)};                                    // стена берёт свет перед собой, поэтому к фонарю она светлая, а от него тёмная
  L*=mix(.5,1.,wN.y*.5+.5)*(1.-.88*smoothstep(${f(NIGHT.fade[0])},${f(NIGHT.fade[1])},wP.y));
  vec3 d=wP-uHeadP;float l=length(d);d/=max(l,.01);float a=dot(d,uHeadF),s=dot(d,uHeadR)/max(a,.01),h=d.y-uHeadF.y*a;
  float beam=step(.05,a)*smoothstep(.62,.12,abs(s))*smoothstep(.13,-.03,h)*smoothstep(0.,1.6,l)*mix(uHeadK.x,uHeadK.y,smoothstep(-.14,.14,s))*${f(NIGHT.head[0])}/(1.+l*l/${f(NIGHT.head[1] ** 2)});
  L+=vec3(1.,.93,.78)*beam*(.4+.6*max(0.,-dot(wN,d)));
  vec3 o=wP-uOwn.xyz;L+=vec3(.95,.92,.85)*uOwn.w*smoothstep(${f(NIGHT.own[1])},1.2,length(o))*(.55+.45*wN.y);
  reflectedLight.directDiffuse+=diffuseColor.rgb*L; }`;
/* m - материал, список или всё, что внутри объекта. Повторный вызов ничего не портит */
export function lamplit(m) {
  if (!night.on) return m; if (m.isObject3D) { m.traverse(o => { for (const q of [o.material].flat()) if (q) lamplit(q); }); return m; }
  if (m.userData.lamplit || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isMeshPhongMaterial)) return m; m.userData.lamplit = true;
  const was = m.onBeforeCompile, key = m.customProgramCacheKey === P.customProgramCacheKey ? was.toString() : m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); if (!night.on) return; Object.assign(s.uniforms, U); s.fragmentShader = HEAD + s.fragmentShader.replace('#include <aomap_fragment>', LIGHT); };
  m.customProgramCacheKey = () => (typeof key === 'string' ? key : key.call(m)) + (night.on ? ' night' : ''); m.needsUpdate = true; return m;
}
/* при смене дня и ночи материалы собираются заново */
export function relight(scene) { scene.traverse(o => { for (const q of [o.material].flat()) if (q?.userData.lamplit) q.needsUpdate = true; }); }
