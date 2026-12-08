import * as THREE from 'three';
import { CABIN, heightAt } from './terrain.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...o });
const box = (w, h, d, mat, x, y, z, parent) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
};
function logTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    const l = 100 + Math.random() * 25;
    g.fillStyle = `hsl(27,45%,${l / 2.6}%)`; g.fillRect(0, i * 32, 256, 32);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, i * 32 + 29, 256, 3);
    g.fillStyle = 'rgba(255,220,170,.12)'; g.fillRect(0, i * 32 + 3, 256, 4);
    for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(Math.random() * 256, i * 32 + 6, 20 + Math.random() * 50, 2); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

export function buildCabin() {
  const root = new THREE.Group();
  const g = new THREE.Group(); g.position.set(CABIN.x, CABIN.y, CABIN.z); root.add(g);   // front of the cabin faces -z (the lake)
  const wall = new THREE.MeshStandardMaterial({ map: logTexture(), roughness: 0.85 });
  const wood = std(0x6b4a2f), dark = std(0x3b2a1e), stone = std(0x77706a), roof = std(0x4a3a34);

  box(7.4, 0.5, 5.4, stone, 0, 0.25, 0, g);                                     // foundation
  box(7, 3, 5, wall, 0, 2.0, 0, g);                                             // walls
  const ang = 0.559;                                                            // roof pitch (32°)
  for (const s of [1, -1]) {
    const slab = box(7.8, 0.22, 3.54, roof, 0, 4.125, s * 1.5, g); slab.rotation.x = s * ang;
    const tri = new THREE.Shape([new THREE.Vector2(-2.5, 0), new THREE.Vector2(2.5, 0), new THREE.Vector2(0, 1.562)]);
    const gab = new THREE.Mesh(new THREE.ShapeGeometry(tri), wood); gab.material.side = THREE.DoubleSide;
    gab.position.set(s * 3.5, 3.5, 0); gab.rotation.y = s * Math.PI / 2; g.add(gab);
  }
  box(0.8, 2.9, 0.8, stone, 2.2, 4.5, 0.6, g);                                  // chimney
  box(1.1, 2.1, 0.12, dark, -1.5, 1.55, -2.52, g);                              // door
  box(0.12, 0.12, 0.12, std(0xd8b25a), -1.1, 1.55, -2.6, g);
  // front window with a warm glow
  box(1.5, 1.1, 0.1, dark, 1.6, 2.3, -2.53, g);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9), new THREE.MeshBasicMaterial({ color: 0xffc27a }));
  glass.position.set(1.6, 2.3, -2.59); glass.rotation.y = Math.PI; g.add(glass);
  box(1.4, 0.06, 0.04, dark, 1.6, 2.3, -2.62, g); box(0.06, 1.0, 0.04, dark, 1.6, 2.3, -2.62, g);
  for (const s of [1, -1]) {
    box(0.1, 1.0, 1.4, dark, s * 3.53, 2.3, 0, g);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshBasicMaterial({ color: 0xffc27a }));
    side.position.set(s * 3.59, 2.3, 0); side.rotation.y = s * Math.PI / 2; g.add(side);
  }
  // porch
  box(5, 0.25, 1.8, wood, 0, 0.45, -3.4, g); box(2, 0.2, 0.5, wood, -1.5, 0.2, -4.5, g);
  for (const s of [1, -1]) box(0.16, 2.8, 0.16, wood, s * 2.3, 1.8, -4.15, g);
  const pr = box(5.6, 0.15, 2.4, roof, 0, 3.3, -3.4, g); pr.rotation.x = -0.2;
  const lamp = box(0.22, 0.3, 0.22, new THREE.MeshBasicMaterial({ color: 0xffd08a }), 2.2, 2.5, -3.9, g);
  const l1 = new THREE.PointLight(0xffb066, 14, 16, 2); l1.position.set(2.2, 2.4, -4.2); g.add(l1);
  const l2 = new THREE.PointLight(0xffa860, 10, 14, 2); l2.position.set(1.6, 2.3, -3.6); g.add(l2);
  // firewood stack
  const logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 7).rotateX(Math.PI / 2), std(0x8a6038), 18);
  const mm = new THREE.Matrix4();
  for (let i = 0; i < 18; i++) { const row = Math.floor(i / 6), col = i % 6;
    mm.makeTranslation(-3.95 - row * 0.02, 0.75 + row * 0.22, -1.3 + col * 0.27 + (row % 2) * 0.13); logs.setMatrixAt(i, mm); }
  logs.castShadow = true; g.add(logs);

  // dock: find the shore in front of the cabin
  let zs = CABIN.z; while (zs > 0 && heightAt(CABIN.x + 6, zs) > 0.3) zs -= 0.5;
  const dx = CABIN.x + 6, len = 15, z0 = zs + 2, planks = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.1, 0.28), wood, Math.floor(len / 0.32));
  const c = new THREE.Color();
  for (let i = 0; i < planks.count; i++) { mm.makeTranslation(dx, 0.6, z0 - i * 0.32); planks.setMatrixAt(i, mm); planks.setColorAt(i, c.setHSL(0.07, 0.4, 0.7 + Math.random() * 0.4)); }
  planks.castShadow = planks.receiveShadow = true; root.add(planks);
  for (let z = z0; z > z0 - len; z -= 3) for (const s of [-0.9, 0.9]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 6), dark); p.position.set(dx + s, -0.5, z); p.castShadow = true; root.add(p);
  }
  // rowboat
  const boat = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std(0x9a5f2e, { side: THREE.DoubleSide }));
  boat.scale.set(0.9, 0.55, 2.4); boat.castShadow = true; root.add(boat);
  const bx = dx + 2.2, bz = z0 - len + 4;

  // chimney smoke
  const N = 40, sp = new Float32Array(N * 3), age = new Float32Array(N).map(() => Math.random());
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); geo.setAttribute('aAge', new THREE.BufferAttribute(age, 1));
  const smoke = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTex: { value: puffTexture() } },
    vertexShader: `attribute float aAge; varying float vA; void main(){ vA=aAge; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=(0.9+aAge*4.5)*650./-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D uTex; varying float vA; void main(){ float a=texture2D(uTex,gl_PointCoord).a*(1.-vA)*smoothstep(0.,.08,vA)*.3; gl_FragColor=vec4(vec3(.85,.85,.87),a); }`,
  }));
  smoke.frustumCulled = false; root.add(smoke);
  const top = new THREE.Vector3(CABIN.x + 2.2, CABIN.y + 6, CABIN.z + 0.6);

  return { group: root, update(t, dt) {
    for (let i = 0; i < N; i++) {
      age[i] += dt * 0.12; if (age[i] > 1) age[i] -= 1;
      const a = age[i];
      sp[i * 3] = top.x + a * 7 + Math.sin(a * 9 + i) * 0.6; sp[i * 3 + 1] = top.y + a * 9; sp[i * 3 + 2] = top.z + a * 3 + Math.cos(a * 7 + i) * 0.5;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.aAge.needsUpdate = true;
    boat.position.set(bx, 0.12 + Math.sin(t * 1.2) * 0.04, bz); boat.rotation.set(Math.sin(t * 0.9) * 0.03, Math.PI / 2 + 0.05, Math.cos(t * 1.1) * 0.03);
  } };
}
