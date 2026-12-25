/* Взрыв из спрайтов. Клубы огня рисуются один раз при запуске: 16 кадров в одной текстуре; потом это плоские картинки, повёрнутые к камере, все за один draw call */
import * as THREE from 'three';
import { BLAST as B } from './config.js';
import { min, max, exp } from './math.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const N = 48, FIRE = 0, GLOW = 1, SIDE = 4;     // SIDE - кадров в ряду
const S = { i: 0, p: new Float32Array(N * 3), v: new Float32Array(N * 3), t: new Float32Array(N).fill(9), life: new Float32Array(N).fill(1), size: new Float32Array(N), turn: new Float32Array(N), kind: new Uint8Array(N), at: new Float32Array(N * 4), look: new Float32Array(N * 4) };

/* ---- кадры: гроздь шаров с рваными краями, в середине белая, к краям жёлтая и бурая, со временем остывает в дым ---- */
const PAINT = `
varying vec2 u;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return n(p)*.5+n(p*2.1+7.)*.27+n(p*4.3+3.)*.15+n(p*8.7+1.)*.08;}
void main(){
  vec2 g=u*${SIDE}.,cell=floor(g),p=(fract(g)*2.-1.)*1.04;float a=(cell.x+cell.y*${SIDE}.)/${SIDE * SIDE - 1}.;
  float grow=.68+.32*(1.-pow(1.-a,3.));vec2 s=p/grow;
  s+=(vec2(fbm(s*3.+a*.9),fbm(s*3.+19.-a*.9))-.5)*.34;
  float z1=-9.,z2=-9.,face=0.,own=0.;
  for(int i=0;i<18;i++){
    float k=float(i),y=1.-(k+.5)/9.,r=sqrt(1.-y*y),w=k*2.39996;vec3 c=vec3(cos(w)*r,y,sin(w)*r)*(.4+.12*h(vec2(k,3.)));
    float R=.3+.16*h(vec2(k,8.)),d=dot(s-c.xy,s-c.xy);if(d>R*R)continue;
    float q=sqrt(R*R-d),z=c.z+q;if(z>z1){z2=z1;z1=z;face=q/R;own=h(vec2(k,5.));}else z2=max(z2,z);
  }
  if(z1<-8.){gl_FragColor=vec4(0.);return;}
  float f=fbm(s*5.+a*1.5),crease=smoothstep(0.,.2,z1-z2),rim=1.-smoothstep(.35,.95,length(s));
  float heat=.36+.62*face*mix(.55,1.,crease)+.3*rim+(f-.5)*.55+(own-.5)*.2-a*1.12;
  vec3 c=mix(vec3(.10,.085,.08),vec3(.36,.17,.06),smoothstep(-.35,.12,heat));
  c=mix(c,vec3(.93,.45,.07),smoothstep(.08,.34,heat));c=mix(c,vec3(1.,.80,.22),smoothstep(.3,.55,heat));c=mix(c,vec3(1.,.96,.72),smoothstep(.52,.72,heat));c=mix(c,vec3(1.),smoothstep(.7,.88,heat));
  float o=smoothstep(.0,.38,face+(z2>-8.?.3:0.))*smoothstep(1.,.9,max(abs(p.x),abs(p.y)));
  o*=smoothstep(0.,.22,f+.25-max(0.,a-.45)*1.45);
  gl_FragColor=vec4(c*o,o);
}`;
function paint(renderer) {
  const rt = new THREE.WebGLRenderTarget(B.px * SIDE, B.px * SIDE, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: PAINT }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false;
  const s = new THREE.Scene(); s.add(q); renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null); m.dispose(); q.geometry.dispose(); return rt.texture;
}

/* ---- картинки в мире. at: место и размер; look: поворот, кадр, прозрачность, вид ---- */
const mat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { map: { value: null } },
  // вплотную к камере огонь тает, иначе проезд сквозь взрыв закрывает весь экран
  // глубина берётся на B.near метров ближе к камере, чтобы кузов и асфальт не резали картинку по прямой
  vertexShader: `attribute vec4 at,look;varying vec2 u;varying vec3 q;void main(){u=position.xy+.5;q=look.yzw;float c=cos(look.x),s=sin(look.x);vec4 m=viewMatrix*vec4(at.xyz,1.);q.y*=smoothstep(${B.clear[0].toFixed(1)},${B.clear[1].toFixed(1)},-m.z);m.xy+=mat2(c,s,-s,c)*position.xy*at.w;gl_Position=projectionMatrix*m;vec4 k=projectionMatrix*vec4(m.xy,min(m.z+${B.near.toFixed(2)},-.3),1.);gl_Position.z=k.z/k.w*gl_Position.w;}`,
  fragmentShader: `uniform sampler2D map;varying vec2 u;varying vec3 q;
vec4 shot(float f){return texture2D(map,(vec2(mod(f,${SIDE}.),floor(f/${SIDE}.))+u)/${SIDE}.);}
void main(){if(q.z>.5){float r=max(0.,1.-length(u-.5)*2.);gl_FragColor=vec4(vec3(1.,.52,.14)*r*r*q.y,0.);return;}
float f=floor(q.x);gl_FragColor=mix(shot(f),shot(min(f+1.,${SIDE * SIDE - 1}.)),q.x-f)*q.y;}`,
});
let mesh, at, look;
export function initBlast(scene, renderer) {
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1); g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  g.setAttribute('at', at = new THREE.InstancedBufferAttribute(S.at, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('look', look = new THREE.InstancedBufferAttribute(S.look, 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
  mat.uniforms.map.value = paint(renderer); mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);
}
function add(kind, x, y, z, v, up, out, wait, life, size) {
  const i = S.i = (S.i + 1) % N, m = i * 3; S.p[m] = x; S.p[m + 1] = y; S.p[m + 2] = z; S.v[m] = v[0] * .5 + rnd(-out, out); S.v[m + 1] = up; S.v[m + 2] = v[2] * .5 + rnd(-out, out);
  S.t[i] = -wait; S.life[i] = life; S.size[i] = size; S.turn[i] = rnd(0, 6.28); S.kind[i] = kind;
}
export function blast(p, v) {
  add(GLOW, p[0], p[1] + .6, p[2], v, 0, 0, 0, B.life * .55, B.size * 2.6);
  for (let k = 0; k < B.balls; k++) {          // первый клуб самый большой, остальные вспыхивают вокруг него следом
    const r = k ? B.size * .24 : 0, a = k * 2.4 + rnd(-.4, .4);
    add(FIRE, p[0] + Math.cos(a) * r, p[1] + (k ? rnd(0, B.size * .3) : .5), p[2] + Math.sin(a) * r, v, rnd(1, 2.6), k ? 1.4 : 0, k ? rnd(0, .22) : 0, B.life * rnd(.8, 1.1), B.size * (k ? rnd(.5, .8) : 1));
  }
}
export function clearBlast() { S.t.fill(9); S.life.fill(1); }
export function stepBlast(dt) {
  const slow = exp(-2.2 * dt);
  for (let i = 0, m = 0; i < N; i++, m += 3) { if (S.t[i] >= S.life[i]) continue; S.t[i] += dt; if (S.t[i] < 0) continue; for (let j = m; j < m + 3; j++) { S.p[j] += S.v[j] * dt; S.v[j] *= slow; } }
}
export function drawBlast() {
  let n = 0;
  for (let j = 1; j <= N; j++) {               // от старых к новым, живые подряд
    const i = (S.i + j) % N, k = S.t[i] / S.life[i], m = i * 3, o = n * 4; if (k < 0 || k >= 1) continue; const glow = S.kind[i] === GLOW, pop = 1 - exp(-S.t[i] * 26);
    S.at[o] = S.p[m]; S.at[o + 1] = S.p[m + 1]; S.at[o + 2] = S.p[m + 2]; S.at[o + 3] = S.size[i] * (glow ? .7 + .3 * pop : .5 + .5 * pop + .25 * k);
    S.look[o] = S.turn[i]; S.look[o + 1] = k ** 1.25 * (SIDE * SIDE - 1); S.look[o + 2] = glow ? (1 - k) * (1 - k) : min(1, max(0, (1 - k) * 5)); S.look[o + 3] = S.kind[i]; n++;
  }
  mesh.visible = n > 0; mesh.geometry.instanceCount = n; if (n) at.needsUpdate = look.needsUpdate = true;
}
