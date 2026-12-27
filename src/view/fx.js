// Everything that flashes, glows, sprays and stains, with four draw calls:
//   sprites  flat shapes of light, shadow and marks. They are put down again in every frame, so nobody has to take them away
//   bits     sparks, dust, blood and confetti
//   scrap    pieces of armour that bounce over the floor
//   stains   blood that stays for a while
import * as THREE from 'three';
import { FIELD } from '../shared/constants.js';
import { Builder, clamp, linear } from './geo.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler(), D = new THREE.Vector3(), C = new THREE.Color();
const SPRITES = 260, BITS = 460, SCRAP = 40, STAINS = 46, WAVES = 36, BOLTS = 24;
export const R = (v) => (Math.random() - 0.5) * 2 * v;

// Kinds of a sprite. "value" means something else for each of them.
export const DISC = 0, RING = 1, BEAM = 2, STREAK = 3, SHADE = 4, BAR = 5, DIAMOND = 6, ARROW = 7, ARC = 8, DASH = 9, BOLT = 10;
const FLAT = 0, FACE = 1, LINE = 2, TOP = 3; // on the floor, towards the camera, along a line, towards the camera and never hidden

// The colours are screen colours, so they need no conversion. Light adds to the picture (alpha 0), shadow and marks cover it.
const VERT = `attribute vec4 a, b, c, d; varying vec2 v; varying vec4 col; varying vec4 k;
void main() {
  vec2 q = position.xy, s = q * b.xy; float co = cos(b.z), si = sin(b.z); vec2 r = vec2(co * s.x - si * s.y, si * s.x + co * s.y);
  v = q; col = c; k = vec4(a.w, b.w, b.xy); vec4 o = viewMatrix * vec4(a.xyz, 1.);
  if (d.w < .5) o = viewMatrix * vec4(a.x + r.x, a.y, a.z + r.y, 1.);
  else if (d.w < 1.5 || d.w > 2.5) o.xy += r;
  else { vec4 e = viewMatrix * vec4(a.xyz + d.xyz, 1.); vec2 t = normalize(e.xy - o.xy + 1e-5); o = mix(o, e, q.y * .5 + .5); o.xy += vec2(-t.y, t.x) * s.x; }
  gl_Position = projectionMatrix * o; if (d.w > 2.5) gl_Position.z = -gl_Position.w * .98;
}`;
const FRAG = `varying vec2 v; varying vec4 col; varying vec4 k;
void main() {
  float r = length(v), e = 0., solid = 0., t = v.y * .5 + .5; vec3 c = col.rgb;
  if (k.x < .5) { e = max(0., 1. - r); e *= e; }
  else if (k.x < 1.5) e = smoothstep(1. - k.y, 1. - k.y * .15, r) * smoothstep(1., .97, r);
  else if (k.x < 2.5) { e = 1. - abs(v.x); e = e * e * pow(1. - t, 1.4); }
  else if (k.x < 3.5) e = (1. - v.x * v.x) * t * t;
  else if (k.x < 4.5) { e = max(0., 1. - r * r); solid = 1.; c = vec3(0.); }
  else if (k.x < 5.5) { vec2 rim = (1. - abs(v)) * k.zw; float in1 = step(.045, min(rim.x, rim.y)); c = mix(vec3(.02, .02, .05), c, in1 * step(v.x * .5 + .5, k.y)); e = mix(.75, 1., in1); solid = 1.; }
  else if (k.x < 6.5) { float m = abs(v.x) + abs(v.y); e = step(.62, m) * step(m, .8) + step(.87, m) * step(m, 1.); if (m > .85) c = vec3(1.); solid = 1.; }
  else if (k.x < 7.5) { e = step(abs(v.x), t); if (abs(v.x) > t - .22 || v.y > .72) c *= .25; solid = 1.; }
  else if (k.x < 8.5) { e = smoothstep(.76, .8, r) * smoothstep(1., .96, r) * step(atan(v.x, -v.y) / 6.2832 + .5, k.y); solid = .6; }
  else if (k.x < 9.5) e = smoothstep(.8, .84, r) * smoothstep(1., .96, r) * step(.42, fract(atan(v.x, v.y) * .95493 + k.y));
  else { e = 1. - abs(v.x); e = e * e * 1.4; }
  e *= col.a; if (e < .003) discard; gl_FragColor = vec4(c * e, e * solid);
}`;

const known = new Map();
function rgb(hex) { let c = known.get(hex); if (!c) { c = new THREE.Color(hex); known.set(hex, c); } return c; }

export function createFx(scene, calm) {
  // ---- sprites ----
  const data = ['a', 'b', 'c', 'd'].map(() => new Float32Array(SPRITES * 4)), [A, B, K, V] = data;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const lists = ['a', 'b', 'c', 'd'].map((n, i) => { const q = new THREE.InstancedBufferAttribute(data[i], 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q); return q; });
  const sprites = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  sprites.frustumCulled = false; sprites.renderOrder = 6; scene.add(sprites);
  let n = 0;
  function put(kind, how, x, y, z, w, h, color, alpha, value, angle, dx, dy, dz) {
    if (n >= SPRITES || !(alpha > 0.004)) return;
    const i = n++ * 4, c = rgb(color);
    A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = kind; B[i] = w; B[i + 1] = h; B[i + 2] = angle; B[i + 3] = value;
    K[i] = c.r; K[i + 1] = c.g; K[i + 2] = c.b; K[i + 3] = alpha; V[i] = dx; V[i + 1] = dy; V[i + 2] = dz; V[i + 3] = how;
  }

  // ---- shapes that live for a moment ----
  const waves = Array.from({ length: WAVES }, () => ({ t: 1, life: 0 })), bolts = Array.from({ length: BOLTS }, () => ({ t: 1, life: 0 }));
  let nextWave = 0, nextBolt = 0, clock = 0;

  // ---- bits ----
  const bits = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial(), BITS), pool = Array.from({ length: BITS }, () => ({ life: 0, r: 1, g: 1, b: 1 }));
  bits.setColorAt(0, C.set('#fff')); bits.frustumCulled = false; bits.count = 0; scene.add(bits);
  let cursor = 0;

  // ---- scrap ----
  const shard = new Builder(); shard.box(0.34, 0.06, 0.26, { color: '#ffffff' }); shard.box(0.2, 0.06, 0.26, { color: '#c8c8d4', at: [0.23, -0.05, 0], rot: [0, 0, -0.7] }); shard.box(0.12, 0.05, 0.12, { color: '#3a3f50', at: [-0.05, -0.05, 0] });
  const scrap = new THREE.InstancedMesh(shard.build(), new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: 0x8890a8 }), SCRAP), parts = Array.from({ length: SCRAP }, () => ({ life: 0, color: new THREE.Color() }));
  scrap.setColorAt(0, C.set('#fff')); scrap.frustumCulled = false; scrap.count = 0; scene.add(scrap);
  let nextPart = 0;

  // ---- stains ----
  const stains = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 11).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: linear('#6e0610'), shininess: 120, specular: 0x885566, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), STAINS), pools = Array.from({ length: STAINS }, () => ({ size: 0, t: 0, x: 0, z: 0, a: 0 }));
  stains.frustumCulled = false; stains.receiveShadow = true; scene.add(stains);
  let nextStain = 0;

  const fx = {
    low: false, count: 0,
    // Sprites for this frame only.
    flat(kind, x, z, w, color, alpha = 1, value = 0, angle = 0, h = w, y = 0.04) { put(kind, FLAT, x, y, z, w, h, color, alpha, value, angle, 0, 0, 0); },
    face(kind, x, y, z, w, color, alpha = 1, value = 0, h = w, top = false, angle = 0) { put(kind, top ? TOP : FACE, x, y, z, w, h, color, alpha, value, angle, 0, 0, 0); },
    line(kind, x, y, z, dx, dy, dz, width, color, alpha = 1, value = 0) { put(kind, LINE, x, y, z, width, 1, color, alpha, value, 0, dx, dy, dz); },

    // A ring on the floor that grows from one size to the other. y: null = on the floor, else it stands towards the camera
    wave(x, z, to, life, color, { from = 0.2, alpha = 1, value = 0.35, wait = 0, kind = RING, y = null } = {}) { Object.assign(waves[nextWave++ % WAVES], { x, z, to, life, color, from, alpha, value, kind, y, t: -wait }); },
    // A bolt of electricity between two points.
    bolt(x, y, z, x2, y2, z2, color, life = 0.3) { Object.assign(bolts[nextBolt++ % BOLTS], { x, y, z, x2, y2, z2, color, life, t: 0 }); },
    spark(x, y, z, vx, vy, vz, size, life, color, fall = 9) {
      const q = pool[cursor++ % BITS], c = linear(color); q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.size = size; q.life = q.full = life; q.fall = fall; q.spin = Math.random() * 6; q.r = c.r; q.g = c.g; q.b = c.b;
    },
    burst(count, x, y, z, speed, colors, size = 0.13, life = 0.7) {
      if (calm) count = Math.min(4, count >> 2); else if (fx.low) count >>= 1;
      for (let i = 0; i < count; i++) fx.spark(x, y, z, R(speed), Math.random() * speed, R(speed), size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6), colors[i % colors.length]);
    },
    plates(count, x, z, vx, vz, color, speed = 5) {
      if (calm) return;
      for (let i = 0; i < count; i++) { const q = parts[nextPart++ % SCRAP]; q.color.copy(linear(i % 3 ? color : '#8a93aa')); Object.assign(q, { x: x + R(0.3), y: 0.6 + Math.random(), z: z + R(0.3), vx: R(speed) + vx * 0.5, vy: 3 + Math.random() * speed, vz: R(speed) + vz * 0.5, ax: R(9), ay: R(9), rx: R(3), ry: R(3), size: 0.7 + Math.random() * 0.8, life: 3 + Math.random() * 1.5 }); }
    },
    stain(x, z, size) { if (Math.abs(x) < FIELD.x - 0.3 && Math.abs(z) < FIELD.z - 0.3) pools[nextStain++ % STAINS] = { x, z, size, t: 0, a: Math.random() * 3 }; },

    begin() { n = 0; },
    end(dt) {
      clock += dt;
      for (const q of waves) {
        if (q.t >= q.life) continue;
        q.t += dt; if (q.t < 0 || q.t >= q.life) continue;
        const u = q.t / q.life, size = calm ? q.to : q.from + (q.to - q.from) * (1 - (1 - u) ** 3), a = q.alpha * (1 - u) * (calm ? 0.6 : 1);
        if (q.y === null) fx.flat(q.kind, q.x, q.z, size, q.color, a, q.value); else fx.face(q.kind, q.x, q.y, q.z, size, q.color, a, q.value);
      }
      for (const [i, q] of bolts.entries()) {
        if (q.t >= q.life) continue;
        q.t += dt; const a = clamp(1 - q.t / q.life, 0, 1), beat = calm ? 0 : Math.floor(clock * 22); let ox = q.x, oy = q.y, oz = q.z;
        for (let s = 1; s <= 5; s++) { const u = s / 5, j = s < 5 ? 0.35 : 0, f = (m) => Math.sin(beat * 12.9 + i * 7.1 + s * m) * j, X = q.x + (q.x2 - q.x) * u + f(3.7), Y = q.y + (q.y2 - q.y) * u + f(5.3), Z = q.z + (q.z2 - q.z) * u + f(9.1); fx.line(BOLT, ox, oy, oz, X - ox, Y - oy, Z - oz, 0.1, q.color, a); ox = X; oy = Y; oz = Z; }
      }
      for (const q of lists) { q.updateRange.count = n * 4; q.needsUpdate = n > 0; }
      g.instanceCount = n; sprites.visible = n > 0; fx.count = n;

      let live = 0;
      for (const q of pool) {
        if (q.life <= 0) continue;
        q.life -= dt; if (q.life <= 0) continue;
        q.vy -= q.fall * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.05) { q.y = 0.05; q.vy = 0; q.vx *= 0.8; q.vz *= 0.8; }
        const k = q.size * Math.min(1, q.life / q.full * 2), v = Math.hypot(q.vx, q.vy, q.vz);
        if (v > 3) M.compose(P.set(q.x, q.y, q.z), Q.setFromUnitVectors(UP, D.set(q.vx / v, q.vy / v, q.vz / v)), S.set(k * 0.55, k * (1 + v * 0.13), k * 0.55)); // fast ones are long
        else M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.spin + clock * 5, q.spin, clock * 4)), S.set(k, k * 1.4, k * 0.5));
        M.toArray(bits.instanceMatrix.array, live * 16); const o = live++ * 3, col = bits.instanceColor.array; col[o] = q.r; col[o + 1] = q.g; col[o + 2] = q.b;
      }
      bits.count = live; bits.visible = live > 0; bits.instanceMatrix.needsUpdate = bits.instanceColor.needsUpdate = live > 0;

      live = 0;
      for (const q of parts) {
        if (q.life <= 0) continue;
        q.life -= dt; q.vy -= 16 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rx += q.ax * dt; q.ry += q.ay * dt;
        if (q.y < 0.07) { q.y = 0.07; if (q.vy < -2) { q.vy *= -0.42; q.ax *= 0.6; } else { q.vy = 0; q.ax = q.ay = 0; q.rx *= 1 - Math.min(1, dt * 10); } q.vx *= 0.66; q.vz *= 0.66; }
        if (Math.abs(q.z) > FIELD.z - 0.2) { q.z = Math.sign(q.z) * (FIELD.z - 0.2); q.vz *= -0.5; }
        const k = q.size * clamp(q.life * 2, 0, 1); scrap.setMatrixAt(live, M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.rx, q.ry, 0)), S.set(k, k, k))); scrap.setColorAt(live++, q.color);
      }
      scrap.count = live; scrap.visible = live > 0; scrap.instanceMatrix.needsUpdate = scrap.instanceColor.needsUpdate = live > 0;

      live = 0;
      for (const [i, q] of pools.entries()) { if (!q.size) continue; q.t += dt; const k = q.size * Math.min(1, 0.3 + q.t * 2.5) * clamp((30 - q.t) / 8, 0, 1); if (k <= 0) { q.size = 0; continue; } stains.setMatrixAt(live++, M.compose(P.set(q.x, 0.012 + i * 0.0002, q.z), Q.setFromAxisAngle(UP, q.a), S.set(k, 1, k * 0.72))); }
      stains.count = live; stains.visible = live > 0; stains.instanceMatrix.needsUpdate = live > 0;
    },
    clear() { for (const q of pools) q.size = 0; for (const q of [...pool, ...parts]) q.life = 0; for (const q of [...waves, ...bolts]) q.life = 0; },
    // The studio of the gear screen is another scene. Blood and scrap stay in the arena.
    move(to) { to.add(sprites, bits); },
  };
  return fx;
}
