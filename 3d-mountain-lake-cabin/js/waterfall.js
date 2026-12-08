import * as THREE from 'three';
import { fallPath, normalAt, heightAt } from './terrain.js';
import { FOG } from './water.js';

export function buildWaterfall() {
  const pts = fallPath(), pos = [], uv = [], steep = [], idx = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const w = 1.2 + Math.min(1, Math.max(0, p.s / 40)) * 1.6 + (Math.abs(p.s) < 8 ? 0.5 : 0);
    const st = Math.min(1, Math.max(0, (Math.abs(b.y - a.y) / (Math.hypot(b.x - a.x, b.z - a.z) || 1) - 0.25) / 1.2));
    for (const side of [-1, 1]) {
      const x = p.x - tz * w * side, z = p.z + tx * w * side, n = normalAt(x, z), off = 0.35 + st * 0.7;
      pos.push(x + n.x * off, heightAt(x, z) + n.y * off, z + n.z * off); uv.push(side, p.s); steep.push(st);
    }
    if (i < pts.length - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aSteep', new THREE.Float32BufferAttribute(steep, 1));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uFogCol: { value: FOG.color }, uFogDen: { value: FOG.density } },
    vertexShader: `attribute float aSteep; varying vec2 vUv; varying float vS; varying vec3 vW;
      void main(){ vUv=uv; vS=aSteep; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime,uFogDen; uniform vec3 uFogCol; varying vec2 vUv; varying float vS; varying vec3 vW;
      void main(){
        float e=1.-smoothstep(.55,1.,abs(vUv.x));
        float sp=2.+vS*9.;
        float st=sin(vUv.x*9.+sin(vUv.y*.6)*2.)*.5+.5; st*=sin(vUv.y*1.7-uTime*sp+vUv.x*5.)*.5+.5;
        vec3 col=mix(vec3(.2,.45,.55),vec3(.97,.99,1.),vS*(.6+.5*st));
        float a=e*(.5+.45*vS+.1*st);
        float d=length(cameraPosition-vW); col=mix(col,uFogCol,1.-exp(-uFogDen*uFogDen*d*d));
        gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 2; mesh.frustumCulled = false;

  // mist at the foot of the cliff
  const base = pts.find((p) => p.s > 5) || pts[pts.length - 1], N = 90;
  const sp = new Float32Array(N * 3), age = new Float32Array(N).map(() => Math.random()), seed = new Float32Array(N).map(() => Math.random());
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); mg.setAttribute('aAge', new THREE.BufferAttribute(age, 1));
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const mist = new THREE.Points(mg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTex: { value: new THREE.CanvasTexture(c) } },
    vertexShader: `attribute float aAge; varying float vA; void main(){ vA=aAge; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=(3.+aAge*14.)*650./-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D uTex; varying float vA; void main(){ float a=texture2D(uTex,gl_PointCoord).a*(1.-vA)*smoothstep(0.,.1,vA)*.16; gl_FragColor=vec4(vec3(.8,.85,.9)*a,a); }`,
  }));
  mist.frustumCulled = false;
  const group = new THREE.Group(); group.add(mesh, mist);
  return { group, base: new THREE.Vector3(base.x, base.y, base.z), update(t, dt) {
    mat.uniforms.uTime.value = t;
    for (let i = 0; i < N; i++) {
      age[i] += dt * 0.25; if (age[i] > 1) { age[i] -= 1; seed[i] = Math.random(); }
      const a = age[i], s = seed[i];
      sp[i * 3] = base.x + (s - 0.5) * 9 + a * 4; sp[i * 3 + 1] = base.y + 0.5 + a * 6; sp[i * 3 + 2] = base.z + (((s * 7.3) % 1) - 0.5) * 9 + a * 2;
    }
    mg.attributes.position.needsUpdate = true; mg.attributes.aAge.needsUpdate = true;
  } };
}
