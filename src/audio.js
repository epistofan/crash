/* Звук: всё синтезируется. Браузер разрешает его только после первого нажатия */
import { max, min, sat } from './math.js';
import { rate } from './camera.js';

const rnd = (a, b) => a + Math.random() * (b - a);
export const sound = { on: true, ac: null, last: 0, roared: 0, throats: 0,
  start() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const ac = this.ac = new A(), out = this.out = ac.createGain(), cp = ac.createDynamicsCompressor(); out.gain.value = this.on ? .7 : 0; out.connect(cp).connect(ac.destination);
    const n = this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.lp = ac.createBiquadFilter(); this.lp.type = 'lowpass'; this.eg = ac.createGain(); this.eg.gain.value = 0;
    this.eng = [1, .5, 1.51].map((m, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = i ? 'square' : 'sawtooth'; o.m = m; g.gain.value = [.5, .4, .12][i]; o.connect(g).connect(this.lp); o.start(); return o; }); this.lp.connect(this.eg).connect(out);
    const loop = (f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = n; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { g: g.gain, f: b.frequency }; };
    this.sk = loop(1100, 5); this.sc = loop(2600, 1.2);                                                         // визг шин и скрежет
    this.voice = [0, 1, 2].map(() => { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = 0; o.connect(f).connect(g).connect(out); o.start(); return { o, g }; });
  },
  mute(on) { this.on = on; if (this.ac) this.out.gain.value = on ? .7 : 0; },
  hit(type, f, q, g, a, d, at = 0) { const ac = this.ac; if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), e = ac.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.001, t + a + d); s.connect(b).connect(e).connect(this.out); s.start(t, Math.random()); s.stop(t + a + d + .05); },
  tone(f, g, d, at = 0, type = 'sine', f2 = f) { const ac = this.ac; if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), e = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(e).connect(this.out); o.start(t); o.stop(t + d); },
  crash(v) { const k = sat(v / 26), st = 1 / rate(); this.tone(95, .5 + .5 * k, .18 + .3 * k, 0, 'sine', 32); this.hit('lowpass', 900 + 2400 * k, .6, .5 + k, .002, .12 + .45 * k); const n = 3 + k * 16 | 0; for (let i = 0; i < n; i++) this.hit('bandpass', rnd(350, 2600), rnd(3, 14), rnd(.4, 1.3) * (.4 + k), .001, rnd(.03, .14), Math.random() ** 1.6 * (.08 + .5 * k) * min(st, 2.2)); },
  blast(g) { this.tone(78, g, .9, 0, 'sine', 24); this.hit('lowpass', 420, .7, g * 1.6, .004, 1.3); this.hit('lowpass', 1900, .5, g * .9, .002, .35); },
  splat(g) { this.hit('lowpass', 700, 1.5, g * 1.1, .002, .16); this.hit('bandpass', rnd(300, 600), 4, g, .004, .1, .04); this.tone(150, g * .5, .14, 0, 'sine', 48); this.growl(g); },
  /* рык: хриплая пила, дрожащая 20-35 раз в секунду, через два резонанса глотки, рот раскрывается и закрывается. Голос у каждого свой */
  growl(g) {
    const ac = this.ac; if (!ac || g < .05) return; const t = ac.currentTime + .03; if (t - this.roared < .09 || this.throats >= 5) return; this.roared = t; this.throats++;
    const d = rnd(.45, .85), f = rnd(62, 120), size = rnd(.85, 1.2), env = ac.createGain(), rasp = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain(), src = ac.createOscillator(), low = ac.createOscillator(), air = ac.createBufferSource(), breath = ac.createGain();
    src.type = 'sawtooth'; low.type = 'square'; for (const [o, k] of [[src, 1], [low, .503]]) { o.frequency.setValueAtTime(f * k, t); o.frequency.linearRampToValueAtTime(f * k * rnd(1.25, 1.6), t + d * .25); o.frequency.exponentialRampToValueAtTime(f * k * .6, t + d); o.connect(rasp); }
    air.buffer = this.noise; breath.gain.value = .35; air.connect(breath).connect(rasp); rasp.gain.value = .55; lfo.type = 'triangle'; lfo.frequency.setValueAtTime(rnd(26, 36), t); lfo.frequency.linearRampToValueAtTime(rnd(16, 22), t + d); depth.gain.value = .45; lfo.connect(depth).connect(rasp.gain);
    for (const [from, open, shut, q, v] of [[320, 720, 300, 5, 1], [900, 1250, 750, 7, .55]]) { const b = ac.createBiquadFilter(), m = ac.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(from * size, t); b.frequency.linearRampToValueAtTime(open * size, t + d * .3); b.frequency.linearRampToValueAtTime(shut * size, t + d); m.gain.value = v; rasp.connect(b).connect(m).connect(env); }
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(g * 1.5, t + .05); env.gain.setValueAtTime(g * 1.5, t + d * .45); env.gain.exponentialRampToValueAtTime(.001, t + d); env.connect(this.out);
    for (const o of [src, low, lfo]) { o.start(t); o.stop(t + d + .02); } air.start(t, Math.random()); air.stop(t + d + .02); src.onended = () => { this.throats--; env.disconnect(); };
  },
  boing() { this.tone(120, .5, .35, 0, 'sine', 420); this.hit('lowpass', 500, .8, .6, .002, .2); },
  whoosh() { this.hit('bandpass', 700, .8, .9, .25, .9); this.tone(70, .4, .8, 0, 'sawtooth', 210); },
  ice() { for (let i = 0; i < 5; i++) this.tone(1200 + i * 380, .12, .5, i * .07, 'triangle'); },
  beep(f) { this.tone(f, .35, f > 600 ? .6 : .22, 0, 'square'); },
  post(g) { this.hit('bandpass', 480, 7, g, .001, .3); this.tone(210, g * .3, .5, 0, 'triangle', 165); this.tone(523, g * .12, .7, .01, 'triangle', 500); },
  glass(g) { for (let i = 0; i < 9; i++) this.tone(rnd(2400, 7200), g * .07, rnd(.05, .3), Math.random() * .25, 'triangle'); this.hit('highpass', 4200, .7, g * .5, .002, .22); },
  clank(g) { const t = performance.now(); if (t - this.last < 60) return; this.last = t; this.tone(rnd(280, 900), g * .1, .16, 0, 'square'); this.hit('bandpass', rnd(1200, 3000), 6, g * .5, .001, .08); },
  rivals(list, me) {                           // раз в кадр: моторы трёх ближайших соперников
    if (!this.ac) return; const t = this.ac.currentTime; let from = -1;
    for (const v of this.voice) {
      let near = null, best = 1e9; for (const c of list) if (c.health > 0) { const x = c.p[0] - me.p[0], y = c.p[1] - me.p[1], z = c.p[2] - me.p[2], d = Math.sqrt(x * x + y * y + z * z); if (d > from && d < best) { best = d; near = c; } }
      from = best; v.g.gain.setTargetAtTime(near ? .26 / (1 + best * best / 90) : 0, t, .08); if (near) v.o.frequency.setTargetAtTime(max(14, near.rpm / 60 * 1.6 * (.4 + .6 * rate())), t, .04);
    }
  },
  run(c, scrape) {                             // раз в кадр: мотор, шины, скрежет
    if (!this.ac) return; const t = this.ac.currentTime, r = rate(), f = c.rpm / 60 * 2 * (.4 + .6 * r), slip = max(...c.slip);
    for (const o of this.eng) o.frequency.setTargetAtTime(max(12, f * o.m), t, .03);
    this.lp.frequency.setTargetAtTime(260 + c.rpm * .22 + c.thr * 900, t, .05); this.eg.gain.setTargetAtTime(c.health > 0 ? .09 + c.thr * .12 : 0, t, .06);
    this.sk.g.setTargetAtTime(slip * .3, t, .04); this.sk.f.setTargetAtTime((800 + slip * 500) * (.5 + .5 * r), t, .05); this.sc.g.setTargetAtTime(scrape * .35, t, .03);
  } };
