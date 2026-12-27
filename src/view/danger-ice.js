// Patches of ice on the field: a white jagged rim, cracks, and a shine that glides over them.
import * as THREE from 'three';
import { ICE } from '../shared/arenas.js';
import { CLOUDS, puffs, shader } from './effects.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), PAD = 1.14;
export function createIce(root) {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shader(`
    varying vec2 v, w; varying vec2 size; void main() { vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.); size = vec2(length(instanceMatrix[0]), length(instanceMatrix[2])) / ${PAD}; v = position.xz * ${PAD}; w = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }`, `
    uniform sampler2D clouds; uniform float time, grown; varying vec2 v, w; varying vec2 size;
    void main() {
      vec4 n = texture2D(clouds, w * .11), fine = texture2D(clouds, w * .37 + .3); vec3 far = vec3(w - cameraPosition.xz, cameraPosition.y);
      float r = length(v), d = (grown * 1.0 - r + (n.g - .5) * .10) * min(size.x, size.y); // metres to the rim
      if (d < -.3) discard;
      float body = smoothstep(0., .06, d), teeth = smoothstep(.27 + (fine.b - .35) * .45, .15 + (fine.b - .35) * .3, d), dark = smoothstep(-.3, -.04, d) * (1. - body);
      float crack = smoothstep(.45, .95, texture2D(clouds, w * .085 + (n.g - .5) * .03).b), hair = smoothstep(.75, 1., fine.b) * .3;
      vec2 g = w + far.xy * .35; // the shine moves with the camera and slowly by itself
      float band = g.x * .55 + g.y * .75 - time * 1.1, shine = smoothstep(.93, 1., sin(band * .9)) + smoothstep(.96, 1., sin(band * .9 + .75)) * .7;
      float deep = texture2D(clouds, (w + far.xy * .12) * .07).r;
      vec3 c = mix(vec3(.20, .41, .56), vec3(.43, .63, .73), smoothstep(.3, .7, deep));
      c = mix(c, vec3(.05, .22, .42), smoothstep(.45, .95, texture2D(clouds, w * .085 + .012 + (n.g - .5) * .03).b) * .5); // shadow of the crack
      c = mix(c, vec3(1.), clamp(crack * .5 + hair * .35 + shine * (.16 + n.r * .36), 0., 1.)); c = mix(c, vec3(.93, .99, 1.), teeth);
      float a = body * clamp(.74 + teeth + crack * .3 + shine * .3, 0., .96);
      gl_FragColor = vec4(c * a, a + dark * .55 * (1. - a));
    }`, { clouds: CLOUDS(), grown: { value: 1 } }), ICE.length);
  ICE.forEach((q, i) => m.setMatrixAt(i, M.compose(P.set(q.x, 0.008, q.z), Q, S.set(q.rx * PAD, 1, q.rz * PAD)))); m.frustumCulled = false; m.renderOrder = 1; root.add(m);
  // cold air above the rim
  const cold = puffs(root, 24, (i, r) => { const q = ICE[i % ICE.length], a = r() * Math.PI * 2; return { at: [q.x + Math.cos(a) * q.rx * 0.9, 0.15, q.z + Math.sin(a) * q.rz * 0.9], go: [Math.cos(a) * 0.25, 0.22, Math.sin(a) * 0.25], life: 3 + r() * 2, from: 0.9, to: 2.4, color: '#e8f8ff', alpha: 0.2 }; });
  let k = 0;
  return {
    update(dt, d, { calm, clock, low }) {
      k = Math.max(0, Math.min(1, k + (d ? dt / 0.7 : -dt / 0.5))); m.visible = k > 0; cold.mesh.visible = k > 0 && !low; cold.power[0] = k;
      const u = m.material.uniforms; u.grown.value = calm ? k : k * k * (3 - 2 * k) * (1 + Math.sin(k * Math.PI) * 0.08); u.time.value = calm ? 0 : clock; cold.time = calm ? 0 : clock;
    },
  };
}
