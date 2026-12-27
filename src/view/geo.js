// Collects many small coloured shapes into one geometry, so they need one draw call.
import * as THREE from 'three';

export const linear = (hex) => (hex.isColor ? hex : new THREE.Color(hex).convertSRGBToLinear());
// A colour that shines by itself. glowing() below reads a vertex colour above 1 as light.
export const glow = (hex, power = 1) => { const c = linear(hex).clone().multiplyScalar(power); c.r += 1.001; c.g += 1.001; c.b += 1.001; return c; };
export function glowing(material) {
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'vec3 shine = vColor.r > 1. && vColor.g > 1. && vColor.b > 1. ? vColor - 1. : vec3(0.);\n if (shine.r + shine.g + shine.b > 0.) diffuseColor.rgb = vec3(0.); else diffuseColor.rgb *= vColor;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += shine;');
  };
  return material;
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const EUL = new THREE.Euler();
const POS = new THREE.Vector3();
const SCL = new THREE.Vector3();
const V = new THREE.Vector3();
const N3 = new THREE.Matrix3();

export class Builder {
  constructor({ skinned = false, uv = null, gloss = false } = {}) {
    this.p = []; this.n = []; this.c = []; this.i = [];
    this.uv = uv ? [] : null;
    this.plainUv = uv; // [u, v] of a white texel, used by shapes without a texture
    this.si = skinned ? [] : null;
    this.sw = skinned ? [] : null;
    this.gloss = gloss ? [] : null; // 0 = matt, 1 = shiny
    this.shiny = 0; // gloss of the shapes added from now on
  }

  get size() { return this.p.length / 3; }

  // Painted shade: multiplies the colours from vertex "from" on with shade(x, y, z, nx, ny, nz).
  tint(shade, from = 0) {
    const { p, n, c } = this;
    for (let i = from * 3; i < p.length; i += 3) {
      const k = shade(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]);
      c[i] *= k; c[i + 1] *= k; c[i + 2] *= k;
    }
    return this;
  }

  _vertex(x, y, z, nx, ny, nz, col, bone, uvu, uvv) {
    if (this.gloss) this.gloss.push(this.shiny);
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b);
    if (this.uv) this.uv.push(uvu === undefined ? this.plainUv[0] : uvu, uvv === undefined ? this.plainUv[1] : uvv);
    if (this.si) {
      const b = typeof bone === 'function' ? bone(y) : [bone || 0, 0, 0];
      this.si.push(b[0], b[1], 0, 0); this.sw.push(1 - b[2], b[2], 0, 0);
    }
  }

  // Adds a three.js geometry. o: color, at, rot, scale, bone
  add(geometry, { color = '#fff', at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], bone = 0 } = {}) {
    const col = color.isColor ? color : linear(color);
    M.compose(POS.fromArray(at), Q.setFromEuler(EUL.set(rot[0], rot[1], rot[2])), SCL.fromArray(scale));
    N3.getNormalMatrix(M);
    const k = this.p.length / 3, P = geometry.attributes.position, N = geometry.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(N, i).applyMatrix3(N3).normalize();
      const nx = V.x, ny = V.y, nz = V.z;
      V.fromBufferAttribute(P, i).applyMatrix4(M);
      this._vertex(V.x, V.y, V.z, nx, ny, nz, col, bone);
    }
    if (geometry.index) for (const a of geometry.index.array) this.i.push(k + a);
    else for (let i = 0; i < P.count; i++) this.i.push(k + i);
    geometry.dispose();
    return this;
  }

  box(w, h, d, o) { return this.add(new THREE.BoxGeometry(w, h, d), o); }
  ball(r, o, w = 10, h = 7) { return this.add(new THREE.SphereGeometry(r, w, h), o); }

  // Vertical tube. rows from top to bottom: [y, radius x, radius z, centre x, centre z]
  // uvCell [u0, v0, u1, v1] wraps a texture around it; u = 0.25 is the front (+z), 0.75 the back.
  tube(rows, { color = '#fff', seg = 8, bone = 0, uvCell = null } = {}) {
    const col = linear(color), k = this.p.length / 3, n = rows.length, top = rows[0][0], low = rows[n - 1][0];
    for (let r = 0; r < n; r++) {
      const [y, rx, rz, cx = 0, cz = 0] = rows[r];
      const a = rows[Math.max(0, r - 1)], b = rows[Math.min(n - 1, r + 1)];
      const slope = (b[1] - a[1]) / Math.max(1e-4, a[0] - b[0]); // > 0: wider below
      for (let s = 0; s <= seg; s++) {
        const f = s / seg, t = (f - 0.25) * Math.PI * 2, sx = Math.sin(t), cz1 = Math.cos(t);
        V.set(sx / Math.max(rx, 0.01), 0, cz1 / Math.max(rz, 0.01)).normalize();
        V.y = Math.max(-3, Math.min(3, slope)); V.normalize();
        this._vertex(cx + sx * rx, y, cz + cz1 * rz, V.x, V.y, V.z, col, bone,
          uvCell ? uvCell[0] + (uvCell[2] - uvCell[0]) * f : undefined,
          uvCell ? uvCell[1] + (uvCell[3] - uvCell[1]) * ((y - low) / (top - low)) : undefined);
      }
    }
    for (let r = 0; r < n - 1; r++) for (let s = 0; s < seg; s++) {
      const a = k + r * (seg + 1) + s, b = a + seg + 1;
      this.i.push(a, b, a + 1, a + 1, b, b + 1);
    }
    return this;
  }

  // Flat shape on the floor (normal up) from a list of [x, z]; must be star-shaped around the centre given.
  fan(centre, pts, { color, y = 0 }) {
    const col = linear(color), k = this.p.length / 3;
    this._vertex(centre[0], y, centre[1], 0, 1, 0, col);
    for (const q of pts) this._vertex(q[0], y, q[1], 0, 1, 0, col);
    for (let i = 0; i < pts.length - 1; i++) this._floorTri(k, k + 1 + i, k + 2 + i);
    return this;
  }

  // Line of constant width on the floor along [x, z] points.
  line(pts, width, { color = '#fff', y = 0 } = {}) {
    const col = linear(color), k = this.p.length / 3, n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = width / 2;
      this._vertex(pts[i][0] - dz / l * w, y, pts[i][1] + dx / l * w, 0, 1, 0, col);
      this._vertex(pts[i][0] + dz / l * w, y, pts[i][1] - dx / l * w, 0, 1, 0, col);
    }
    for (let i = 0; i < n - 1; i++) {
      const a = k + i * 2;
      this._floorTri(a, a + 1, a + 2); this._floorTri(a + 1, a + 3, a + 2);
    }
    return this;
  }

  _floorTri(a, b, c) {
    const p = this.p, ux = p[b * 3] - p[a * 3], uz = p[b * 3 + 2] - p[a * 3 + 2];
    const vx = p[c * 3] - p[a * 3], vz = p[c * 3 + 2] - p[a * 3 + 2];
    if (uz * vx - ux * vz > 0) this.i.push(a, b, c); else this.i.push(a, c, b);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.gloss) g.setAttribute('gloss', new THREE.Float32BufferAttribute(this.gloss, 1));
    if (this.si) {
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    }
    g.setIndex(this.i);
    return g;
  }
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const num = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);
