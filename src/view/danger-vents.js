// Vents in the floor. Quiet: a dark grate. Warning: a ring closes on the grate, bars glow, steam. Open: a column of fire.
import * as THREE from 'three';
import { VENT, VENTS } from '../shared/arenas.js';
import { CLOUDS, puffs, shader } from './effects.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), N = VENTS.length, WIDE = 3.4, HIGH = 5.2;
export function createVents(root) {
  // per vent: ring (0 = far out, 1 = closed), heat, open, shown
  const state = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage), now = state.array;
  const plate = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); plate.setAttribute('state', state);
  const grates = new THREE.InstancedMesh(plate, shader(`
    attribute vec4 state; varying vec2 v; varying vec4 s; void main() { v = position.xz * ${WIDE.toFixed(1)}; s = state; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`, `
    uniform float time; varying vec2 v; varying vec4 s; const float R = ${VENT.r.toFixed(2)};
    float soft(float d) { return smoothstep(.03, -.03, d); }
    void main() {
      float r = length(v) / max(s.w, .01), turn = atan(v.y, v.x), heat = s.y, warn = step(.001, s.x) * (1. - step(.001, s.z));
      float disc = soft(r - R), rim = soft(abs(r - R + .13) - .13), inner = soft(r - R + .3);
      float bars = max(soft(abs(fract(v.y * 2.6) - .5) / 2.6 - .085), soft(abs(v.x) - .09)), bolt = soft(length(vec2(r - R + .13, (fract(turn * 1.2732) - .5) * 1.25)) - .055);
      vec3 pit = mix(vec3(.02, .015, .02), mix(vec3(.9, .16, .02), vec3(1., .52, .12), heat * heat), clamp(heat * (1.25 - r / R * .45), 0., 1.));
      vec3 iron = mix(vec3(.30, .29, .31) + (v.x + v.y) * .03, vec3(1., .42, .1), heat * .55);
      vec3 c = mix(pit, iron, bars * inner), frame = mix(vec3(.42, .41, .43), vec3(.95, .68, .1), step(.5, fract(turn * 2.5465 + .25))); // yellow and grey teeth
      c = mix(c, frame + heat * .15, rim * (1. - inner)); c = mix(c, vec3(.1), bolt); vec4 o = vec4(c * disc, disc);
      o.rgb *= 1. - (1. - disc) ; o.a = max(o.a, soft(r - R - .1) * .8);
      float at = mix(WIDEST, .12, s.x), ring = soft(abs(r - at) - .1 - .05 * s.x), dash = step(.22, fract(turn * 1.9099)), hold = soft(abs(r - R - .16) - .07);
      float arrow = soft(abs(abs(fract(turn * .95493) - .5) * 6.283 * .16667 * r * 1.4 - (r - at - .28) * .8) - .07) * step(at + .25, r) * step(r, at + .75); // points to the middle
      float mark = warn * max(max(ring * dash, hold), arrow * (1. - s.x * .5)); o = mix(o, vec4(1., mix(.62, .95, s.x), mix(.12, .55, s.x), 1.), mark);
      float glowing = smoothstep(${WIDE.toFixed(1)}, R * .6, r) * (heat * .3 + s.z * .5); o.rgb += vec3(1., .42, .1) * glowing * (1. - disc * .85);
      gl_FragColor = o * smoothstep(0., .3, s.w);
    }`.replaceAll('WIDEST', (WIDE - 0.25).toFixed(2))), N);
  VENTS.forEach((q, i) => grates.setMatrixAt(i, M.compose(P.set(q.x, 0.01, q.z), Q, S.set(WIDE, 1, WIDE)))); grates.frustumCulled = false; grates.renderOrder = 1; root.add(grates);

  const tube = new THREE.CylinderGeometry(1, 1, 1, 18, 6, true).translate(0, 0.5, 0); tube.setAttribute('state', state);
  const fire = new THREE.InstancedMesh(tube, shader(`
    attribute vec4 state; uniform float time; varying vec2 v; varying float o, face; void main() {
      float k = state.z * state.w, h = position.y, w = mix(1.25, .75, h) + .35 * h * h + sin(h * 9. - time * 14. + instanceMatrix[3].x) * .08 * h; v = uv; o = k;
      vec3 p = vec3(position.x * w * ${(VENT.r * 0.82).toFixed(2)}, h * ${HIGH.toFixed(1)} * k, position.z * w * ${(VENT.r * 0.82).toFixed(2)}); vec4 m = viewMatrix * instanceMatrix * vec4(p, 1.); vec3 n = normalize(mat3(viewMatrix) * vec3(position.x, 0., position.z)); face = abs(dot(n, normalize(m.xyz)));
      gl_Position = k > .01 ? projectionMatrix * m : vec4(2., 2., 2., 1.); }`, `
    uniform sampler2D clouds; uniform float time; varying vec2 v; varying float o, face;
    void main() {
      float n = texture2D(clouds, vec2(v.x * 2., v.y * .55 - time * 1.5)).r * .6 + texture2D(clouds, vec2(v.x * 3., v.y * .9 - time * 2.3)).g * .55, a = smoothstep(.25, .75, n + .42 - v.y * .62) * smoothstep(.0, .7, face) * smoothstep(1., .75, v.y);
      vec3 c = mix(vec3(1., .22, .03), vec3(1., .86, .45), smoothstep(.45, .95, n + .35 - v.y * .5) * face); gl_FragColor = vec4(c * a * .62, a * .2) * o;
    }`, { clouds: CLOUDS() }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide }), N);
  VENTS.forEach((q, i) => fire.setMatrixAt(i, M.compose(P.set(q.x, 0, q.z), Q, S.set(1, 1, 1)))); fire.frustumCulled = false; fire.renderOrder = 4; root.add(fire);

  const ring = (i, r, k) => { const q = VENTS[i % N], a = r() * Math.PI * 2, d = Math.sqrt(r()) * VENT.r * k; return [q.x + Math.cos(a) * d, 0.1, q.z + Math.sin(a) * d]; };
  const steam = puffs(root, N * 5, (i, r) => ({ at: ring(i, r, 0.8), go: [0, 2.2, 0], life: 0.9 + r() * 0.5, from: 0.3, to: 1.5, color: '#ffe0c8', alpha: 0.34, group: i % N }), N);
  const blast = puffs(root, N * 12, (i, r) => (i < N * 8 ? { at: ring(i, r, 0.7), go: [(r() - 0.5) * 1.4, 7 + r() * 3, (r() - 0.5) * 1.4], life: 0.5 + r() * 0.3, from: 1.1, to: 2.4, color: r() < 0.4 ? '#ffd27a' : '#ff6a1c', alpha: 0.2, add: 1, group: i % N }
    : { at: ring(i, r, 0.6), go: [(r() - 0.5) * 2, 7.5, (r() - 0.5) * 2], life: 1, from: 1, to: 3.6, color: '#2a1c1a', alpha: 0.5, group: i % N }), N);
  const past = new Float32Array(N); let k = 0, last = null;
  return {
    update(dt, d, { calm, clock }) {
      if (d) last = d; k = Math.max(0, Math.min(1, k + (d ? dt / 0.5 : -dt / 0.5))); const on = k > 0; grates.visible = fire.visible = steam.mesh.visible = blast.mesh.visible = on; if (!on || !last) return;
      for (let i = 0; i < N; i++) {
        const mine = !!d && (d.mask >> i & 1) === 1, warn = mine && d.phase === 'warn', open = mine && d.phase === 'on', j = i * 4, part = warn ? Math.max(0.002, Math.min(1, 1 - d.t / VENT.warn)) : 0;
        now[j] = part; now[j + 1] = open ? 1 : warn ? Math.max(past[i], 0.15 + part * 0.75) : Math.max(0, past[i] - dt * 0.9); past[i] = now[j + 1];
        now[j + 2] = Math.max(0, Math.min(1, now[j + 2] + (open ? dt / 0.09 : -dt / 0.25))); now[j + 3] = k;
        steam.power[i] = warn ? part : 0; blast.power[i] = now[j + 2];
      }
      state.needsUpdate = true; const t = calm ? clock * 0.25 : clock; fire.material.uniforms.time.value = steam.time = blast.time = t;
    },
  };
}
