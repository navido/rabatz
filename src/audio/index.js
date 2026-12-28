// Sound with the Web Audio API, no network. Five short CC0 recordings, everything else is made here. Without AudioContext all calls do nothing.
//   music -> filter -> step back (duck) \
//   effects + room echo ----------------- master -> limiter -> soft edge -> speaker
//   crowd ------------------------------ /
import { FIELD } from '../shared/constants.js';
import { createBand } from './band.js';
import { SOUNDS } from './effects.js';
import { crowd, drum, DRUMS, noise, room } from './kit.js';
import { SONGS } from './songs.js';

const SAMPLES = typeof __SAMPLES__ === 'undefined' ? {} : __SAMPLES__;
const VOICES = 10;          // sounds at once. More only costs battery and turns into noise
const EDGE = 0.96;          // no sample is louder
const LEVEL = { master: 1, music: 0.5, effects: 1.4, crowd: 0.55 };
const place01 = (v, size) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(1, v / size)) : 0);

export function createAudio() {
  const win = globalThis.window;
  let ctx = null, bus = null, band = null, on = true, playing = false, hurry = false, tune = 'dach', roomOf = '';
  let me = 0, joy = 0, loud = -1, tick = 0, tone = null, charge = null, bed = null, filter = 0, rotor = null, white = null, people = null;
  let voices = [];
  const recordings = {}, drums = {}, last = {};

  // ---- the desk ----
  function build(AC) {
    ctx = new AC();
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const comp = ctx.createDynamicsCompressor(), edge = ctx.createWaveShaper(), half = gain(0.5);
    comp.threshold.value = -9; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = 0.002; comp.release.value = 0.12;
    // A limiter lets the first moment of a hit through. This curve is straight up to 0.7 and then bends, so nothing ever clips.
    const c = new Float32Array(2049);
    for (let i = 0; i < c.length; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + (EDGE - 0.7) * Math.tanh((a - 0.7) / (EDGE - 0.7))); }
    edge.curve = c; comp.connect(half); half.connect(edge); edge.connect(ctx.destination);
    const master = gain(LEVEL.master, comp), dip = ctx.createBiquadFilter(), duck = gain(1, master), echo = ctx.createConvolver(), wet = gain(0.5, master);
    dip.type = 'lowpass'; dip.frequency.value = 18000; dip.Q.value = 0.6; dip.connect(duck); echo.connect(wet);
    const music = gain(LEVEL.music, dip), send = gain(LEVEL.music, echo); // the pause closes both
    bus = { master, duck, dip, echo, music, send, effects: gain(LEVEL.effects, master), wet: gain(0.35, echo), crowd: gain(LEVEL.crowd, master) };
    const list = (make, rate = ctx.sampleRate) => { const b = ctx.createBuffer(make.length, make[0].length, rate); make.forEach((d, i) => b.getChannelData(i).set(d)); return b; };
    bus.list = list;
    const next = noise(4711); white = list([Float32Array.from({ length: ctx.sampleRate }, next)]);
    people = list([crowd(22050, 4, 11), crowd(22050, 4, 77)], 22050);
    band = createBand(ctx, { out: music, send, buffer });
    for (const [k, v] of Object.entries(SAMPLES)) {
      try { ctx.decodeAudioData(Uint8Array.from(atob(v), (x) => x.charCodeAt(0)).buffer, (b) => { recordings[k] = b; }, () => {})?.catch?.(() => {}); } catch { /* a made sound takes its place */ }
    }
    tuneIn();
  }
  const buffer = (name) => (drums[name] ||= bus.list([drum(name, ctx.sampleRate)]));
  function tuneIn() {
    band.set(tune);
    const [seconds, bright] = SONGS[tune].room;
    if (roomOf !== tune) { roomOf = tune; bus.echo.buffer = bus.list([room(ctx.sampleRate, seconds, bright, 5), room(ctx.sampleRate, seconds, bright, 6)]); }
  }
  function unlock() {
    const AC = win?.AudioContext || win?.webkitAudioContext;
    if (!on || !AC) return;
    if (!ctx) {
      try { if (win.navigator.audioSession) win.navigator.audioSession.type = 'ambient'; } catch { /* not supported */ }
      try { build(AC); } catch { ctx?.close?.()?.catch?.(() => {}); ctx = null; band = null; return; }
    }
    if (ctx.state !== 'running' && !win.document.hidden) ctx.resume()?.catch?.(() => {});
  }
  for (const t of ['pointerup', 'touchend', 'keydown']) win?.addEventListener(t, unlock, { capture: true, passive: true });
  win?.document.addEventListener('visibilitychange', () => { if (!ctx) return; if (win.document.hidden) { hush(); ctx.suspend()?.catch?.(() => {}); } else unlock(); });
  const ready = () => ctx && on && ctx.state === 'running';

  // ---- voices ----
  function open(name, e) {
    const o = SOUNDS[name], t = ctx.currentTime, same = voices.filter((v) => v.name === name);
    if (o.gap && t - (last[name] ?? -9) < o.gap) return null;
    if (same.length >= o.max) same[0].stop();
    else if (voices.length >= VOICES) {
      const weak = voices.reduce((a, b) => (b.p < a.p ? b : a));
      if (weak.p > o.p) return null;
      weak.stop();
    }
    last[name] = t;
    const out = ctx.createGain(), rate = o.tuned ? 1 : 0.94 + Math.random() * 0.12, far = Math.abs(place01(e.x, FIELD.x));
    out.gain.value = (o.g || 1) * (1 - 0.15 * far);
    const pan = ctx.createStereoPanner && !o.bus ? ctx.createStereoPanner() : null, side = me === 1 ? -1 : 1;
    if (pan) { pan.pan.value = 0.6 * side * place01(e.z, FIELD.z); out.connect(pan); }
    const end = pan || out; end.connect(bus.effects); end.connect(bus.wet);
    let until = 0, final = null;
    const voice = {
      name, p: o.p, world: o.world,
      stop() { // fades in a few milliseconds, so there is no click
        voices = voices.filter((v) => v !== voice);
        out.gain.setTargetAtTime(0, ctx.currentTime, 0.012); crowdOut?.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
        for (const s of sources) try { s.stop(ctx.currentTime + 0.08); } catch { /* already over */ }
      },
    };
    const sources = []; let crowdOut = null;
    const run = (source, at, d, offset) => { if (offset === undefined) source.start(at); else source.start(at, offset); source.stop(at + d); sources.push(source); if (at + d > until) { until = at + d; final = source; } };
    const env = (v, d, at, a = 0.004, flat = false, to = out) => {
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + a);
      if (flat) g.gain.setValueAtTime(v, at + Math.max(a, d - 0.12)); g.gain.exponentialRampToValueAtTime(0.0008, at + d); g.gain.linearRampToValueAtTime(0, at + d + 0.01);
      g.connect(to); return g;
    };
    const slide = (param, from, to, at, d, bend) => { param.setValueAtTime(from, at); if (!to) return; if (bend) param.setTargetAtTime(to, at + d * bend * 0.7, d * 0.12); else param.exponentialRampToValueAtTime(to, at + d); };
    const s = {
      tone(f, d, { to, v = 0.12, type = 'sine', at = 0, a, flat, bend } = {}) {
        const osc = ctx.createOscillator(); osc.type = type; slide(osc.frequency, f * rate, to && to * rate, t + at, d, bend);
        osc.connect(env(v, d, t + at, a, flat)); run(osc, t + at, d + 0.02);
      },
      hiss(d, { f = 1200, to, v = 0.12, q = 0.8, at = 0, a } = {}) {
        const src = ctx.createBufferSource(), k = ctx.createBiquadFilter(); src.buffer = white; src.loop = true;
        k.type = 'bandpass'; k.Q.value = q; slide(k.frequency, f * rate, to && to * rate, t + at, d);
        src.connect(k); k.connect(env(v * 1.8, d, t + at, a)); run(src, t + at, d + 0.02, Math.random() * 0.9); // the filter takes much away
      },
      sample(b, { v = 0.5, rate: r = 1, at = 0 } = {}) {
        const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; src.playbackRate.value = r * rate; g.gain.value = v;
        src.connect(g); g.connect(out); run(src, t + at, b.duration / (r * rate) + 0.01);
      },
      hit(drumName, more) { s.sample(buffer(drumName), more); },
      play(recording, more) { if (!recordings[recording]) return false; s.sample(recordings[recording], more); return true; },
      roar(d, { v = 0.5, rate: r = 1, at = 0, a = 0.1 } = {}) {
        if (!crowdOut) { crowdOut = ctx.createGain(); crowdOut.connect(bus.crowd); }
        const src = ctx.createBufferSource(); src.buffer = people; src.loop = true; src.playbackRate.value = r;
        src.connect(env(v * 2.6, d, t + at, a, false, crowdOut)); run(src, t + at, d + 0.02, Math.random() * 3);
      },
      sweep(from, to, d) { if (pan) { pan.pan.setValueAtTime(from * side, t); pan.pan.linearRampToValueAtTime(to * side, t + d); } },
    };
    voices.push(voice);
    return { s, o, close() { if (!final) { voice.stop(); end.disconnect(); return; } final.onended = () => { voices = voices.filter((v) => v !== voice); end.disconnect(); crowdOut?.disconnect(); }; } };
  }
  function duck(amount) {
    const g = bus.duck.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t); g.setTargetAtTime(1 - amount, t, 0.012); g.setTargetAtTime(1, t + 0.09 + amount * 0.5, 0.1 + amount * 0.35);
  }

  // ---- the crowd and the charge ----
  function openCrowd() {
    if (bed || !SONGS[tune].crowd) return;
    const src = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = people; src.loop = true; k.type = 'lowpass'; k.frequency.value = 900; g.gain.value = 0;
    src.connect(k); k.connect(g); g.connect(bus.crowd); src.start(ctx.currentTime, 1); src.onended = () => g.disconnect();
    bed = { src, k, g }; loud = -1;
  }
  function closeCrowd() { if (!bed) return; bed.g.gain.setTargetAtTime(0, ctx.currentTime, 0.08); bed.src.stop(ctx.currentTime + 0.5); bed = null; }
  function hum(c) {
    if (!(c > 0)) { endCharge(); return; }
    const t = ctx.currentTime, f = 150 * 2 ** (c * 1.6);
    if (!tone) {
      const a = ctx.createOscillator(), b = ctx.createOscillator(), k = ctx.createBiquadFilter(), g = ctx.createGain();
      a.type = 'sawtooth'; b.type = 'triangle'; a.frequency.value = b.frequency.value = f; b.detune.value = 1205; k.type = 'lowpass'; k.frequency.value = 500; g.gain.value = 0;
      a.connect(k); b.connect(k); k.connect(g); g.connect(bus.effects); a.start(); b.start(); a.onended = () => g.disconnect();
      tone = { a, b, k, g }; charge = null;
    }
    if (c === charge) return; // full: the tone stays as it is
    charge = c;
    tone.a.frequency.setTargetAtTime(f, t, 0.02); tone.b.frequency.setTargetAtTime(f, t, 0.02);
    tone.k.frequency.setTargetAtTime(500 + 1900 * c, t, 0.03); tone.g.gain.setTargetAtTime(0.03 + 0.05 * c, t, 0.03);
  }
  function endCharge() { if (!tone) return; const t = ctx.currentTime; tone.g.gain.cancelScheduledValues(t); tone.g.gain.setTargetAtTime(0, t, 0.006); tone.a.stop(t + 0.04); tone.b.stop(t + 0.04); tone = null; }

  // the helicopter of the flight: deep noise, chopped 13 times per second, and a low growl. v: 0..1
  function fly(v) {
    if (!(v > 0) || !ready()) { if (rotor) { rotor.g.gain.setTargetAtTime(0, ctx.currentTime, 0.12); for (const n of rotor.run) n.stop(ctx.currentTime + 0.7); rotor = null; } return; }
    if (!rotor) {
      const src = ctx.createBufferSource(), k = ctx.createBiquadFilter(), chop = ctx.createGain(), beat = ctx.createOscillator(), depth = ctx.createGain(), low = ctx.createOscillator(), g = ctx.createGain();
      src.buffer = white; src.loop = true; k.type = 'lowpass'; k.frequency.value = 260; chop.gain.value = 0.5; beat.frequency.value = 13; depth.gain.value = 0.5; low.type = 'sawtooth'; low.frequency.value = 52; g.gain.value = 0;
      src.connect(k); low.connect(k); k.connect(chop); beat.connect(depth); depth.connect(chop.gain); chop.connect(g); g.connect(bus.effects); const run = [src, beat, low]; for (const n of run) n.start(); src.onended = () => g.disconnect(); rotor = { g, run };
    }
    rotor.g.gain.setTargetAtTime(v * 0.3, ctx.currentTime, 0.15);
  }

  function hush() { // everything that belongs to the running match becomes silent
    if (!ctx) return;
    endCharge(); closeCrowd(); fly(0);
    for (const v of voices.filter((x) => x.world)) v.stop();
  }
  function shut() {
    const t = ctx.currentTime;
    for (const n of [bus.music, bus.send]) n.gain.setTargetAtTime(playing ? LEVEL.music : 0, t, playing ? 0.02 : 0.05);
    if (playing) band.play(); else { band.stop(); hush(); }
  }
  return {
    unlock,
    setOn(v) {
      if (v === on) { if (v && ctx) unlock(); return; }
      on = v;
      if (v) unlock(); else if (ctx) { hush(); for (const x of voices) x.stop(); ctx.suspend()?.catch?.(() => {}); }
    },
    place(id) { tune = Object.hasOwn(SONGS, id) ? id : 'dach'; if (!ctx) return; if (band.song !== SONGS[tune]) closeCrowd(); tuneIn(); },
    event(e) {
      if (!ready() || !e || !Object.hasOwn(SOUNDS, e.type)) return;
      const o = SOUNDS[e.type];
      joy = Math.min(1, joy + (o.joy || 0));
      const v = open(e.type, e); if (!v) return;
      if (o.duck) duck(o.duck);
      o.run(v.s, e); v.close();
    },
    music(now, faster = false) { hurry = faster; if (now === playing) return; playing = now; if (ctx) shut(); },
    rotor: fly,
    // Called with every picture. state and who are optional: the match and the own team (0 or 1)
    update(state = null, who = me) {
      me = who === 1 ? 1 : 0;
      if (!ready() || !playing) return;
      const t = ctx.currentTime;
      band.play(); band.plan(hurry, state?.rabatz?.[0] > 0 || state?.rabatz?.[1] > 0);
      if (state && who !== null) hum(state.phase === 'play' ? state.charge?.[me] : 0); else endCharge();
      if (Math.abs(t - tick) < 0.1) return; // the slow things
      const dt = Math.min(0.5, t - tick); tick = t; joy *= Math.exp(-dt * 0.55);
      const d = state?.danger, dark = d?.phase === 'warn' ? (d.kind === 'train' ? 1800 : 6000) : 18000;
      if (dark !== filter) { filter = dark; bus.dip.frequency.setTargetAtTime(dark, t, 0.18); }
      const missing = Object.keys(DRUMS).find((n) => !drums[n]); if (missing) buffer(missing); // one by one, so no picture has to wait for all of them
      openCrowd();
      if (bed) {
        const size = SONGS[tune].crowd * (0.16 + 0.62 * joy + (hurry ? 0.1 : 0));
        if (Math.abs(size - loud) > 0.01) { loud = size; bed.g.gain.setTargetAtTime(size, t, 0.25); bed.k.frequency.setTargetAtTime(900 + 3000 * joy, t, 0.25); }
      }
    },
  };
}
