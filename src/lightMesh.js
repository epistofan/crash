/* Светофор: стойка, корпус и три огня. Горят по очереди, считает шейдер: поперечные улицы в противофазе. Сбитый мигает и гаснет */
import * as THREE from 'three';
import { LIGHTS as L } from './config.js';
import { mergeGeo, tint } from './carModels.js';

const HEAD = 2.95, R = .15, GAP = .36, LAMPS = [0xff0a03, 0xff9a06, 0x12e85c], time = { value: 0 };
export function lightGeo() {
  const box = (w, h, d, y, z, c) => tint(new THREE.BoxGeometry(w, h, d).translate(0, y, z), c), y = i => HEAD + (1 - i) * GAP;
  return mergeGeo([
    tint(new THREE.CylinderGeometry(.06, .08, L.len, 6).translate(0, L.len / 2, 0), 0x8d9193), box(.62, 1.3, .04, HEAD, .1, 0xe6e2d6), box(.54, 1.22, .05, HEAD, .11, 0x17191a), box(.42, 1.12, .24, HEAD, .02, 0x24282a),
    ...LAMPS.map((_, i) => box(.38, .03, .18, y(i) + R + .015, .22, 0x101213)), ...LAMPS.map((c, i) => tint(new THREE.CircleGeometry(R, 12).translate(0, y(i), .145), c)),
  ], [0, 0, 0, 0, 0, 0, 0, 1, 2, 3]);            // part: 0 - железо, 1..3 - какой огонь
}
/* lit: сдвиг по кругу огней и яркость, свои у каждого светофора */
export function lightMat() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = s => {
    s.uniforms.time = time;
    s.vertexShader = 'attribute float part;attribute vec2 lit;uniform float time;varying vec2 vLamp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{ float t=fract(time/${L.cycle.toFixed(1)}+lit.x),on=t<.42?3.:t<.5?2.:1.;vLamp=vec2(step(.5,part),step(abs(part-on),.5)*lit.y); }`);
    s.fragmentShader = 'varying vec2 vLamp;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nvec3 glow=diffuseColor.rgb*vLamp.x*vLamp.y*1.25;diffuseColor.rgb*=mix(1.,.16,vLamp.x);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow+diffuseColor.rgb*.16;');
  };
  return mat;
}
export const lightAttr = list => { const a = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2); list.forEach((p, i) => a.setXY(i, Math.abs(Math.sin(p.yaw)) > .7 ? .5 : 0, 1)); return a; };
/* раз в кадр: крутит огни и гасит сбитые */
export function drawLights(list, attr) {
  const now = performance.now() / 1000; time.value = now % (L.cycle * 100);
  list.forEach((p, i) => { if (p.down) p.since ??= now; else p.since = null; const want = !p.down ? 1 : now - p.since < L.flicker && Math.random() < .5 ? 1.4 : 0; if (attr.getY(i) !== Math.fround(want)) { attr.setY(i, want); attr.needsUpdate = true; } });
}
