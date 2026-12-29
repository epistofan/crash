/* Сельские зомби: 24 взрослых из генератора людей (npcGen.js) с зелёной кожей. Вблизи полная модель, вдали коробочная, у сбитых та же полная модель разложена по 15 точкам рэгдолла.
   Оси модели: x вперёд, y вверх, z вправо. Детей в толпе нет и быть не должно */
import * as THREE from 'three';
import { generate, buildCharacter, shade, ARCH } from './npcGen.js';

const CAST = { ded: 3, babka: 3, traktor: 3, gopnik: 3, zhensh: 3, mehanik: 2, prodav: 2, milic: 2, predsed: 1, pochtal: 1, moto: 1 };
const SKIN = ['#8fb35a', '#7fa35c', '#9bb06a', '#76985e', '#a0b06e'], EYES = '#fff2c0', TALL = 1.82, REF = 1.7;       // TALL - рост рэгдолла, REF - рост коробочной модели
const BULK = { tall: 1.09, wide: 1.42, head: 1.42 };                                                            // насколько зомби крупнее обычных людей: рост, ширина, голова - чтобы читались из-за руля
export const SEGS = 10;                        // куски тела: 0 туловище, 1 голова, 2-3 плечи, 4-5 предплечья, 6-7 бёдра, 8-9 голени; левый первым
const SEG = { Head: 1, UpperArm_L: 2, UpperArm_R: 3, LowerArm_L: 4, LowerArm_R: 5, Hand_L: 4, Hand_R: 5, Thigh_L: 6, Thigh_R: 7, Shin_L: 8, Shin_R: 9, Foot_L: 8, Foot_R: 9 };

/* одна вершина несёт: jt - высота верхнего и нижнего сустава и доли их поворота, pt - кусок тела, высота таза и шеи, наклоняется ли с туловищем */
function person(arch, seed) {
  const s = generate(seed, arch); if (ARCH[arch].kid) throw new Error('В толпе только взрослые');
  s.H *= BULK.tall; s.build *= BULK.wide; s.headS *= BULK.head; s.skin = SKIN[seed % SKIN.length]; s.eyes = EYES; s.mouth = '#2c1512'; if (s.bag === 'avoska') s.bag = 'none';     // сетка авоськи - полтысячи граней
  const { mesh } = buildCharacter(s), src = mesh.geometry, P = src.attributes.position, C = src.attributes.color, I = src.attributes.skinIndex, W = src.attributes.skinWeight, bones = mesh.skeleton.bones, names = bones.map(b => b.name), J = {}, v = new THREE.Vector3();
  for (const b of bones) { b.getWorldPosition(v); J[b.name] = { x: v.z, y: v.y, z: -v.x }; }
  const n = P.count, pos = new Float32Array(n * 3), col = new Uint8Array(n * 3), jt = new Float32Array(n * 4), pt = new Float32Array(n * 4), byte = x => Math.max(0, Math.min(255, Math.round(255 * Math.sqrt(x))));
  for (let i = 0; i < n; i++) {
    const name = names[I.getX(i)], g = SEG[name] || 0, half = W.getX(i) < 1 ? .5 : 1, limb = g > 1, low = g === 4 || g === 5 || g > 7, L = g & 1 ? '_R' : '_L', a = g > 5 ? 'Thigh' + L : 'UpperArm' + L, b = g > 5 ? 'Shin' + L : 'LowerArm' + L;
    pos[i * 3] = P.getZ(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = -P.getX(i);
    /* грязь и слизь: часть граней одежды темнее, редкие - зелёные */
    let h = Math.sin(((i / 3 | 0) + seed * 7.7) * 78.233) * 43758.5453; h -= Math.floor(h); const k = g === 1 ? 1 : h < .1 ? .55 : 1, goo = g !== 1 && h > .975; col[i * 3] = byte(goo ? .1 : C.getX(i) * k); col[i * 3 + 1] = byte(goo ? .24 : C.getY(i) * k); col[i * 3 + 2] = byte(goo ? .02 : C.getZ(i) * k);
    jt.set(limb ? [J[a].y, J[b].y, low ? 1 : half, low ? half : 0] : [0, 0, 0, 0], i * 4); pt.set([g, J.Hips.y, J.Neck.y, name === 'Hips' || name === 'Root' || g > 5 ? 0 : 1], i * 4);
  }
  const geo = new THREE.BufferGeometry(); for (const [k, a, m, q] of [['position', pos, 3], ['color', col, 3, true], ['jt', jt, 4], ['pt', pt, 4]]) geo.setAttribute(k, new THREE.BufferAttribute(a, m, q)); src.dispose();
  const box = new THREE.Box3().setFromBufferAttribute(geo.attributes.position); return { s, geo, J, H: s.H, size: s.H / TALL, bag: s.bag !== 'none' && s.bag !== 'sumka', top: box.max.y, tris: n / 3 };
}
export const FOLK = []; for (const k in CAST) for (let i = 0; i < CAST[k]; i++) FOLK.push(person(k, 11 + FOLK.length * 17));
{ const n = f => (f.s.seed - 11) / 17 * 7 % 24; FOLK.sort((a, b) => n(a) - n(b)); }                                                     // чтобы в кучке не стояли три деда подряд

/* коробочная модель, одна на всех: номер краски в вершине, сами краски в строке палитры. Прозрачная краска прячет деталь */
const SLOT = { skin: 0, top: 1, bottom: 2, shoe: 3, hat: 4, skirt: 5, eye: 6, leg: 7 }, SLOTS = 8;
export function farBody() {
  const pos = [], slot = [], jt = [], pt = [], hip = .8, neck = 1.385, sh = 1.335, el = 1.055, leg = .765, kn = .43;
  const bx = (x, y, z, a, b, c, col, g) => { const q = new THREE.BoxGeometry(a, b, c).toNonIndexed().attributes.position, arm = g > 1 && g < 6, low = g === 4 || g === 5 || g > 7; for (let i = 0; i < q.count; i++) { pos.push(q.getX(i) + x, q.getY(i) + y, q.getZ(i) + z); slot.push(SLOT[col]); jt.push(...g > 1 ? [arm ? sh : leg, arm ? el : kn, 1, low ? 1 : 0] : [0, 0, 0, 0]); pt.push(g, hip, neck, g > 5 || g === 0 && y < .85 ? 0 : 1); } };
  bx(0, 1.1, 0, .22, .58, .32, 'top', 0); bx(0, .8, 0, .2, .16, .3, 'bottom', 0); bx(0, .62, 0, .34, .42, .4, 'skirt', 0); bx(.01, 1.59, 0, .28, .32, .24, 'skin', 1); bx(0, 1.77, 0, .32, .13, .28, 'hat', 1); for (const s of [-1, 1]) { const r = s > 0 ? 1 : 0; bx(.155, 1.62, s * .055, .02, .05, .055, 'eye', 1); bx(0, 1.2, s * .21, .1, .3, .1, 'top', 2 + r); bx(0, .97, s * .21, .085, .2, .085, 'top', 4 + r); bx(0, .82, s * .21, .08, .11, .06, 'skin', 4 + r); bx(0, .59, s * .08, .14, .36, .13, 'leg', 6 + r); bx(0, .24, s * .08, .11, .38, .11, 'leg', 8 + r); bx(.07, .045, s * .08, .26, .09, .11, 'shoe', 8 + r); }
  const geo = new THREE.BufferGeometry(); for (const [k, a, m] of [['position', pos, 3], ['slot', slot, 1], ['jt', jt, 4], ['pt', pt, 4]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(a, m)); return geo;
}
export function palette() {
  const d = new Float32Array(FOLK.length * SLOTS * 4), c = new THREE.Color(), hair = ['ushanka', 'kepka', 'helmet', 'kosynka', 'shlyapa', 'furazhka', 'kolpak', 'beret'];
  FOLK.forEach(({ s }, r) => { const long = s.bottom === 'skirt' || s.top === 'khalat', put = (k, hex) => { c.set(hex || '#000000'); d.set([c.r, c.g, c.b, hex ? 1 : 0], (r * SLOTS + SLOT[k]) * 4); }; put('skin', s.skin); put('top', s.apron ? s.apronColor : s.topColor); put('bottom', s.bottomColor); put('shoe', s.shoeColor); put('hat', hair.includes(s.hat) ? s.hatColor : s.hair === 'bald' ? s.skin : s.hairColor); put('skirt', long && (s.bottom === 'skirt' ? s.bottomColor : s.topColor)); put('eye', EYES); put('leg', s.bottom === 'skirt' ? shade(s.skin, .93) : s.bottomColor); });
  const t = new THREE.DataTexture(d, SLOTS, FOLK.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}
export const FAR = { h: REF };

/* шейдер: who = фаза шага, своё случайное число, строка тела в текстуре (меньше нуля - идёт), вариант. Вариант + 100 - дальняя модель даёт только тень, саму закрывает подробная */
const HEAD = `#include <common>
attribute vec4 jt,pt,who;uniform highp sampler2D uBody;
vec2 spin(vec2 p,float y,float a){float s=sin(a),c=cos(a);p.y-=y;return vec2(p.x*c-p.y*s,p.x*s+p.y*c+y);}`;
const MOVE = `vec3 transformed=position;
if(who.z>=0.){int r=int(who.z+.5),g=int(pt.x+.5)*3;vec4 p=vec4(position,1.);transformed=vec3(dot(texelFetch(uBody,ivec2(g,r),0),p),dot(texelFetch(uBody,ivec2(g+1,r),0),p),dot(texelFetch(uBody,ivec2(g+2,r),0),p));}
else{float g=pt.x,side=mod(g,2.)>.5?1.:-1.,ph=who.x,r=who.y;
if(g>5.5){float f=ph+(side>0.?3.1416:0.),lame=side>0.&&r>.6?.35:1.,knee=(.14+.75*max(0.,cos(f)))*lame;transformed.xy=spin(transformed.xy,jt.y,-knee*jt.w);transformed.xy=spin(transformed.xy,jt.x,(.46*sin(f)*lame+.06)*jt.z);}
else if(g>1.5){float down=side<0.?max(uBag,step(.75,fract(r*7.3))):step(.8,fract(r*13.7)),w=sin(ph*.5+side+r*6.)*.13;transformed.xy=spin(transformed.xy,jt.y,mix(.28+w,.12,down)*jt.w);transformed.xy=spin(transformed.xy,jt.x,mix(1.22+.3*fract(r*3.1)+w,.1+.3*sin(ph)*side,down)*jt.z);}
else if(g>.5){float t=(fract(r*5.7)-.5)*.8+sin(ph*.5)*.06,s=sin(t),c=cos(t);vec2 q=vec2(transformed.y-pt.z,transformed.z);transformed.yz=vec2(q.x*c-q.y*s+pt.z,q.x*s+q.y*c);}
transformed.xy=spin(transformed.xy,pt.y,-(.1+.12*fract(r*9.1)+.03*sin(ph*2.))*pt.w);transformed.y-=.028*abs(sin(ph));}`;
/* tex - текстура тел, bag - занята ли левая рука, pal - палитра дальней модели */
export function dress(mat, tex, bag = 0, pal = null) {
  const hide = pal && !mat.isMeshDepthMaterial; mat.customProgramCacheKey = () => 'folk' + !!pal + hide;
  mat.onBeforeCompile = s => {
    s.uniforms.uBody = { value: tex }; s.uniforms.uBag = { value: bag ? 1 : 0 }; if (pal) s.uniforms.uPal = { value: pal };
    s.vertexShader = s.vertexShader.replace('#include <common>', HEAD.replace('uniform highp', 'uniform float uBag;uniform highp') + (pal ? '\nattribute float slot;uniform highp sampler2D uPal;' : '')).replace('#include <begin_vertex>', MOVE + (pal ? `\nint row=int(who.w+.5);if(row>=100)row-=100;if(${hide ? 'who.w>99.||' : ''}texelFetch(uPal,ivec2(int(slot+.5),row),0).a<.5)transformed=vec3(0.);` : ''));
    if (pal) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n{int row=int(who.w+.5);if(row>=100)row-=100;vColor.rgb*=texelFetch(uPal,ivec2(int(slot+.5),row),0).rgb;}');
    else s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb*=color.rgb;\n#endif');                                                // краски лежат корнем в байтах: ещё раз умножить - вернуть линейные
  };
  return mat;
}
