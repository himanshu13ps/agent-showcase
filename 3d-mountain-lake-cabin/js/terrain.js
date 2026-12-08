import * as THREE from 'three';
import { fbm, ridged, smooth as sm } from './noise.js';

// Layout (metres). Lake is centred on the origin, cabin on the south shore, waterfall on the north-east.
export const CABIN = { x: -10, y: 2.4, z: 70 };
const FD = new THREE.Vector2(-0.85, 0.53).normalize();            // direction the water flows (toward the lake)
export const FALL = { x: 95, z: -60, dx: FD.x, dz: FD.y };
export const SIZE = 1200, SEG = 400;

export function heightAt(x, z) {
  const d = Math.hypot(x * 0.85, z * 1.15) + (fbm(x * 0.03 + 5, z * 0.03, 3) - 0.5) * 26;   // lake-ish distance
  let h = -9 + 9.5 * sm(0, 75, d);                                                            // lake bowl, shore ≈ 0.5
  const m = sm(60, 260, d);
  const r = ridged(x * 0.007 + 3, z * 0.007 - 2, 5);
  h += m * (15 + 135 * r);                                                                    // mountains
  h += (fbm(x * 0.03, z * 0.03, 4) - 0.5) * 9 * sm(60, 150, d);
  h += (fbm(x * 0.12, z * 0.12, 3) - 0.5) * 2.5 * m;
  // cliff behind the waterfall (a ledge ~20 m high)
  const ux = x - FALL.x, uz = z - FALL.z;
  const u = -(ux * FALL.dx + uz * FALL.dz), perp = -ux * FALL.dz + uz * FALL.dx;
  h += 20 * sm(-4, 4, u) * (1 - sm(25, 55, Math.abs(perp)));
  // flat pad for the cabin
  const w = 1 - sm(11, 26, Math.hypot(x - CABIN.x, z - CABIN.z));
  return h * (1 - w) + CABIN.y * w;
}

export function normalAt(x, z, e = 1.5) {
  const n = new THREE.Vector3(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e));
  return n.normalize();
}

/** centre line of the stream, from the plateau, down the cliff, to the lake */
export function fallPath() {
  const pts = [], px = -FALL.dz, pz = FALL.dx;
  for (let s = -60; s < 200; s += 1.2) {
    const f = sm(6, 16, Math.abs(s));
    const mnd = (Math.sin(s * 0.07) * 3 + Math.sin(s * 0.19 + 1) * 1.2) * f;
    const x = FALL.x + FALL.dx * s + px * mnd, z = FALL.z + FALL.dz * s + pz * mnd;
    const y = heightAt(x, z);
    if (s > 6 && y < 0.35) break;
    pts.push({ x, y, z, s });
  }
  return pts;
}

const col = (hex) => new THREE.Color(hex);
export function buildTerrain() {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal, colors = new Float32Array(pos.count * 3);
  const sand = col(0x9a9078), grass = col(0x58763a), grass2 = col(0x3f5c2e), forest = col(0x2f4a28),
    meadow = col(0x80844f), rock = col(0x6f6a64), rock2 = col(0x4f4a47), snow = col(0xf3f6fa), bed = col(0x2a3a3a);
  const c = new THREE.Color(), r2 = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), h = pos.getY(i), z = pos.getZ(i), slope = 1 - nrm.getY(i);
    c.copy(grass).lerp(grass2, fbm(x * 0.05, z * 0.05, 3));
    c.lerp(sand, 1 - sm(0.2, 1.6, h));
    c.lerp(forest, sm(8, 25, h) * (1 - sm(40, 60, h)));
    c.lerp(meadow, sm(40, 60, h) * (1 - sm(70, 90, h)));
    r2.copy(rock).lerp(rock2, fbm(x * 0.15, z * 0.15, 2));
    c.lerp(r2, Math.min(1, sm(0.22, 0.4, slope) + sm(65, 95, h) * 0.7));
    const line = 95 + (fbm(x * 0.02, z * 0.02, 3) - 0.5) * 30;
    c.lerp(snow, sm(line, line + 12, h) * (1 - sm(0.45, 0.7, slope)));
    c.lerp(bed, sm(0, 4, -h));
    c.multiplyScalar(0.92 + 0.16 * fbm(x * 0.4, z * 0.4, 2));
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.receiveShadow = true;
  return mesh;
}
