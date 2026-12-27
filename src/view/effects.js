// Mist, smoke, fire, sparks, rain and signs around the field. The graphics chip moves them alone: one draw call each,
// and per picture only the time changes. Their shaders write screen colours, so fog and light do not touch them.
import * as THREE from 'three';
import { FIELD } from '../shared/constants.js';
import { canvasTexture } from './geo.js';
import { dice } from './tools.js';

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const vec = (hex) => new THREE.Vector3(...rgb(hex));
// colour already times alpha: alpha 0 adds light, alpha 1 covers what is behind
export const LAYER = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export const shader = (vertexShader, fragmentShader, uniforms = {}, more = LAYER) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { time: { value: 0 }, ...uniforms }, ...more });

// Red: soft clouds without a seam. Green: finer clouds. Blue: thin cracks between cells.
let clouds = null;
export function cloudTexture() {
  if (clouds) return clouds;
  const N = 256, r = dice(19), layer = (cells) => { const v = Array.from({ length: cells * cells }, r); return (x, y) => { const a = x / N * cells, b = y / N * cells, i = Math.floor(a), j = Math.floor(b), s = (t) => t * t * (3 - 2 * t), u = s(a - i), w = s(b - j), q = (m, n) => v[(n % cells) * cells + m % cells]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - w) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * w; }; };
  const [a, b, c, d, e] = [4, 8, 16, 32, 64].map(layer), K = 7, dots = Array.from({ length: K * K }, () => [r(), r()]);
  const crack = (x, y) => { // distance to the border between the two nearest points
    const u = x / N * K, v = y / N * K, i = Math.floor(u), j = Math.floor(v); let one = 9, two = 9;
    for (let m = i - 1; m <= i + 1; m++) for (let n = j - 1; n <= j + 1; n++) { const p = dots[((n + K) % K) * K + (m + K) % K], l = Math.hypot(m + p[0] - u, n + p[1] - v); if (l < one) { two = one; one = l; } else if (l < two) two = l; }
    return two - one;
  };
  clouds = canvasTexture(N, N, (g) => {
    const img = g.createImageData(N, N), D = img.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4, w = b(x, y) * 5;
      D[k] = 255 * (a(x, y) * 0.5 + b(x, y) * 0.3 + c(x, y) * 0.2); D[k + 1] = 255 * (c(x, y) * 0.5 + d(x, y) * 0.3 + e(x, y) * 0.2);
      D[k + 2] = 255 * Math.max(0, 1 - crack((x + w) % N, (y + w) % N) * 11); D[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  clouds.encoding = THREE.LinearEncoding; clouds.wrapS = clouds.wrapT = THREE.RepeatWrapping; return clouds;
}
export const CLOUDS = () => ({ value: cloudTexture() });

const instanced = (base, count, attributes) => {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const [n, a] of Object.entries(base.attributes)) g.setAttribute(n, a);
  for (const [n, [size, list]] of Object.entries(attributes)) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(list), size));
  g.instanceCount = count; return g;
};
const put = (root, geometry, material, order = 0) => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = order; root.add(m); return m; };

// Soft clouds that rise and fade. make(i, r) -> { at, go, life, from, to, color, alpha, add, group }
// from, to: size at birth and at the end. add: 1 = light, 0 = smoke. powers: one switch from 0 to 1 per group.
export function puffs(root, n, make, powers = 1) {
  const r = dice(n * 7 + 3), at = [], go = [], form = [], tone = [], mode = [];
  for (let i = 0; i < n; i++) { const q = { go: [0, 1, 0], life: 3, from: 0.5, to: 2, color: '#ffffff', alpha: 0.4, add: 0, group: 0, ...make(i, r) }; at.push(...q.at); go.push(...q.go); form.push(r(), q.life, q.from, q.to); tone.push(...rgb(q.color), q.alpha); mode.push(q.add, q.group); }
  const power = new Array(powers).fill(1);
  const mesh = put(root, instanced(new THREE.PlaneGeometry(1, 1), n, { at: [3, at], go: [3, go], form: [4, form], tone: [4, tone], mode: [2, mode] }), shader(`
    attribute vec3 at, go; attribute vec4 form, tone; attribute vec2 mode; uniform float time, power[${powers}]; varying vec2 v, w; varying vec4 c; varying float add;
    void main() {
      float on = power[int(mode.y + .5)], life = fract(time / form.y + form.x), a = form.x * 40. + life * (form.x - .5) * 3.; vec2 p = position.xy * mix(form.z, form.w, life) * (.35 + .65 * on);
      vec4 m = viewMatrix * modelMatrix * vec4(at + go * life * form.y, 1.); m.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
      gl_Position = on > .01 ? projectionMatrix * m : vec4(2., 2., 2., 1.); v = uv; w = uv * .45 + form.x * 7.; add = mode.x; c = vec4(tone.rgb, tone.a * on * smoothstep(0., .12, life) * (1. - smoothstep(.45, 1., life)));
    }`, `
    uniform sampler2D clouds; varying vec2 v, w; varying vec4 c; varying float add;
    void main() { float d = 1. - length(v - .5) * 2., n = texture2D(clouds, w).r, a = c.a * smoothstep(.0, .55, d - (1. - n) * .45 + .12) * step(0., d); gl_FragColor = vec4(c.rgb * (.75 + n * .5) * a, a * (1. - add)); }`, { clouds: CLOUDS(), power: { value: power } }), 4);
  return { mesh, power, set time(t) { mesh.material.uniforms.time.value = t; } };
}

// Glowing drops that fly in an arc and draw a tail. make(i, r) -> { at, go, life, color }
export function sparks(root, n, make, { fall = 9, tail = 0.07, width = 0.05 } = {}) {
  const r = dice(n * 5 + 1), at = [], go = [], form = [], tone = [];
  for (let i = 0; i < n; i++) { const q = make(i, r); at.push(...q.at); go.push(...q.go); form.push(q.phase ?? r(), q.life); tone.push(...rgb(q.color)); }
  const mesh = put(root, instanced(new THREE.PlaneGeometry(1, 1), n, { at: [3, at], go: [3, go], form: [2, form], tone: [3, tone] }), shader(`
    attribute vec3 at, go, tone; attribute vec2 form; uniform float time, fall, tail, width; varying vec2 v; varying vec3 c;
    vec3 way(float t) { vec3 p = at + go * t; p.y = abs(p.y - .5 * fall * t * t); return p; }
    void main() {
      float t = fract(time / form.y + form.x) * form.y; vec4 a = viewMatrix * modelMatrix * vec4(way(t), 1.), b = viewMatrix * modelMatrix * vec4(way(max(0., t - tail)), 1.);
      vec2 d = a.xy - b.xy; d = length(d) > .001 ? normalize(d) : vec2(0., 1.); vec4 m = mix(b, a, uv.x); m.xy += vec2(-d.y, d.x) * position.y * width * 2. + d * (uv.x - .5) * width;
      gl_Position = projectionMatrix * m; v = uv; c = tone * (1. - t / form.y) * 1.6;
    }`, 'varying vec2 v; varying vec3 c; void main() { float a = smoothstep(0., .8, v.x) * (1. - abs(v.y - .5) * 2.); gl_FragColor = vec4((c + a * a * .5 * c.r) * a, 0.); }', { fall: { value: fall }, tail: { value: tail }, width: { value: width } }), 5);
  return { mesh, set time(t) { mesh.material.uniforms.time.value = t; } };
}

// Weather lives in a box around the point the camera looks at, so few drops are enough.
const FOCUS = `
  vec3 focus() { vec3 d = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); return cameraPosition + d * cameraPosition.y / max(.35, -d.y); }
  vec2 wrap(vec2 p, vec2 size) { vec2 f = focus().xz; return f + mod(p * size - f, size) - size * .5; }`;
const dots = (n, seed) => { const r = dice(seed); return Array.from({ length: n * 3 }, r); };
export function rain(root, n, { color = '#8fa4ea', alpha = 0.34, high = 16, speed = 24, long = 1 } = {}) {
  const mesh = put(root, instanced(new THREE.PlaneGeometry(1, 1), n, { seed: [3, dots(n, 11)] }), shader(`
    attribute vec3 seed; uniform float time, high, speed, stretch; varying float v; ${FOCUS}
    void main() {
      float y = high - mod(time * speed * (.8 + seed.y * .4) + seed.y * 91., high); vec2 p = wrap(seed.xz, vec2(46., 26.)); vec4 a = viewMatrix * vec4(p.x, y, p.y, 1.), b = viewMatrix * vec4(p.x + .06, y + stretch, p.y + .1, 1.);
      vec2 d = normalize(b.xy - a.xy); a = mix(a, b, uv.y); a.xy += vec2(-d.y, d.x) * position.x * .035; gl_Position = projectionMatrix * a; v = uv.y;
    }`, 'uniform vec4 tone; varying float v; void main() { float a = tone.a * (1. - v); gl_FragColor = vec4(tone.rgb * a, a * .3); }', { tone: { value: new THREE.Vector4(...rgb(color), alpha) }, high: { value: high }, speed: { value: speed }, stretch: { value: long } }), 5);
  return { mesh, set time(t) { mesh.material.uniforms.time.value = t; } };
}
// Small rings where a drop hits the floor
export function splashes(root, n, { color = '#a9b9f2', alpha = 0.5, life = 0.45 } = {}) {
  const mesh = put(root, instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), n, { seed: [3, dots(n, 23)] }), shader(`
    attribute vec3 seed; uniform float time, life; varying vec2 v; varying float t; ${FOCUS}
    void main() { float k = time / life + seed.y * 9., turn = floor(k); t = fract(k); vec2 p = wrap(fract(seed.xz + turn * vec2(.379, .617)), vec2(40., 24.)); v = uv - .5; gl_Position = projectionMatrix * viewMatrix * vec4(p.x + position.x * .4, .02, p.y + position.z * .4, 1.); }`,
  'uniform vec4 tone; varying vec2 v; varying float t; void main() { float r = length(v) * 2., a = smoothstep(.16, 0., abs(r - t * .85)) * (1. - t) + smoothstep(.2, 0., r) * step(t, .25); gl_FragColor = vec4(tone.rgb * tone.a * a, 0.); }', { tone: { value: new THREE.Vector4(...rgb(color), alpha) }, life: { value: life } }), 3);
  return { mesh, set time(t) { mesh.material.uniforms.time.value = t; } };
}
// Slow flakes. rise > 0: embers and dust that go up
export function flakes(root, n, { color = '#ffffff', alpha = 0.8, size = 0.09, speed = 0.8, high = 9, add = 0 } = {}) {
  const mesh = put(root, instanced(new THREE.PlaneGeometry(1, 1), n, { seed: [3, dots(n, 37)] }), shader(`
    attribute vec3 seed; uniform float time, high, speed, size; varying vec2 v; varying float o; ${FOCUS}
    void main() {
      float y = mod(seed.y * 97. - time * speed * (.6 + seed.x * .8), high); vec2 p = wrap(seed.xz + vec2(sin(time * .5 + seed.y * 30.), cos(time * .37 + seed.x * 30.)) * .02, vec2(46., 26.)); o = smoothstep(0., .8, y) * smoothstep(high, high - 1.5, y);
      vec4 m = viewMatrix * vec4(p.x, y, p.y, 1.); m.xy += position.xy * size * (.6 + seed.z); gl_Position = projectionMatrix * m; v = uv - .5;
    }`, 'uniform vec4 tone; uniform float add; varying vec2 v; varying float o; void main() { float a = tone.a * o * smoothstep(.5, .1, length(v)); gl_FragColor = vec4(tone.rgb * a, a * (1. - add)); }', { tone: { value: new THREE.Vector4(...rgb(color), alpha) }, high: { value: high }, speed: { value: speed }, size: { value: size }, add: { value: add } }), 5);
  return { mesh, set time(t) { mesh.material.uniforms.time.value = t; } };
}

// A flat cloud around the field. It ends "reach" metres inside the wall, so the middle stays clear.
export function haze(root, { color = '#ffffff', alpha = 0.6, y = 0.35, reach = 1.6, wide = 14, scale = 0.07, speed = 0.025 } = {}) {
  const p = [], a = [], index = [], X = FIELD.x, Z = FIELD.z;
  for (const [out, k] of [[-reach, 0], [0.6, 0.45], [4, 1], [wide, 1]]) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(sx * (X + out), y, sz * (Z + out)); a.push(k); }
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 4; i++) { const q = ring * 4 + i, w = ring * 4 + (i + 1) % 4; index.push(q, w, q + 4, w, w + 4, q + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 1)); g.setIndex(index);
  const mesh = put(root, g, shader('attribute float a; varying float o; varying vec2 v; void main() { o = a; v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `
    uniform sampler2D clouds; uniform vec4 tone; uniform float time, scale, speed; varying float o; varying vec2 v;
    void main() { float n = texture2D(clouds, v * scale + time * speed).r + texture2D(clouds, v.yx * scale * 1.7 - time * speed * 1.3).r - .55, a = tone.a * clamp(o * 1.5 - (1. - n) * .75, 0., 1.); gl_FragColor = vec4(tone.rgb * a, a); }`,
  { clouds: CLOUDS(), tone: { value: new THREE.Vector4(...rgb(color), alpha) }, scale: { value: scale }, speed: { value: speed } }, { ...LAYER, side: THREE.DoubleSide }), 2);
  return { mesh, set time(t) { mesh.material.uniforms.time.value = t; } };
}

// Many signs in one picture and one mesh. list: { draw(g, w, h), at, size, tilt }. They stand behind the goal at +x
// and, turned by 180 degrees, behind the other one: both teams read them upright.
export function signs(root, list, power = 1) {
  const CW = 512, CH = 192, cols = list.length > 3 ? 2 : 1, rows = Math.ceil(list.length / cols), W = CW * cols, H = CH * rows, p = [], uv = [], index = [];
  const map = canvasTexture(W, H, (g) => list.forEach((q, i) => { g.save(); g.translate((i % cols) * CW, Math.floor(i / cols) * CH); g.beginPath(); g.rect(0, 0, CW, CH); g.clip(); q.draw(g, CW, CH); g.restore(); }));
  const v = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  for (const s of [1, -1]) list.forEach(({ at, size, tilt = -0.85 }, i) => {
    const k = p.length / 3, u = (i % cols) / cols, w = 1 - Math.floor(i / cols) / rows; e.set(tilt, -s * Math.PI / 2, 0);
    for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { v.set((x - 0.5) * size[0], (y - 0.5) * size[1], 0).applyEuler(e); p.push(v.x + s * at[0], v.y + at[1], v.z + s * at[2]); uv.push(u + (0.004 + x * 0.992) / cols, w - (0.996 - y * 0.992) / rows); }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, fog: false })); m.material.color.setScalar(power); root.add(m); return m;
}
// Paint for signs(): a tube sign on dark metal
export const neonSign = (text, small, color, back = '#07060f') => (g, w, h) => {
  g.fillStyle = back; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.04)'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 3);
  g.strokeStyle = color; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 22; g.font = '900 88px "Arial Black",Impact,sans-serif'; g.fillText(text, w / 2, small ? 80 : 100, w - 60); g.shadowBlur = 0;
  if (small) { g.font = '700 32px "Courier New",monospace'; g.fillText(small, w / 2, 146, w - 60); }
};
// Builds something once behind the goal at +x and shows it behind both, turned by 180 degrees.
export function behindBoth(root, geometry, material) { return [0, Math.PI].map((turn) => { const m = new THREE.Mesh(geometry, material); m.rotation.y = turn; root.add(m); return m; }); }
