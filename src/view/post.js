// Draws the scene into a picture first, then adds glow, fine tube lines, a slight colour shift at the rim and a dark edge.
import * as THREE from 'three';

const VERT = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export function createPost(renderer) {
  const able = renderer.capabilities.isWebGL2, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene(); quad.frustumCulled = false; scene.add(quad);
  const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  // the scene is stored as sRGB: 8 bits are enough then
  const bright = mat('varying vec2 v; uniform sampler2D t; void main() { vec3 c = texture2D(t, v).rgb; float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.62, .95, m), 1.); }', { t: { value: null } });
  const blur = mat('varying vec2 v; uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, v).rgb * .227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * .316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
  const last = mat(`varying vec2 v; uniform sampler2D t, g1, g2; uniform float h, hurt, shine;
    void main() {
      vec2 q = v - .5; float r = dot(q, q); vec2 s = q * r * (.012 + hurt * .05);
      vec3 c = vec3(texture2D(t, v + s).r, texture2D(t, v).g, texture2D(t, v - s).b);
      c += (texture2D(g1, v).rgb * .55 + texture2D(g2, v).rgb * .75) * shine;
      c *= .95 + .05 * sin(v.y * h * 1.5708); c *= 1. - r * .75;
      gl_FragColor = vec4(c, 1.);
    }`, { t: { value: null }, g1: { value: null }, g2: { value: null }, h: { value: 400 }, hurt: { value: 0 }, shine: { value: 1 } });
  let full = null, half = [], small = [];
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  function smear(from, [a, b], first) {
    if (first) { bright.uniforms.t.value = from; pass(bright, a); } else { blur.uniforms.t.value = from; blur.uniforms.d.value.set(0, 0); pass(blur, a); }
    for (let i = 0; i < 2; i++) { blur.uniforms.t.value = a.texture; blur.uniforms.d.value.set(1 / a.width, 0); pass(blur, b); blur.uniforms.t.value = b.texture; blur.uniforms.d.value.set(0, 1 / a.height); pass(blur, a); }
  }
  function free() { for (const t of [full, ...half, ...small]) t?.dispose(); full = null; half = []; small = []; }
  return {
    able, free,
    resize(w, h) {
      free(); if (!able) return;
      full = new THREE.WebGLMultisampleRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat }); full.samples = 4; full.texture.encoding = THREE.sRGBEncoding;
      const s = (k) => [0, 1].map(() => target(Math.max(8, Math.round(w / k)), Math.max(8, Math.round(h / k)))); half = s(4); small = s(12); last.uniforms.h.value = h / Math.max(1, renderer.getPixelRatio());
    },
    // Only the scene, and nobody sees it: for warm() in index.js
    first(world, eye) { renderer.setRenderTarget(full); renderer.render(world, eye); renderer.setRenderTarget(null); },
    render(world, eye, hurt, shine = 1) { // shine: how strong the glow is
      renderer.setRenderTarget(full); renderer.render(world, eye);
      const old = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      // the pictures already hold screen colours, so these passes must not convert again
      const enc = renderer.outputEncoding; renderer.outputEncoding = THREE.LinearEncoding; full.texture.encoding = THREE.LinearEncoding;
      smear(full.texture, half, true); smear(half[0].texture, small, false);
      Object.assign(last.uniforms.t, { value: full.texture }); last.uniforms.g1.value = half[0].texture; last.uniforms.g2.value = small[0].texture; last.uniforms.hurt.value = hurt; last.uniforms.shine.value = shine; pass(last, null);
      renderer.outputEncoding = enc; full.texture.encoding = THREE.sRGBEncoding; renderer.shadowMap.autoUpdate = old;
    },
  };
}
