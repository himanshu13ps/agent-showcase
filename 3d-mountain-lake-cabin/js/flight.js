import * as THREE from 'three';

// Keyframes: camera position and look-at target (same count, matched in order).
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const POS = [V(-130, 95, 150), V(-70, 50, 70), V(-25, 14, 22), V(30, 10, -8), V(66, 16, -38), V(84, 46, -66), V(60, 70, -20),
  V(20, 55, 20), V(-30, 20, 40), V(-34, 11, 70), V(-14, 12, 96), V(10, 14, 80), V(-40, 40, 110), V(-110, 85, 140)];
const LOOK = [V(0, 10, 10), V(40, 14, -10), V(70, 14, -45), V(90, 12, -55), V(92, 12, -58), V(96, 22, -66), V(40, 6, 30),
  V(-10, 4, 60), V(-10, 4, 68), V(-10, 5, 70), V(-10, 5, 70), V(-10, 4, 70), V(-5, 10, 40), V(10, 25, -10)];

export const FLIGHT_SECONDS = 70;

export function createFlight(camera, heightAt, canopyAt = () => -Infinity) {
  const posC = new THREE.CatmullRomCurve3(POS, false, 'centripetal'), lookC = new THREE.CatmullRomCurve3(LOOK, false, 'centripetal');
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), wantLook = new THREE.Vector3(), fwd = new THREE.Vector3();
  const st = { active: false, t: 0, yaw: 0, roll: 0, floor: null, minClear: Infinity, maxBank: 0, maxYawRate: 0, onEnd: null };
  const ease = (u) => { const s = u * u * (3 - 2 * u); return u * 0.55 + s * 0.45; };          // slow start and end, steady middle
  const damp = (k, dt) => 1 - Math.exp(-k * dt);

  function ground(p, dir) {                                                                  // terrain below and ahead of the camera
    let g = -Infinity;
    for (const a of [0, 10, 22, 36]) {
      const x = p.x + dir.x * a, z = p.z + dir.z * a;
      g = Math.max(g, heightAt(x, z), canopyAt(x, z) - 5);          // canopy top, with the 9 m margin applied below
    }
    return Math.max(g, 0);
  }
  function desired(u, dt) {
    posC.getPoint(ease(u), want); lookC.getPoint(ease(u), wantLook);
    fwd.subVectors(wantLook, want).setY(0).normalize();
    const g = ground(want, fwd);                                   // smoothed floor: rises gently, falls even more gently
    st.floor = st.floor === null || dt === 0 ? g : st.floor + (g - st.floor) * damp(g > st.floor ? 1.6 : 0.6, dt);
    want.y = Math.max(want.y, st.floor + 9);
  }
  function start() {
    st.active = true; st.t = 0; st.minClear = Infinity; st.maxBank = 0; st.maxYawRate = 0;
    st.floor = null; desired(0, 0); pos.copy(want); look.copy(wantLook); st.roll = 0; st.yaw = null;
  }
  function stop() { if (!st.active) return; st.active = false; st.onEnd && st.onEnd(); }
  function update(dt) {
    if (!st.active) return 0;
    st.t += dt; const u = Math.min(st.t / FLIGHT_SECONDS, 1);
    desired(u, dt);
    pos.lerp(want, damp(6, dt)); look.lerp(wantLook, damp(5, dt));
    camera.position.copy(pos); camera.lookAt(look);
    camera.getWorldDirection(fwd);
    const yaw = Math.atan2(-fwd.x, -fwd.z);
    if (st.yaw !== null) {
      let d = yaw - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      const rate = d / Math.max(dt, 1e-4); st.maxYawRate = Math.max(st.maxYawRate, Math.abs(rate));
      st.roll += (THREE.MathUtils.clamp(rate * 0.7, -0.15, 0.15) - st.roll) * damp(2.5, dt);
    }
    st.yaw = yaw; st.maxBank = Math.max(st.maxBank, Math.abs(st.roll));
    camera.rotateZ(st.roll);
    st.minClear = Math.min(st.minClear, pos.y - heightAt(pos.x, pos.z));
    if (u >= 1) stop();
    return u;
  }
  return { state: st, start, stop, update, get lookPoint() { return look; } };
}
