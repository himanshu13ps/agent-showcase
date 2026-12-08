import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heightAt, CABIN } from './terrain.js';
import { fbm, rng, smooth as sm } from './noise.js';

function paint(geo, lo, hi, y0, y1) {
  const p = geo.attributes.position, a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color();
  const arr = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    c.copy(a).lerp(b, THREE.MathUtils.clamp((p.getY(i) - y0) / (y1 - y0), 0, 1));
    arr.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

export function buildForest(streamPts) {
  const timeU = { value: 0 };
  const parts = [paint(new THREE.CylinderGeometry(0.28, 0.42, 3.2, 6).translate(0, 1.6, 0), 0x4b3828, 0x4b3828, 0, 1)];
  for (const [r, h, y] of [[3.4, 6.5, 5.2], [2.7, 5.5, 8.4], [1.9, 4.6, 11.4], [1.1, 3.4, 14.2]])
    parts.push(paint(new THREE.ConeGeometry(r, h, 7, 1).translate(0, y, 0), 0x1b3522, 0x3f6e3b, y - h / 2, y + h / 2));
  const pineGeo = mergeGeometries(parts);
  const pineMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
  pineMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = timeU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float sw=max(position.y-3.,0.); float ph=instanceMatrix[3].x*.31+instanceMatrix[3].z*.17;
        transformed.x+=sin(uTime*1.4+ph)*.018*sw; transformed.z+=cos(uTime*1.1+ph*1.3)*.012*sw;`);
  };

  const rand = rng(7), items = [];
  for (let k = 0; k < 30000 && items.length < 3600; k++) {
    const x = (rand() - 0.5) * 700, z = (rand() - 0.5) * 700, h = heightAt(x, z);
    if (h < 1 || h > 62) continue;
    if (fbm(x * 0.012 + 40, z * 0.012 - 7, 3) < 0.46 + 0.2 * sm(40, 62, h)) continue;
    if (Math.hypot(heightAt(x + 2, z) - heightAt(x - 2, z), heightAt(x, z + 2) - heightAt(x, z - 2)) / 4 > 0.75) continue;
    if (Math.hypot(x - CABIN.x, z - CABIN.z) < 20) continue;
    if (streamPts.some((p, i) => i % 3 === 0 && Math.hypot(p.x - x, p.z - z) < 5)) continue;
    items.push({ x, y: h - 0.2, z, s: (0.8 + rand() * 0.9) * (1 - 0.45 * sm(25, 62, h)), r: rand() * 6.28, t: rand() });
  }
  const pines = new THREE.InstancedMesh(pineGeo, pineMat, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  items.forEach((it, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.r);
    m.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.s, it.s * (0.9 + it.t * 0.3), it.s));
    pines.setMatrixAt(i, m);
    pines.setColorAt(i, c.setHSL(0.02 * (it.t - 0.5) + 0.0, 0.1 * it.t, 0.9 + 0.2 * it.t));
  });
  pines.castShadow = pines.receiveShadow = true;

  // boulders along the shore and slopes
  const rocks = [];
  for (let k = 0; k < 4000 && rocks.length < 220; k++) {
    const x = (rand() - 0.5) * 400, z = (rand() - 0.5) * 400, h = heightAt(x, z);
    if (h < -0.4 || h > 70 || (h > 5 && rand() > 0.15)) continue;
    if (Math.hypot(x - CABIN.x, z - CABIN.z) < 12) continue;
    rocks.push({ x, y: h, z, s: 0.5 + rand() * rand() * 3, r: rand() * 6 });
  }
  const rockMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0x77736d, flatShading: true, roughness: 1 }), rocks.length);
  rocks.forEach((o, i) => {
    q.setFromEuler(new THREE.Euler(o.r, o.r * 2, o.r * 0.5));
    m.compose(new THREE.Vector3(o.x, o.y + o.s * 0.2, o.z), q, new THREE.Vector3(o.s * 1.3, o.s * 0.7, o.s));
    rockMesh.setMatrixAt(i, m);
  });
  rockMesh.castShadow = rockMesh.receiveShadow = true;
  // coarse canopy-height lookup (8 m cells) so the drone can fly over treetops
  const cells = new Map(), CELL = 8;
  for (const it of items) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const k = (Math.floor(it.x / CELL) + i) + ',' + (Math.floor(it.z / CELL) + j), top = it.y + 18 * it.s;
    if ((cells.get(k) || -Infinity) < top) cells.set(k, top);
  }
  const canopyAt = (x, z) => cells.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) ?? -Infinity;
  const group = new THREE.Group(); group.add(pines, rockMesh);
  return { group, items, canopyAt, count: items.length, update: (t) => { timeU.value = t; } };
}
