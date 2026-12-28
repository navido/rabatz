// The field of Dach 44 on its tower in the city. It is the field of the match in small: the same shapes and pictures from
// field.js and arenas/dach.js, the same crowd, and the clones stand where they stand in the match.
import * as THREE from 'three';
import { COILS, FIELD, PER_TEAM, PLAYERS } from '../shared/constants.js';
import { matchTeams } from '../shared/teams.js';
import dach, { puddles, roofSigns, roofThings } from './arenas/dach.js';
import { ROOF } from './city-plan.js';
import { coil, coilPlaces, fixtures, floorPictures, nets, seats } from './field.js';
import { Builder, canvasTexture, clamp, glow, linear, num } from './geo.js';
import { dice } from './tools.js';

const T = dach.theme, SMALL = 0.4, UP = new THREE.Vector3(0, 1, 0), LIFE = 1.22; // the clones of a match are larger than life
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(LIFE, LIFE, LIFE);
const shining = (c) => { const q = c.clone(); q.r += 1.001; q.g += 1.001; q.b += 1.001; return q; };

// Everything solid on the roof in one mesh, in metres
export function buildRoof(teams) {
  const b = new Builder(), at = new Builder(), r = dice(31); fixtures(b, T); nets(b, teams, shining); roofThings(b);
  coil(at, T); const one = at.build();
  for (const p of coilPlaces(COILS)) { // the colours of a coil are already mixed, so its numbers are copied
    const k = b.size, A = one.attributes; for (let i = 0; i < A.position.count; i++) b._vertex(A.position.getX(i) + p[0], A.position.getY(i), A.position.getZ(i) + p[2], A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i), { r: A.color.getX(i), g: A.color.getY(i), b: A.color.getZ(i) });
    for (const i of one.index.array) b.i.push(k + i);
  }
  const eyes = [teams[0].color, teams[1].color, ...T.visors].map((c) => glow(c, 1.1));
  for (const [x, y, z, turn] of seats(r)) { b.box(0.6, 1.2, 0.4, { color: '#2c3252', at: [x, y + 0.6, z], rot: [0, turn, 0] }); b.box(0.34, 0.12, 0.1, { color: eyes[Math.floor(r() * 5)], at: [x + Math.sin(turn) * 0.2, y + 1.05, z + Math.cos(turn) * 0.2], rot: [0, turn, 0] }); }
  return b.build();
}
// A clone from far away: legs, armour, shoulders, helmet and a visor. It looks along +z
export function buildDoll(t) {
  const b = new Builder(); for (const s of [-1, 1]) { b.box(0.2, 0.85, 0.24, { color: '#6f7590', at: [s * 0.17, 0.42, 0] }); b.box(0.24, 0.2, 0.34, { color: glow(t.color, 0.6), at: [s * 0.17, 0.12, 0.03] }); b.ball(0.26, { color: glow(t.color, 0.42), at: [s * 0.44, 1.42, 0] }, 8, 6); b.add(new THREE.ConeGeometry(0.06, 0.3, 5), { color: glow(t.color, 0.5), at: [s * 0.15, 2.02, 0], rot: [0, 0, -s * 0.35] }); b.box(0.15, 0.6, 0.17, { color: t.suit, at: [s * 0.5, 1.02, 0.08], rot: [-0.35, 0, s * 0.12] }); }
  b.box(0.56, 0.62, 0.36, { color: '#565c78', at: [0, 1.17, 0] }); b.box(0.3, 0.1, 0.03, { color: glow(t.color, 1.2), at: [0, 1.25, 0.2] }); b.box(0.3, 0.34, 0.03, { color: glow(t.color, 0.6), at: [0, 1.2, -0.19] }); b.ball(0.2, { color: glow(t.color, 0.38), at: [0, 1.75, 0], scale: [1, 1.15, 1.05] }, 8, 6); b.box(0.28, 0.08, 0.1, { color: glow(t.color, 1.6), at: [0, 1.76, 0.17] });
  return b.build();
}

// shade, OUT: the light of the city. solid: material of the tower
export function createRoof(shade, OUT, solid) {
  const teams = matchTeams('dach'), root = new THREE.Group(); root.position.y = ROOF.y; root.scale.setScalar(ROOF.scale);
  const { base, lines } = floorPictures(teams, T, SMALL), both = canvasTexture(base.image.width, base.image.height, (g) => { g.drawImage(base.image, 0, 0); g.globalCompositeOperation = 'lighter'; g.drawImage(lines.image, 0, 0); }); base.dispose(); lines.dispose(); both.anisotropy = 8;
  root.add(new THREE.Mesh(new THREE.PlaneGeometry(FIELD.x * 2, FIELD.z * 2).rotateX(-Math.PI / 2), shade('varying vec2 u; varying vec3 v; void main() { u = uv; vec4 p = modelMatrix * vec4(position, 1.); v = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', `uniform sampler2D art; varying vec2 u; varying vec3 v; void main() { vec3 c = pow(texture2D(art, u).rgb, vec3(2.2)) * 1.35; c = fogged(c, v); ${OUT} }`, { art: { value: both } })), new THREE.Mesh(buildRoof(teams), solid));
  roofSigns(root, teams); const water = puddles(root, teams, dice(31));
  // the electric walls: one band around the field, open at the goals
  const p = [], ix = [], X = FIELD.x + 0.2, Z = FIELD.z + 0.2;
  for (const [ax, az, bx, bz] of [[-X, -Z, X, -Z], [-X, Z, X, Z], ...[-1, 1].flatMap((s) => [[s * X, -Z, s * X, -2.8], [s * X, 2.8, s * X, Z]])]) { const k = p.length / 3; p.push(ax, 0.28, az, bx, 0.28, bz, bx, 1.12, bz, ax, 1.12, az); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const tone = linear(T.wall);
  const fence = new THREE.Mesh(g, shade('varying vec3 q; void main() { q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'uniform vec3 tone; varying vec3 q; void main() { float x = q.x + q.z * 1.7, w = sin(x * 2.3 + time * 3.1) * .5 + sin(x * 5.9 - time * 4.7) * .3, a = abs((q.y - .7) / .84 - w * .35); gl_FragColor = vec4(tone * (.3 + .06 / (a + .05)), 1.); }', { tone: { value: new THREE.Vector3(tone.r, tone.g, tone.b) } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); fence.renderOrder = 6; root.add(fence);
  const crews = teams.map((t) => { const m = new THREE.InstancedMesh(buildDoll(t), solid, PER_TEAM); m.frustumCulled = false; m.visible = false; root.add(m); return m; });
  return {
    root,
    // near: the helicopter flies to this roof. s: state of the match that waits
    update(t, near, s) {
      water.visible = near; water.material.uniforms.time.value = t; const there = near && s?.players?.length === PLAYERS; for (const m of crews) m.visible = !!there; if (!there) return;
      s.players.forEach((q, i) => crews[Math.floor(i / PER_TEAM)].setMatrixAt(i % PER_TEAM, M.compose(P.set(clamp(num(q.x), -X, X), 0, clamp(num(q.z), -Z, Z)), Q.setFromAxisAngle(UP, num(q.face)), S))); for (const m of crews) m.instanceMatrix.needsUpdate = true;
    },
  };
}
