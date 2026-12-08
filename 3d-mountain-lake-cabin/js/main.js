import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { buildTerrain, fallPath, heightAt, CABIN } from './terrain.js';
import { buildWater, FOG } from './water.js';
import { buildForest } from './trees.js';
import { buildCabin } from './cabin.js';
import { buildWaterfall } from './waterfall.js';
import { createFlight, FLIGHT_SECONDS } from './flight.js';
import { createAudio } from './audio.js';
import { startRecording } from './recorder.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.72;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(FOG.color, FOG.density);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.5, 6000);

// low golden-hour sun from the west-north-west
const sunDir = new THREE.Vector3(-0.7, 0.4, -0.5).normalize();
const sky = new Sky(); sky.scale.setScalar(4500); scene.add(sky);
Object.assign(sky.material.uniforms, { turbidity: { value: 4 }, rayleigh: { value: 1.8 }, mieCoefficient: { value: 0.005 }, mieDirectionalG: { value: 0.86 } });
sky.material.uniforms.sunPosition.value.copy(sunDir);

const sun = new THREE.DirectionalLight(0xffd7a3, 3.4);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 1, far: 700 });
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xc4d8ff, 0x5a5040, 1.1));

const stream = fallPath();
const terrain = buildTerrain(), water = buildWater(sunDir), forest = buildForest(stream), cabin = buildCabin(), fall = buildWaterfall();
scene.add(terrain, water.mesh, forest.group, cabin.group, fall.group);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.06; controls.minDistance = 4; controls.maxDistance = 420;
controls.maxPolarAngle = Math.PI * 0.49;
camera.position.set(-55, 24, 20); controls.target.set(30, 8, 10);

const focus = new THREE.Vector3();
function placeSun() {                       // shadow frustum follows what the camera looks at, snapped to texels
  focus.copy(controls.target); const texel = 280 / 4096;
  focus.x = Math.round(focus.x / texel) * texel; focus.z = Math.round(focus.z / texel) * texel;
  sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(sunDir, 350);
}

addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const $ = (id) => document.getElementById(id);
const flight = createFlight(camera, heightAt, forest.canopyAt), audio = createAudio();
let recording = null;

function beginFlight() {
  audio.ensure(); controls.enabled = false; flight.start();
  $('bar').style.opacity = 1;
}
function endFlight() {                           // hand the camera back to the orbit controls
  controls.enabled = true; $('bar').style.opacity = 0;
  const f = new THREE.Vector3(); camera.getWorldDirection(f);
  controls.target.copy(camera.position).addScaledVector(f, 45);
  if (recording) { recording.stop(); recording = null; $('rec').style.opacity = 0; }
}
flight.state.onEnd = endFlight;
function toggleRecord() {
  if (recording) { flight.stop(); return; }
  audio.ensure(); beginFlight();
  recording = startRecording(canvas, audio.stream); $('rec').style.opacity = 1;
}
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'h') { const h = $('hint'); h.style.opacity = h.style.opacity === '0' ? 1 : 0; }
  else if (k === 't') { flight.state.active ? flight.stop() : beginFlight(); }
  else if (k === 'r') toggleRecord();
  else if (k === 'm') audio.toggleMute();
  audio.ensure();
});
canvas.addEventListener('pointerdown', () => { audio.ensure(); if (flight.state.active && !recording) flight.stop(); });
canvas.addEventListener('wheel', () => { if (flight.state.active && !recording) flight.stop(); }, { passive: true });

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  const u = flight.update(dt);
  if (flight.state.active) $('bar').firstElementChild.style.width = (u * 100).toFixed(1) + '%';
  if (!flight.state.active) controls.update();
  const floor = Math.max(heightAt(camera.position.x, camera.position.z), 0) + 2;   // never sink into the ground
  if (!flight.state.active && camera.position.y < floor) camera.position.y = floor;
  if (flight.state.active) controls.target.copy(flight.lookPoint);
  placeSun();
  audio.update(camera.position, fall.base, Math.hypot(camera.position.x, camera.position.z));
  water.update(t); forest.update(t); cabin.update(t, dt); fall.update(t, dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();
const load = document.getElementById('load'); load.style.opacity = 0; setTimeout(() => load.remove(), 900);
window.__app = { forest, flight, audio, startRecording, FLIGHT_SECONDS, THREE, scene, camera, controls, renderer, heightAt, CABIN, fall };
