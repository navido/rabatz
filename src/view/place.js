// The place of a match: electric walls, moving goals, coils and crowd are the same everywhere, only their colours change. The shapes are in field.js.
// What stands around them comes from arenas/*.js, the dangers on the field from danger-*.js. dispose() frees everything.
import * as THREE from 'three';
import { FIELD } from '../shared/constants.js';
import { Builder, glowing, linear } from './geo.js';
import { NET, coil, coilPlaces, fixtures, floorPictures, nets, seats } from './field.js';
import { LOOKS } from './arenas/index.js';
import { dice, free } from './tools.js';
import { createDangers } from './dangers.js';
import { shader } from './effects.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), TINT = new THREE.Color();


// The shining parts of both goals in one mesh. A goal pushes its net out where the ball went in, then it swings back.
function goalLights(teams) {
  const b = new Builder(), hits = [new THREE.Vector4(), new THREE.Vector4()], d = NET;
  nets(b, teams);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  material.onBeforeCompile = (q) => {
    q.uniforms.hits = { value: hits };
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 hits[2];') // z, y, push, light
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 hit = position.x < 0. ? hits[0] : hits[1]; float deep = smoothstep(${(FIELD.x + 0.1).toFixed(2)}, ${(FIELD.x + d).toFixed(2)}, abs(position.x)), far = length(position.zy - hit.xy);
        transformed.x += sign(position.x) * deep * hit.z * exp(-far * far * .55) * 1.5; vColor *= 1. + hit.w * (.6 + 2.4 * exp(-far * far * .5));`);
  };
  return { mesh: new THREE.Mesh(b.build(), material), hits };
}

// The current in the walls: threads of light that wander, and flare up when somebody touches the wall. list: [x, z, width, turn, y, height]
function current(list, color, idle) {
  const g = new THREE.PlaneGeometry(1, 1), n = list.length, flare = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('flare', flare); // how bright now, and how bright without a touch
  const material = shader(`attribute vec2 flare; varying vec2 v, f; varying float at; void main() { v = uv; f = flare; vec4 p = instanceMatrix * vec4(position, 1.); at = p.x + p.z * 1.7; gl_Position = projectionMatrix * modelViewMatrix * p; }`, `
    uniform vec3 tone; uniform float time; varying vec2 v, f; varying float at;
    float wave(float x, float t) { return sin(x * 2.3 + t * 3.1) * .5 + sin(x * 5.9 - t * 4.7) * .3 + sin(x * 13.7 + t * 9.) * .2; }
    void main() {
      float edge = smoothstep(0., .05, v.x) * smoothstep(1., .95, v.x), a = abs(v.y - .5 - wave(at, time) * .3), b = abs(v.y - .5 - wave(at * 1.7 + 9., -time * .8) * .36);
      float line = .035 / (a + .03) + .022 / (b + .03) * (.5 + f.x), rim = smoothstep(.12, 0., v.y) + smoothstep(.9, 1., v.y);
      float o = (.13 + line * .3 + rim * .25) * f.y + f.x * (.4 + line * .9 + rim * .5); o *= mix(edge, smoothstep(.5, .1, length(v - .5)), step(f.y, .001));
      gl_FragColor = vec4(mix(tone, vec3(1.), clamp(f.x * line * .5, 0., .85)) * o, 0.);
    }`, { tone: { value: color } }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(g, material, n); mesh.frustumCulled = false; mesh.renderOrder = 6;
  list.forEach(([x, z, w, turn, y, h], i) => { mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, turn), S.set(w, h, 1))); flare.setXY(i, 0, i < idle ? 1 : 0); });
  return { mesh, flare };
}

export function createPlace(scene, teams, arena) {
  const { theme: T, build } = LOOKS[arena.id], COILS = arena.coils, root = new THREE.Group(); scene.add(root);
  const VIOLET = T.wall;
  const solid = () => glowing(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x333344 }));
  const { base, lines } = floorPictures(teams, T);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FIELD.x * 2, FIELD.z * 2), new THREE.MeshPhongMaterial({ map: base, emissiveMap: lines, emissive: '#ffffff', shininess: 70, specular: T.gloss ?? 0x33334c }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);

  const b = new Builder();
  fixtures(b, T);
  const still = new THREE.Mesh(b.build(), solid()); still.receiveShadow = true; root.add(still);
  const goals = goalLights(teams); root.add(goals.mesh); const push = [9, 9]; // seconds since the last goal

  const panes = [];
  for (const s of [-1, 1]) { for (let i = 0; i < FIELD.x * 2 / 3; i++) panes.push([-FIELD.x + 1.5 + i * 3, s * (FIELD.z + 0.2), 2.9, 0, 0.7, 0.85]); for (const z of [-14.2, -10.9, -7.7, -4.5, 4.5, 7.7, 10.9, 14.2]) panes.push([s * (FIELD.x + 0.2), z, 3.2, Math.PI / 2, 0.7, 0.85]); }
  const walls = panes.length, coilAt = coilPlaces(COILS);
  for (const [x, , z] of coilAt) panes.push([x, z, 5, Math.PI / 2, 2.6, 4.6]); // the lightning around a coil, only after a hit
  const { mesh: power, flare } = current(panes, new THREE.Vector3(...new THREE.Color(VIOLET).toArray()), walls), hot = flare.array; root.add(power);

  const q = new Builder();
  coil(q, T);
  const coils = new THREE.InstancedMesh(q.build(), solid(), COILS.length), coilHit = COILS.map(() => 0); coils.frustumCulled = false; root.add(coils);
  const setCoil = (i, c) => { coils.setMatrixAt(i, M.compose(P.fromArray(coilAt[i]), Q.identity(), S.set(1 + c * 0.12, 1 + Math.sin(c * 20) * c * 0.08, 1 + c * 0.12))); coils.setColorAt(i, TINT.setScalar(1 + c * 0.5)); };
  COILS.forEach((_, i) => setCoil(i, 0));

  // the crowd: hoods and glowing visors
  const bodies = new Builder(), eyes = new Builder(); bodies.add(new THREE.CylinderGeometry(0.2, 0.36, 0.85, 7), { color: '#262b45', at: [0, 0.42, 0] }); bodies.ball(0.21, { color: '#343a5c', at: [0, 1.0, 0], scale: [1, 1.1, 1] }, 8, 6);
  bodies.box(0.62, 0.2, 0.3, { color: '#2e3454', at: [0, 0.74, 0] }); for (const e of [-1, 1]) bodies.box(0.11, 0.62, 0.11, { color: '#3d446b', at: [e * 0.3, 1.12, 0.05], rot: [0, 0, -e * 0.25] }); // the arms are below the shoulders until they cheer
  eyes.box(0.32, 0.08, 0.1, { color: '#ffffff', at: [0, 1.03, 0.17] }); eyes.box(0.07, 0.2, 0.28, { color: '#ffffff', at: [0, 1.27, -0.02] });
  const r = dice(31), spots = seats(r);
  // they jump in the graphics chip, so the matrices stay as they are
  const beat = { time: { value: 0 }, joy: { value: 0 }, still: { value: 0 } }, jump = (material) => {
    material.onBeforeCompile = (k) => {
      Object.assign(k.uniforms, beat);
      k.vertexShader = k.vertexShader.replace('#include <common>', '#include <common>\nuniform float time, joy, still;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float who = fract(instanceMatrix[3].x * 7.31 + instanceMatrix[3].z * 3.17), up = abs(sin(time * (2.4 + who * 1.5) + who * 40.)) * (1. - still);
          transformed.y += up * (.05 + joy * .5); if (abs(position.x) > .2 && position.y > .82 && position.y < 1.6) transformed.y -= (1. - clamp(joy * 1.6 + up * .25 - who * .5, 0., 1.)) * .55;`);
    }; return material;
  };
  const crowd = new THREE.InstancedMesh(bodies.build(), jump(new THREE.MeshLambertMaterial({ vertexColors: true })), spots.length), visors = new THREE.InstancedMesh(eyes.build(), jump(new THREE.MeshBasicMaterial()), spots.length);
  const tints = [teams[0].color, teams[1].color, ...T.visors].map(linear); spots.forEach((_, i) => { visors.setColorAt(i, tints[Math.floor(r() * 5)]); crowd.setColorAt(i, TINT.setScalar(0.75 + r() * 0.7)); }); crowd.frustumCulled = visors.frustumCulled = false; root.add(crowd, visors);

  const around = build({ root, teams, arena, theme: T, solid, r, spots }), dangers = createDangers(root, { arena, teams, theme: T, solid });
  // an arena can move people or take them away: build() may change "spots", but not add any
  crowd.count = visors.count = Math.min(crowd.count, spots.length); for (let i = 0; i < crowd.count; i++) { const [x, y, z, turn] = spots[i]; M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, turn), S.set(1, 1, 1)); crowd.setMatrixAt(i, M); visors.setMatrixAt(i, M); }

  let clock = 0, joy = 0, ballZ = 0, ballY = 1;
  return {
    hit(x, z) { for (let i = 0; i < walls; i++) if (Math.hypot(panes[i][0] - x, panes[i][1] - z) < 2.1) hot[i * 2] = 1; },
    coil(i) { if (COILS[i]) { coilHit[i] = 1; hot[(walls + i) * 2] = 1; this.hit(COILS[i].x, COILS[i].z); } },
    cheer(v) { joy = Math.max(joy, v); },
    event(e) {
      if (e.type === 'goal') { const i = e.team === 0 ? 1 : 0; push[i] = 0; goals.hits[i].set(Math.max(-2, Math.min(2, ballZ)), Math.max(0.5, Math.min(1.9, ballY)), 0, 0); }
      around?.event?.(e); dangers.event(e);
    },
    // o: { calm, low, state }
    update(dt, o) {
      const { calm } = o;
      clock += dt; joy = Math.max(0, joy - dt * 0.4);
      beat.time.value = clock; beat.joy.value = joy; beat.still.value = calm ? 1 : 0; power.material.uniforms.time.value = calm ? 0 : clock;
      for (let i = 0; i < panes.length; i++) hot[i * 2] = Math.max(0, hot[i * 2] - dt * 2.4); flare.needsUpdate = true;
      coilHit.forEach((c, i) => { if (c > 0) { setCoil(i, coilHit[i] = Math.max(0, c - dt * 1.8)); coils.instanceMatrix.needsUpdate = coils.instanceColor.needsUpdate = true; } });
      const b = o.state?.ball; if (b && Number.isFinite(b.z) && Number.isFinite(b.y)) { ballZ = b.z; ballY = b.y; }
      for (const i of [0, 1]) if (push[i] < 3) { const t = push[i] += dt; goals.hits[i].z = Math.exp(-t * 2.6) * (calm ? Math.min(1, t * 14) : Math.sin(Math.min(1.571, t * 22)) * Math.cos(Math.max(0, t - 0.07) * 9)); goals.hits[i].w = Math.exp(-t * 1.6) * Math.min(1, t * 12); }
      around?.update?.(dt, { ...o, clock, joy }); dangers.update(dt, { ...o, clock });
    },
    dispose() { scene.remove(root); free(root); },
  };
}
