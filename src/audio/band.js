// Plays the songs: plans the notes a little ahead on the clock of the sound card. Nothing runs while the music is off.
import { SONGS, readStep } from './songs.js';

const AHEAD = 0.2;   // seconds. Longer than any normal gap between two pictures
const HURRY = 1.16;  // how much faster the end of a match is
const curve = (drive) => { const c = new Float32Array(513); for (let i = 0; i < 513; i++) c[i] = Math.tanh(drive * (i / 256 - 1)) / Math.tanh(drive); return c; };

// out: where the music goes. send: the echo of the room. buffer(name): a drum
export function createBand(ctx, { out, send, buffer }) {
  let song = null, desk = null, beat = 0, next = 0, fast = false, playing = false;

  // Every song has its own small desk of channels, so an old song can fade out below a new one.
  function buildDesk() {
    const bus = ctx.createGain(), echo = ctx.createDelay(1), back = ctx.createGain(), dull = ctx.createBiquadFilter();
    bus.gain.value = song.level; bus.connect(out);
    echo.delayTime.value = song.step * 3; back.gain.value = 0.38; dull.type = 'lowpass'; dull.frequency.value = 2600;
    echo.connect(dull); dull.connect(back); back.connect(echo); dull.connect(bus);
    const links = [bus, echo, back, dull], parts = {};
    const channel = (o) => {
      const input = ctx.createGain(); let end = input; links.push(input);
      const chain = (node) => { end.connect(node); end = node; links.push(node); };
      if (o.drive) { const bend = ctx.createWaveShaper(); bend.curve = curve(o.drive); chain(bend); }
      if (o.cut && !o.sweep) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut; f.Q.value = 0.8; chain(f); }
      const level = ctx.createGain(); level.gain.value = o.v; chain(level);
      if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; chain(p); }
      end.connect(bus);
      for (const [amount, target] of [[o.echo, echo], [o.room, send]]) if (amount) { const g = ctx.createGain(); g.gain.value = amount * (target === send ? song.level : 1); end.connect(g); g.connect(target); links.push(g); }
      return input;
    };
    for (const [name, o] of Object.entries(song.voices)) parts[name] = channel(o);
    parts.drum = channel({ v: 1, room: 0.12 });
    for (const name of Object.keys(song.mix)) buffer(name); // made now, not in the middle of a match
    desk = { bus, echo, parts, links };
  }
  function dropDesk() {
    if (!desk) return;
    const old = desk; desk = null;
    old.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    const end = ctx.createBufferSource(); // a silent sound is the timer that takes the old desk apart
    end.buffer = buffer('hat'); end.loop = true; end.onended = () => { for (const n of old.links) n.disconnect(); };
    const mute = ctx.createGain(); mute.gain.value = 0; end.connect(mute); mute.connect(old.bus); old.links.push(mute);
    end.start(); end.stop(ctx.currentTime + 0.4);
  }

  function tone(part, half, steps, at, step) {
    const o = song.voices[part]; if (!o) return;
    const f = song.key * 2 ** ((o.oct || 0) + half / 12), d = Math.min(steps, o.len || 16) * step * 0.95, a = Math.min(o.a || 0.005, d / 2), g = ctx.createGain();
    let into = g, sweep = null;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + a); g.gain.exponentialRampToValueAtTime(o.end, at + d); g.gain.linearRampToValueAtTime(0, at + d + 0.04);
    if (o.sweep) {
      sweep = ctx.createBiquadFilter(); sweep.type = 'lowpass'; sweep.Q.value = 2; sweep.connect(g); into = sweep;
      sweep.frequency.setValueAtTime(o.cut * o.sweep, at); sweep.frequency.exponentialRampToValueAtTime(o.cut * 0.6, at + d);
    }
    g.connect(desk.parts[part]);
    let last = null;
    for (const [type, ratio, detune, v] of o.osc) {
      const s = ctx.createOscillator(); s.type = type; s.frequency.value = f * ratio; s.detune.value = detune;
      if (v === 1) s.connect(into); else { const l = ctx.createGain(); l.gain.value = v; s.connect(l); l.connect(into); }
      s.start(at); s.stop(at + d + 0.05); last = s;
    }
    last.onended = () => g.disconnect();
  }
  function hit(name, v, at) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buffer(name); g.gain.value = v * song.mix[name];
    if (name === 'hat' || name === 'rail' || name === 'tom') s.playbackRate.value = [1, 1.12, 0.94, 1.05][beat % 4]; // four times the same sounds like a machine
    s.connect(g); g.connect(desk.parts.drum); s.onended = () => g.disconnect(); s.start(at);
  }

  return {
    get song() { return song; },
    get beat() { return beat; },
    set(id) { const s = SONGS[id]; if (s === song) return; dropDesk(); song = s; beat = 0; next = 0; },
    play() { if (!playing) { playing = true; next = 0; beat -= beat % 16; } }, // goes on with the start of the bar
    stop() { playing = false; },
    plan(hurry, rage) {
      if (!song || !playing) return;
      if (!desk) buildDesk();
      const t = ctx.currentTime, step = song.step / (hurry ? HURRY : 1);
      if (hurry !== fast) { fast = hurry; desk.echo.delayTime.setTargetAtTime(step * 3, t, 0.1); }
      if (next < t - 1) next = t + 0.05;
      while (next < t) { next += step; beat++; } // after a short stop of the picture the beat stays in time
      while (next < t + AHEAD) {
        readStep(song, beat, rage, (part, what, more) => { if (part === 'drum') hit(what, more, next); else tone(part, what, more, next, step); });
        next += step; beat++;
      }
    },
  };
}
