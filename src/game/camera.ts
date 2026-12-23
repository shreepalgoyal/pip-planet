// Orbit camera that lives on a sphere, plus a free "planet view" with OrbitControls.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { R, heightAt } from "./planet";

const UP = new THREE.Vector3(0, 1, 0);
const ORIGIN = new THREE.Vector3();

export class CameraRig {
  camera = new THREE.PerspectiveCamera(46, 1, 0.3, 1200);
  heading = new THREE.Vector3(0, 0, -1);
  pitch = 0.42;
  dist = 17;
  targetDist = 17;
  lastDrag = -10;
  /** When set, the camera glides to this shot instead of following. */
  shot: { pos: THREE.Vector3; look: THREE.Vector3; up: THREE.Vector3; speed: number } | null = null;
  planet = false;
  private controls: OrbitControls | null = null;
  private planetT = 0;
  private pos = new THREE.Vector3(0, 80, 60);
  private look = new THREE.Vector3();
  private first = true;

  constructor(private dom: HTMLElement) {}

  drag(dx: number, dy: number, up: THREE.Vector3, now: number) {
    if (this.planet) return;
    this.lastDrag = now;
    this.heading.applyAxisAngle(up, -dx * 0.0055);
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0042, 0.06, 1.38);
  }

  zoom(factor: number) {
    if (this.planet) return;
    this.targetDist = THREE.MathUtils.clamp(this.targetDist * factor, 5.5, 72);
  }

  setPlanet(on: boolean, playerUp: THREE.Vector3) {
    this.planet = on;
    this.controls?.dispose();
    this.controls = null;
    this.planetT = 0;
    if (on) {
      const p = playerUp.clone();
      p.y = THREE.MathUtils.clamp(p.y, -0.7, 0.7);
      this.planetGoal.copy(p.normalize().multiplyScalar(this.camera.aspect < 1 ? 135 : 88));
    }
  }
  private planetGoal = new THREE.Vector3();

  private glide(goal: THREE.Vector3, k: number) {
    // interpolate direction and radius separately so we never cut through the planet
    const r = this.pos.length() || 1;
    const a = this.pos.clone().divideScalar(r);
    const gr = goal.length();
    const b = goal.clone().divideScalar(gr);
    const q = new THREE.Quaternion().setFromUnitVectors(a, b);
    a.applyQuaternion(new THREE.Quaternion().slerp(q, k));
    this.pos.copy(a).multiplyScalar(r + (gr - r) * k);
  }

  update(dt: number, player: THREE.Vector3, up: THREE.Vector3) {
    const cam = this.camera;
    if (this.planet) {
      if (this.controls) {
        this.controls.update(dt);
        this.pos.copy(cam.position);
        this.look.set(0, 0, 0);
        return;
      }
      this.planetT += dt;
      const k = 1 - Math.exp(-dt * 3.5);
      this.glide(this.planetGoal, k);
      this.look.lerp(ORIGIN, k);
      cam.position.copy(this.pos);
      cam.up.lerp(UP, k).normalize();
      cam.lookAt(this.look);
      if (this.planetT > 1.4) {
        cam.up.copy(UP);
        const c = new OrbitControls(cam, this.dom);
        c.target.set(0, 0, 0);
        c.enableDamping = true;
        c.enablePan = false;
        c.minDistance = 46;
        c.maxDistance = 170;
        c.autoRotate = true;
        c.autoRotateSpeed = 0.55;
        this.controls = c;
      }
      return;
    }

    if (this.shot) {
      const s = this.shot;
      const k = 1 - Math.exp(-dt * s.speed);
      this.glide(s.pos, k);
      this.look.lerp(s.look, k);
      cam.position.copy(this.pos);
      cam.up.lerp(s.up, k).normalize();
      cam.lookAt(this.look);
      return;
    }

    this.heading.addScaledVector(up, -this.heading.dot(up)).normalize();
    this.dist += (this.targetDist - this.dist) * (1 - Math.exp(-dt * 4));
    const narrow = cam.aspect < 0.85 ? 1.3 : 1;
    const d = this.dist * narrow;
    const target = player.clone().addScaledVector(up, 1.35);
    const goal = target.clone().addScaledVector(up, Math.sin(this.pitch) * d).addScaledVector(this.heading, -Math.cos(this.pitch) * d);
    const gr = goal.length();
    const floor = R + heightAt(goal.clone().divideScalar(gr)) + 1.1;
    if (gr < floor) goal.setLength(floor);
    const far = THREE.MathUtils.smoothstep(d, 26, 66);
    target.lerp(ORIGIN, far * 0.92);
    const k = this.first ? 1 : 1 - Math.exp(-dt * 7);
    this.glide(goal, k);
    this.look.lerp(target, this.first ? 1 : 1 - Math.exp(-dt * 10));
    this.first = false;
    const camUp = up.clone().multiplyScalar(Math.cos(this.pitch)).addScaledVector(this.heading, Math.sin(this.pitch)).normalize();
    cam.position.copy(this.pos);
    cam.up.lerp(camUp, 1 - Math.exp(-dt * 8)).normalize();
    cam.lookAt(this.look);
  }

  dispose() {
    this.controls?.dispose();
  }
}
