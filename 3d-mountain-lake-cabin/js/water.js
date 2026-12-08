import * as THREE from 'three';
import { heightAt } from './terrain.js';

export const FOG = { color: new THREE.Color(0xb8c6d4), density: 0.0028 };
const R = 120;   // lake region half-size covered by the depth texture

export function buildWater(sunDir) {
  // baked depth map so the shader can fade the shoreline without a depth buffer
  const N = 256, data = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = heightAt(-R + (i / (N - 1)) * 2 * R, -R + (j / (N - 1)) * 2 * R);
    data[j * N + i] = Math.round(Math.min(1, Math.max(0, -h / 9)) * 255);
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uDepth: { value: tex }, uSun: { value: sunDir.clone() },
      uFogCol: { value: FOG.color }, uFogDen: { value: FOG.density } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform float uTime, uFogDen; uniform vec3 uSun, uFogCol; uniform sampler2D uDepth; varying vec3 vW;
      void main(){
        vec2 p=vW.xz; float t=uTime;
        vec3 n=normalize(vec3(
          sin(p.x*.7+t*1.1)*.03+sin(p.x*.23+p.y*.31+t*.7)*.05+sin(p.y*1.9+p.x*1.3-t*1.7)*.015, 1.,
          cos(p.y*.6+t*.9)*.03+cos(p.x*.29-p.y*.21+t*.6)*.05+cos(p.x*1.7-p.y*2.1+t*1.5)*.015));
        vec3 v=normalize(cameraPosition-vW), r=reflect(-v,n);
        float f=pow(1.-max(dot(v,n),0.),3.)*.9+.04;
        vec3 sky=mix(vec3(.62,.66,.7),vec3(.1,.28,.62),pow(clamp(r.y,0.,1.),.55));
        float sd=max(dot(r,normalize(uSun)),0.);
        sky+=vec3(1.,.78,.5)*(pow(sd,500.)*4.+pow(sd,24.)*.35);
        float depth=texture2D(uDepth,(p+${R.toFixed(1)})/${(2 * R).toFixed(1)}).r;
        vec3 col=mix(vec3(.08,.26,.26),vec3(.015,.07,.1),smoothstep(0.,.55,depth));
        col=mix(col,sky,f);
        float edge=1.-smoothstep(0.,.05,depth);
        col+=vec3(.5,.55,.5)*edge*(.4+.6*sin(p.x*3.+p.y*2.-t*2.))*.35;      // lapping foam line
        float a=clamp(depth*16.,0.,1.);
        float d=length(cameraPosition-vW); col=mix(col,uFogCol,1.-exp(-uFogDen*uFogDen*d*d));
        gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), mat);
  mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 1;
  return { mesh, update: (t) => { mat.uniforms.uTime.value = t; } };
}
