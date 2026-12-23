// Bugs, the butterflies they become, and a few things that fly overhead.
import * as THREE from "three";
import type { BugDef } from "./content";
import { canvasTex, cyl, label, merge, part, sphere } from "./materials";
import { paperPlane } from "./models";
import { R, WATER, arcDist, frameAt, groundPoint, heightAt, offsetDir } from "./planet";

const PI = Math.PI;

export interface Blocker {
  dir: THREE.Vector3;
  r: number;
}

/** Walk `dist` world units along `heading`, keeping the heading tangent. */
export function stepOnSphere(dir: THREE.Vector3, heading: THREE.Vector3, dist: number) {
  const a = dist / R;
  const next = dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(heading, Math.sin(a)).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(dir, next);
  heading.applyQuaternion(q);
  dir.copy(next);
}

export function tangentTo(from: THREE.Vector3, to: THREE.Vector3, out = new THREE.Vector3()) {
  out.copy(to).addScaledVector(from, -to.dot(from));
  return out.lengthSq() > 1e-10 ? out.normalize() : out.set(0, 0, 0);
}

export class Bug {
  group = new THREE.Group();
  dir: THREE.Vector3;
  home: THREE.Vector3;
  heading: THREE.Vector3;
  lives: number;
  done = false;
  private legs: THREE.Object3D[] = [];
  private bodies: THREE.Group[] = [];
  private mats: THREE.MeshStandardMaterial[] = [];
  private tag: THREE.Sprite;
  private burst = 0;
  private grow = 1;
  private stun = 0;
  private fleeing = 0;

  constructor(public def: BugDef, dir: THREE.Vector3) {
    this.dir = dir.clone();
    this.home = dir.clone();
    this.heading = frameAt(dir).fwd.clone();
    this.lives = def.behavior === "regress" ? 2 : 1;
    const main = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.45, emissive: def.color, emissiveIntensity: 0.28, transparent: true });
    const dark = new THREE.MeshStandardMaterial({ color: "#2f2450", roughness: 0.6, transparent: true });
    const white = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 0.35, transparent: true });
    this.mats = [main, dark, white];
    const make = () => {
      const g = new THREE.Group();
      const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
        const o = new THREE.Mesh(geo, m);
        o.position.set(x, y, z);
        o.castShadow = true;
        g.add(o);
        return o;
      };
      add(sphere(0.34, 18, 14), main, 0, 0.36, -0.05).scale.set(1, 0.82, 1.16);
      add(sphere(0.23, 16, 12), dark, 0, 0.36, 0.36);
      for (const s of [-1, 1]) {
        add(sphere(0.095, 12, 10), white, s * 0.11, 0.46, 0.52);
        add(sphere(0.048, 8, 8), dark, s * 0.11, 0.465, 0.605);
        add(cyl(0.012, 0.012, 0.3, 5), dark, s * 0.12, 0.67, 0.42).rotation.set(0.35, 0, -s * 0.45);
        add(sphere(0.045, 8, 8), main, s * 0.19, 0.81, 0.47);
        add(sphere(0.085, 8, 8), dark, s * 0.17, 0.62, -0.05).scale.set(1, 0.45, 1);
        add(sphere(0.06, 8, 8), dark, s * 0.14, 0.58, -0.28).scale.set(1, 0.45, 1);
        for (let k = 0; k < 3; k++) {
          const leg = new THREE.Group();
          leg.position.set(s * 0.25, 0.26, 0.18 - k * 0.22);
          const m = new THREE.Mesh(cyl(0.026, 0.02, 0.34, 5), dark);
          m.position.set(s * 0.1, -0.09, 0);
          m.rotation.z = s * 0.85;
          leg.add(m);
          g.add(leg);
          this.legs.push(leg);
        }
      }
      return g;
    };
    const n = def.behavior === "twin" ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const b = make();
      if (n === 2) b.scale.setScalar(0.82);
      this.bodies.push(b);
      this.group.add(b);
    }
    this.tag = label(`🐛 ${def.name}`, { size: 0.9 });
    this.tag.position.y = 1.45;
    this.group.add(this.tag);
  }

  private setTag(text: string) {
    this.group.remove(this.tag);
    this.tag = label(text, { size: 0.9 });
    this.tag.position.y = 1.45;
    this.group.add(this.tag);
  }

  /** Returns true when the bug is really fixed. */
  catch(): boolean {
    this.lives--;
    if (this.lives > 0) {
      const f = frameAt(this.home);
      this.dir.copy(offsetDir(f, 4.5, 3.5));
      if (heightAt(this.dir) < WATER + 0.2) this.dir.copy(this.home);
      this.stun = 1.4;
      this.setTag("🐛 Regression (again!)");
      return false;
    }
    this.done = true;
    this.group.visible = false;
    return true;
  }

  get catchable() {
    return !this.done && this.stun <= 0;
  }

  update(dt: number, t: number, pip: THREE.Vector3, blockers: Blocker[], tags = true) {
    if (this.done) return;
    const b = this.def.behavior;
    const dist = arcDist(this.dir, pip);
    this.stun = Math.max(0, this.stun - dt);
    let speed = 0.9;
    const desired = new THREE.Vector3();
    const near = dist < 4.2;
    this.fleeing = near ? this.fleeing + dt : Math.max(0, this.fleeing - dt * 2);
    const tired = this.fleeing > 2.6; // bugs run out of breath so they're always catchable
    if (b === "circle") {
      const f = frameAt(this.home);
      const s = near ? 1.55 : 1.0;
      const target = offsetDir(f, Math.cos(t * s) * 2.3, Math.sin(t * s) * 2.3);
      tangentTo(this.dir, target, desired);
      speed = Math.min(4, arcDist(this.dir, target) * 3);
    } else if (near) {
      tangentTo(this.dir, pip, desired).negate();
      speed = tired ? 1.0 : 3.0;
      if (b === "race") {
        this.burst = (this.burst + dt) % 2.1;
        speed = this.burst < 0.75 ? (tired ? 5 : 7.5) : 0.3;
      }
      if (b === "leak") speed = tired ? 0.8 : 2.1;
    } else {
      this.heading.applyAxisAngle(this.dir, (Math.sin(t * 0.7 + this.def.id * 3) + Math.sin(t * 1.9 + this.def.id)) * dt * 0.9);
    }
    if (arcDist(this.dir, this.home) > 6.5 && b !== "circle") tangentTo(this.dir, this.home, desired);
    if (desired.lengthSq() > 0) this.heading.lerp(desired, 1 - Math.exp(-dt * 7)).normalize();
    if (b === "wobble") this.heading.applyAxisAngle(this.dir, Math.cos(t * 7) * dt * 5);
    let hop = 0;
    if (b === "hop") {
      const c = (t * 1.4) % 1;
      if (c < 0.55) {
        hop = Math.sin((c / 0.55) * PI) * 0.75;
        speed *= 1.6;
      } else speed = 0;
    }
    if (this.stun > 0) speed = 0;

    const prev = this.dir.clone();
    stepOnSphere(this.dir, this.heading, speed * dt);
    if (heightAt(this.dir) < WATER + 0.15) {
      this.dir.copy(prev);
      this.heading.applyAxisAngle(this.dir, PI * 0.62);
    }
    for (const c of blockers) {
      const d = arcDist(this.dir, c.dir);
      if (d < c.r + 0.3 && this.dir.dot(c.dir) > 0.9) {
        const away = tangentTo(c.dir, this.dir);
        const a = (c.r + 0.3) / R;
        this.dir.copy(c.dir).multiplyScalar(Math.cos(a)).addScaledVector(away, Math.sin(a)).normalize();
      }
    }
    this.heading.addScaledVector(this.dir, -this.heading.dot(this.dir)).normalize();

    const f = frameAt(this.dir, this.heading);
    this.group.position.copy(groundPoint(this.dir, hop));
    this.group.quaternion.copy(f.quat);
    if (b === "leak") this.grow = Math.min(1.65, this.grow + dt * 0.012);
    this.bodies.forEach((body, i) => {
      body.scale.setScalar((this.bodies.length === 2 ? 0.82 : 1) * this.grow);
      if (this.bodies.length === 2) {
        const a = t * 2.6 + i * PI;
        body.position.set(Math.cos(a) * 0.55, Math.abs(Math.sin(t * 9 + i)) * 0.08, Math.sin(a) * 0.55);
        body.rotation.y = -a - PI / 2 + i * 0.4;
      } else body.position.y = Math.abs(Math.sin(t * (speed > 1.5 ? 16 : 7))) * 0.05;
    });
    this.legs.forEach((l, i) => (l.rotation.y = speed > 0.1 ? Math.sin(t * (6 + speed * 5) + i * 2.1) * 0.55 : 0));
    const shy = b === "shy" && dist < 6 ? 0.22 + Math.abs(Math.sin(t * 3)) * 0.2 : 1;
    this.mats.forEach((m) => (m.opacity = shy));
    this.tag.visible = tags && dist < 9;
  }
}

function wingTexture(color: string) {
  return canvasTex(96, 128, (c) => {
    const g = c.createRadialGradient(0, 64, 5, 30, 64, 90);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.35, color);
    g.addColorStop(1, color);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 62);
    c.bezierCurveTo(20, -16, 110, -6, 88, 46);
    c.bezierCurveTo(80, 62, 40, 68, 0, 66);
    c.bezierCurveTo(46, 68, 84, 84, 66, 112);
    c.bezierCurveTo(44, 138, 10, 102, 0, 70);
    c.fill();
    c.strokeStyle = "rgba(60,30,80,0.55)";
    c.lineWidth = 5;
    c.stroke();
    c.fillStyle = "rgba(255,255,255,0.9)";
    for (const [x, y, r] of [[66, 30, 8], [74, 46, 4], [46, 100, 6]]) {
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
  });
}

export class Butterfly {
  group = new THREE.Group();
  private wings: THREE.Group[] = [];
  private follow: number;
  private seed = Math.random() * 10;
  private anchorF;

  constructor(color: string, start: THREE.Vector3, anchor: THREE.Vector3, follow = 9) {
    this.follow = follow;
    this.anchorF = frameAt(anchor);
    const mat = new THREE.MeshBasicMaterial({ map: wingTexture(color), transparent: true, side: THREE.DoubleSide, alphaTest: 0.2 });
    mat.color.setScalar(1.15);
    const geo = new THREE.PlaneGeometry(0.34, 0.46);
    geo.rotateX(PI / 2);
    geo.translate(0.17, 0, 0);
    for (const s of [1, -1]) {
      const w = new THREE.Group();
      const m = new THREE.Mesh(geo, mat);
      m.scale.x = s;
      w.add(m);
      this.wings.push(w);
      this.group.add(w);
    }
    this.group.add(new THREE.Mesh(merge([part(sphere(0.05, 8, 6), "#3b2f4a", { s: [1, 1, 3.4] })]), new THREE.MeshStandardMaterial({ vertexColors: true })));
    this.group.position.copy(start);
  }

  update(dt: number, t: number, pipPos: THREE.Vector3, pipUp: THREE.Vector3) {
    this.follow -= dt;
    const s = this.seed;
    const target = new THREE.Vector3();
    if (this.follow > 0) {
      const f = frameAt(pipUp);
      const a = t * 1.8 + s;
      target.copy(pipPos).addScaledVector(f.right, Math.cos(a) * 1.3).addScaledVector(f.fwd, Math.sin(a) * 1.3).addScaledVector(pipUp, 1.8 + Math.sin(t * 3 + s) * 0.4);
    } else {
      const d = offsetDir(this.anchorF, Math.cos(t * 0.35 + s) * 3 + Math.sin(t * 0.9 + s) * 0.8, Math.sin(t * 0.47 + s * 2) * 3);
      target.copy(d).multiplyScalar(R + Math.max(heightAt(d), WATER) + 1.25 + Math.sin(t * 1.7 + s) * 0.45);
    }
    const prev = this.group.position.clone();
    this.group.position.lerp(target, 1 - Math.exp(-dt * (this.follow > 0 ? 3.5 : 1.2)));
    const up = this.group.position.clone().normalize();
    const vel = this.group.position.clone().sub(prev);
    if (vel.lengthSq() > 1e-7) this.group.quaternion.slerp(frameAt(up, vel).quat, 1 - Math.exp(-dt * 6));
    const flap = Math.sin(t * 17 + s * 5) * 0.95 + 0.15;
    this.wings[0].rotation.z = flap;
    this.wings[1].rotation.z = -flap;
  }
}

/** Birds and a paper airplane circling the planet. */
export class Flyers {
  group = new THREE.Group();
  private birds: { g: THREE.Group; wings: THREE.Mesh[]; axis: THREE.Vector3; start: THREE.Vector3; speed: number; offset: number }[] = [];
  private plane = paperPlane();

  constructor() {
    const wing = new THREE.BufferGeometry();
    wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.12, 0.62, 0, -0.08, 0, 0, -0.14], 3));
    wing.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ color: "#fff6ee", side: THREE.DoubleSide });
    for (let flock = 0; flock < 3; flock++) {
      const axis = new THREE.Vector3(Math.sin(flock * 2.1 + 1), Math.cos(flock * 1.3) * 0.6, Math.sin(flock * 4.2)).normalize();
      const start = new THREE.Vector3(0, 1, 0).cross(axis).normalize();
      for (let i = 0; i < 5; i++) {
        const g = new THREE.Group();
        const wings = [new THREE.Mesh(wing, mat), new THREE.Mesh(wing, mat)];
        wings[1].scale.x = -1;
        g.add(...wings);
        g.scale.setScalar(0.75);
        this.group.add(g);
        this.birds.push({ g, wings, axis, start, speed: 0.07 + flock * 0.012, offset: -Math.ceil(i / 2) * 0.045 + flock * 2 });
        g.userData.side = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.035;
      }
    }
    this.plane.scale.setScalar(1.1);
    this.group.add(this.plane);
  }

  update(t: number) {
    for (const b of this.birds) {
      const a = t * b.speed + b.offset;
      const p = b.start.clone().applyAxisAngle(b.axis, a).addScaledVector(b.axis, b.g.userData.side).normalize();
      const next = b.start.clone().applyAxisAngle(b.axis, a + 0.02).addScaledVector(b.axis, b.g.userData.side).normalize();
      b.g.position.copy(p).multiplyScalar(R + 11 + Math.sin(t * 0.8 + b.offset * 30) * 0.5);
      b.g.quaternion.copy(frameAt(p, next.sub(p)).quat);
      const flap = Math.sin(t * 8 + b.offset * 90) * 0.6;
      b.wings[0].rotation.z = flap;
      b.wings[1].rotation.z = -flap;
    }
    const axis = new THREE.Vector3(0.5, 0.2, 0.84).normalize();
    const at = (tt: number) => {
      const d = new THREE.Vector3(0, 1, 0).applyAxisAngle(axis, tt * 0.11).normalize();
      return d.multiplyScalar(R + 7.5 + Math.sin(tt * 0.9) * 1.6);
    };
    const p = at(t);
    const q = at(t + 0.15);
    this.plane.position.copy(p);
    this.plane.quaternion.copy(frameAt(p.clone().normalize(), q.sub(p)).quat);
    this.plane.rotateZ(Math.sin(t * 0.7) * 0.5);
  }
}
