// Pip — the tiny coding agent. Screen face, headphones, floppy backpack and a very brave scarf.
import * as THREE from "three";
import { canvasTex, cone, cyl, glow, mesh, part, prop, rbox, redraw, roundRect, sphere, torus, unlit } from "./materials";

export type Face = "idle" | "happy" | "surprised" | "sleep" | "love" | "star" | "think" | "wink" | "dizzy" | "focus";
export type Activity = "none" | "sleep" | "code" | "fish" | "sit" | "sip";

export interface PipMotion {
  speed: number;
  airborne: boolean;
  swimming: boolean;
  activity: Activity;
  boost: boolean;
}

const PI = Math.PI;
const SKIN = "#fff4e4";
const CORAL = "#ff7a68";
const INK = "#3f3566";

export class Pip {
  root = new THREE.Group();
  private body = new THREE.Group();
  private head = new THREE.Group();
  private antenna = new THREE.Group();
  private legL: THREE.Group;
  private legR: THREE.Group;
  private armL: THREE.Group;
  private armR: THREE.Group;
  private scarf = new THREE.Group();
  private ring = new THREE.Group();
  private laptop = new THREE.Group();
  private rod = new THREE.Group();
  private cup = new THREE.Group();
  private shadow: THREE.Mesh;
  private faceTex: THREE.CanvasTexture;
  private faceKey = "";
  private tempFace: Face | null = null;
  private tempT = 0;
  private blinkT = 2;
  private lookX = 0;
  private phase = 0;
  private antX = 0;
  private antV = 0;
  private prevSpeed = 0;
  private spinT = 0;
  private squash = 0;
  private wasAir = false;
  private joint = { legL: 0, legR: 0, armL: 0, armR: 0, armLz: 0.22, armRz: -0.22, y: 0, lean: 0, headX: 0, headZ: 0, headY: 0 };
  antennaBall: THREE.Mesh;

  constructor() {
    const leg = (s: number) => {
      const g = new THREE.Group();
      g.position.set(s * 0.16, 0.42, 0);
      g.add(prop([
        part(new THREE.CapsuleGeometry(0.085, 0.14, 4, 10), INK, { p: [0, -0.14, 0] }),
        part(rbox(0.24, 0.15, 0.34, 0.07), CORAL, { p: [0, -0.33, 0.05] }),
        part(rbox(0.25, 0.05, 0.35, 0.02), "#fff4e4", { p: [0, -0.39, 0.05] }),
      ]));
      return g;
    };
    this.legL = leg(1);
    this.legR = leg(-1);

    const arm = (s: number) => {
      const g = new THREE.Group();
      g.position.set(s * 0.34, 0.94, 0);
      g.add(prop([
        part(new THREE.CapsuleGeometry(0.068, 0.18, 4, 10), SKIN, { p: [0, -0.15, 0] }),
        part(sphere(0.1), CORAL, { p: [0, -0.32, 0] }),
      ]));
      return g;
    };
    this.armL = arm(1);
    this.armR = arm(-1);

    this.body.add(prop([
      part(new THREE.CapsuleGeometry(0.31, 0.2, 8, 22), SKIN, { p: [0, 0.72, 0], s: [1.04, 1, 0.92] }),
      part(torus(0.31, 0.032, 6, 28), "#3cc7b7", { p: [0, 0.56, 0], r: [PI / 2, 0, 0], s: [1.02, 0.91, 1] }),
      part(rbox(0.46, 0.48, 0.2, 0.09), CORAL, { p: [0, 0.76, -0.34] }),
      part(rbox(0.32, 0.2, 0.08, 0.04), "#ffd166", { p: [0, 0.67, -0.45] }),
      part(rbox(0.19, 0.2, 0.035, 0.015), "#4a67e8", { p: [0.08, 1.03, -0.4], r: [0, 0, -0.15] }),
      part(rbox(0.1, 0.07, 0.04, 0.008), "#e8e8f2", { p: [0.09, 1.09, -0.4], r: [0, 0, -0.15] }),
      part(rbox(0.3, 0.24, 0.05, 0.05), INK, { p: [0, 0.79, 0.27] }),
    ]));
    const chest = canvasTex(96, 72, (c) => {
      c.fillStyle = "#1d1840";
      c.fillRect(0, 0, 96, 72);
      c.fillStyle = "#8dffca";
      c.font = "46px 'VT323', monospace";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("</>", 48, 38);
    });
    const chestM = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.17), unlit("#ffffff", 1.4, { map: chest }));
    chestM.position.set(0, 0.79, 0.298);
    this.body.add(chestM);

    this.scarf.position.set(0, 1.05, -0.24);
    this.scarf.add(prop([
      part(rbox(0.16, 0.05, 0.46, 0.02), "#ff5468", { p: [0.07, 0, -0.22], r: [0, -0.15, 0] }),
      part(rbox(0.14, 0.045, 0.36, 0.02), "#ff7b84", { p: [-0.09, -0.02, -0.17], r: [0, 0.22, 0] }),
    ]));
    this.body.add(this.scarf);
    this.body.add(prop([part(torus(0.235, 0.078, 10, 28), "#ff5468", { p: [0, 1.08, 0], r: [PI / 2, 0, 0], s: [1.05, 0.95, 1] })]));

    // head
    this.head.position.y = 1.47;
    this.head.add(prop([
      part(rbox(0.92, 0.74, 0.76, 0.27, 5), SKIN),
      part(torus(0.5, 0.045, 8, 36, PI), INK, { p: [0, 0.02, -0.02] }),
      part(cyl(0.18, 0.18, 0.14, 24), CORAL, { p: [0.49, 0.0, -0.02], r: [0, 0, PI / 2] }),
      part(cyl(0.18, 0.18, 0.14, 24), CORAL, { p: [-0.49, 0.0, -0.02], r: [0, 0, PI / 2] }),
      part(cyl(0.1, 0.1, 0.17, 20), INK, { p: [0.5, 0.0, -0.02], r: [0, 0, PI / 2] }),
      part(cyl(0.1, 0.1, 0.17, 20), INK, { p: [-0.5, 0.0, -0.02], r: [0, 0, PI / 2] }),
    ]));
    this.faceTex = canvasTex(256, 180, () => {});
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.52), unlit("#ffffff", 1.3, { map: this.faceTex, transparent: true }));
    face.position.set(0, -0.005, 0.384);
    this.head.add(face);
    this.antenna.position.set(0, 0.36, -0.06);
    this.antenna.add(prop([part(cyl(0.018, 0.026, 0.3, 8), INK, { p: [0, 0.15, 0] })]));
    this.antennaBall = mesh(sphere(0.09, 16, 12), glow("#69f3ff", 1.8, 2.8), false, false);
    this.antennaBall.position.y = 0.34;
    this.antenna.add(this.antennaBall);
    this.head.add(this.antenna);
    this.body.add(this.head, this.armL, this.armR);

    // duck float
    this.ring.add(prop([
      part(torus(0.47, 0.17, 12, 32), "#ffd93b", { r: [PI / 2, 0, 0] }),
      part(sphere(0.17), "#ffdf4d", { p: [0, 0.18, 0.55] }),
      part(sphere(0.08), "#ff9736", { p: [0, 0.15, 0.73], s: [1.2, 0.5, 1] }),
      part(sphere(0.028), "#2b2140", { p: [-0.08, 0.23, 0.7] }),
      part(sphere(0.028), "#2b2140", { p: [0.08, 0.23, 0.7] }),
    ]));
    this.ring.position.y = 0.58;
    this.ring.visible = false;

    // laptop
    this.laptop.add(prop([
      part(rbox(0.56, 0.045, 0.36, 0.02), "#cfc9e6"),
      part(rbox(0.56, 0.36, 0.035, 0.02), "#cfc9e6", { p: [0, 0.19, 0.2], r: [0.22, 0, 0] }),
      part(sphere(0.05), CORAL, { p: [0, 0.2, 0.225], s: [1, 1, 0.3] }),
    ]));
    const code = canvasTex(128, 80, (c) => {
      c.fillStyle = "#171233";
      c.fillRect(0, 0, 128, 80);
      const cols = ["#8dffca", "#ff9ad5", "#ffe066", "#7fd8ff"];
      for (let i = 0; i < 8; i++) {
        c.fillStyle = cols[i % 4];
        c.fillRect(8 + (i % 3) * 8, 7 + i * 9, 30 + ((i * 37) % 70), 4);
      }
    });
    const ls = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), unlit("#ffffff", 1.3, { map: code }));
    ls.position.set(0, 0.19, 0.178);
    ls.rotation.set(-0.22, PI, 0);
    this.laptop.add(ls);
    this.laptop.position.set(0, 0.36, 0.55);
    this.laptop.visible = false;

    // fishing rod
    this.rod.add(prop([
      part(cyl(0.012, 0.028, 1.9, 6), "#a8704c", { p: [0, 0.55, 0.7], r: [0.9, 0, 0] }),
      part(cyl(0.004, 0.004, 1.5, 3), "#ffffff", { p: [0, 0.38, 1.45] }),
      part(sphere(0.07), "#ff4f5e", { p: [0, -0.4, 1.45] }),
      part(sphere(0.055), "#ffffff", { p: [0, -0.34, 1.45] }),
    ]));
    this.rod.position.set(-0.3, 0.6, 0.2);
    this.rod.visible = false;

    this.cup.add(prop([
      part(cyl(0.11, 0.085, 0.19, 14), "#fff8ea"),
      part(torus(0.055, 0.018, 6, 12), "#fff8ea", { p: [-0.12, 0, 0] }),
      part(cyl(0.095, 0.095, 0.01, 14), "#6b3d2a", { p: [0, 0.096, 0] }),
      part(cone(0.03, 0.05, 6), CORAL, { p: [0, 0, 0.1], r: [PI / 2, 0, 0] }),
    ]));
    this.cup.position.set(0, -0.34, 0.1);
    this.cup.rotation.x = 1.6;
    this.cup.visible = false;
    this.armR.add(this.cup);

    const blob = canvasTex(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 4, 32, 32, 31);
      g.addColorStop(0, "rgba(30,18,50,0.55)");
      g.addColorStop(1, "rgba(30,18,50,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -PI / 2;
    this.shadow.position.y = 0.04;

    this.body.add(this.legL, this.legR, this.ring, this.laptop, this.rod);
    this.root.add(this.body, this.shadow);
    this.drawFace("idle", false);
  }

  face(f: Face, seconds = 1.6) {
    this.tempFace = f;
    this.tempT = seconds;
  }

  spin() {
    this.spinT = 0.75;
  }

  headWorld(out: THREE.Vector3) {
    return this.root.localToWorld(out.set(0, 2.3 + this.joint.y, 0));
  }

  update(dt: number, t: number, m: PipMotion, groundGap: number) {
    const moving = m.speed > 0.4;
    const walk = moving && !m.airborne && !m.swimming;
    this.phase += dt * Math.min(m.speed, 11) * 1.95;
    const sw = walk ? Math.sin(this.phase) : 0;
    const g = { legL: sw * 0.8, legR: -sw * 0.8, armL: -sw * 0.75, armR: sw * 0.75, armLz: 0.22, armRz: -0.22, y: 0, lean: 0, headX: 0, headZ: 0, headY: 0 };
    g.y = walk ? Math.abs(Math.cos(this.phase)) * 0.1 : Math.sin(t * 2.3) * 0.014;
    g.lean = walk ? Math.min(0.2, m.speed * 0.022) : 0;
    g.headZ = walk ? Math.sin(this.phase) * 0.045 : 0;
    if (!moving && m.activity === "none") {
      g.headY = Math.sin(t * 0.55) * Math.max(0, Math.sin(t * 0.21)) * 0.75;
      g.headZ = Math.sin(t * 0.8) * 0.04;
    }
    if (m.airborne) Object.assign(g, { legL: -0.6, legR: 0.35, armLz: 2.5, armRz: -2.5, armL: -0.2, armR: -0.2 });
    if (m.swimming) Object.assign(g, { legL: Math.sin(t * 7) * 0.5, legR: -Math.sin(t * 7) * 0.5, armLz: 1.25 + Math.sin(t * 4) * 0.25, armRz: -1.25 - Math.sin(t * 4) * 0.25, armL: 0, armR: 0 });
    const act = moving || m.airborne ? "none" : m.activity;
    if (act === "sleep") Object.assign(g, { legL: -1.45, legR: -1.45, armL: -0.55, armR: -0.55, y: -0.25 + Math.sin(t * 1.6) * 0.018, headX: 0.22, headZ: 0.2, headY: 0 });
    if (act === "sit") Object.assign(g, { legL: -1.45, legR: -1.45, armL: -0.45, armR: -0.45, y: -0.24, headX: -0.06, headY: Math.sin(t * 0.5) * 0.4 });
    if (act === "fish") Object.assign(g, { legL: -1.45, legR: -1.4, armL: -0.9, armR: -1.05, y: -0.24, headX: 0.08, headY: 0 });
    if (act === "code") Object.assign(g, { legL: -1.5, legR: -1.5, armL: -1.1 + Math.sin(t * 23) * 0.11, armR: -1.1 + Math.cos(t * 19) * 0.11, armLz: 0.08, armRz: -0.08, y: -0.24, headX: 0.2, headY: Math.sin(t * 0.7) * 0.12 });
    if (act === "sip") Object.assign(g, { armR: -2.05, armRz: 0.15, headX: -0.14 });

    const k = 1 - Math.exp(-dt * 16);
    const j = this.joint;
    for (const key in g) {
      const n = key as keyof typeof g;
      j[n] += (g[n] - j[n]) * k;
    }
    this.legL.rotation.x = j.legL;
    this.legR.rotation.x = j.legR;
    this.armL.rotation.set(j.armL, 0, j.armLz);
    this.armR.rotation.set(j.armR, 0, j.armRz);
    this.head.rotation.set(j.headX, j.headY, j.headZ);

    this.squash = Math.max(0, this.squash - dt * 4.5);
    if (this.wasAir && !m.airborne) this.squash = 1;
    this.wasAir = m.airborne;
    const sq = Math.sin(this.squash * PI) * 0.18;
    const stretch = m.airborne ? 0.07 : 0;
    this.body.scale.set(1 + sq - stretch * 0.5, 1 - sq + stretch, 1 + sq - stretch * 0.5);
    this.body.position.y = j.y;
    this.body.rotation.x = j.lean;

    this.spinT = Math.max(0, this.spinT - dt);
    if (this.spinT > 0) {
      const x = 1 - this.spinT / 0.75;
      this.body.rotation.y = x * x * (3 - 2 * x) * PI * 2;
      this.body.position.y += Math.sin(x * PI) * 0.55;
    } else this.body.rotation.y = 0;

    // antenna spring
    const accel = (m.speed - this.prevSpeed) / Math.max(dt, 0.001);
    this.prevSpeed = m.speed;
    const jitter = m.boost ? Math.sin(t * 47) * 14 : 0;
    this.antV += (-this.antX * 130 - this.antV * 7 - THREE.MathUtils.clamp(accel, -40, 40) * 0.35 + (walk ? Math.sin(this.phase * 2) * 7 : 0) + jitter) * dt;
    this.antX = THREE.MathUtils.clamp(this.antX + this.antV * dt, -0.8, 0.8);
    this.antenna.rotation.set(this.antX, 0, Math.sin(t * 2.6) * 0.06);

    this.scarf.rotation.x = moving ? -0.05 + Math.sin(t * 15) * 0.16 : -1.15 + Math.sin(t * 2) * 0.05;
    this.scarf.rotation.y = Math.sin(t * (moving ? 9 : 1.4)) * 0.12;
    this.ring.visible = m.swimming;
    this.laptop.visible = act === "code";
    this.rod.visible = act === "fish";
    this.cup.visible = act === "sip";
    this.shadow.visible = !m.swimming;
    this.shadow.position.y = 0.05 - groundGap;
    this.shadow.scale.setScalar(Math.max(0.45, 1 - groundGap * 0.18));

    // face
    this.blinkT -= dt;
    if (this.blinkT < -0.13) this.blinkT = 2 + Math.random() * 3.5;
    if (this.tempT > 0) this.tempT -= dt;
    else this.tempFace = null;
    const base: Face = act === "sleep" ? "sleep" : act === "code" ? "focus" : act === "sip" ? "happy" : act === "fish" ? "think" : m.airborne ? "happy" : "idle";
    const f = this.tempFace ?? base;
    this.lookX += ((moving ? 0 : THREE.MathUtils.clamp(j.headY, -0.5, 0.5)) - this.lookX) * k;
    this.drawFace(f, this.blinkT < 0 && (f === "idle" || f === "think" || f === "focus"));
  }

  private drawFace(f: Face, blink: boolean) {
    const look = Math.round(this.lookX * 10) / 10;
    const key = `${f}|${blink}|${look}`;
    if (key === this.faceKey) return;
    this.faceKey = key;
    redraw(this.faceTex, (c) => {
      c.clearRect(0, 0, 256, 180);
      const g = c.createLinearGradient(0, 0, 0, 180);
      g.addColorStop(0, "#171236");
      g.addColorStop(1, "#2c2159");
      c.fillStyle = g;
      roundRect(c, 3, 3, 250, 174, 66);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.08)";
      roundRect(c, 30, 14, 80, 22, 11);
      c.fill();
      const L = 78 + look * 26, Rx = 178 + look * 26, Y = 80;
      c.shadowColor = "#3df0ff";
      c.shadowBlur = 18;
      c.lineWidth = 12;
      c.lineCap = "round";
      c.lineJoin = "round";
      const cyan = "#a8fbff";
      c.fillStyle = c.strokeStyle = cyan;
      const oval = (x: number, y: number, w: number, h: number) => {
        c.fillStyle = cyan;
        c.beginPath();
        c.ellipse(x, y, w, h, 0, 0, PI * 2);
        c.fill();
        if (h > 12) {
          c.fillStyle = "#ffffff";
          c.beginPath();
          c.arc(x - w * 0.3, y - h * 0.4, w * 0.28, 0, PI * 2);
          c.fill();
        }
      };
      const happy = (x: number) => {
        c.beginPath();
        c.arc(x, Y + 12, 23, PI * 1.12, PI * 1.88);
        c.stroke();
      };
      const heart = (x: number) => {
        c.fillStyle = "#ff8fbb";
        c.shadowColor = "#ff4f9a";
        c.beginPath();
        c.moveTo(x, Y + 24);
        c.bezierCurveTo(x - 40, Y - 2, x - 20, Y - 34, x, Y - 12);
        c.bezierCurveTo(x + 20, Y - 34, x + 40, Y - 2, x, Y + 24);
        c.fill();
      };
      const star = (x: number) => {
        c.fillStyle = "#ffe56b";
        c.shadowColor = "#ffb300";
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -PI / 2 + (i * PI) / 5;
          const r = i % 2 ? 11 : 27;
          c.lineTo(x + Math.cos(a) * r, Y + Math.sin(a) * r);
        }
        c.fill();
      };
      for (const x of [L, Rx]) {
        if (blink) oval(x, Y + 4, 17, 4);
        else if (f === "idle") oval(x, Y, 16, 25);
        else if (f === "happy") happy(x);
        else if (f === "surprised") oval(x, Y, 23, 25);
        else if (f === "sleep") {
          c.beginPath();
          c.arc(x, Y - 10, 21, PI * 0.2, PI * 0.8);
          c.stroke();
        } else if (f === "love") heart(x);
        else if (f === "star") star(x);
        else if (f === "think") oval(x + 8, Y - 10, 14, 20);
        else if (f === "focus") oval(x, Y + 4, 17, 13);
        else if (f === "wink") {
          if (x === L) oval(x, Y, 16, 25);
          else happy(x);
        } else if (f === "dizzy") {
          c.beginPath();
          c.moveTo(x - 17, Y - 17);
          c.lineTo(x + 17, Y + 17);
          c.moveTo(x + 17, Y - 17);
          c.lineTo(x - 17, Y + 17);
          c.stroke();
        }
      }
      c.shadowColor = "#3df0ff";
      c.strokeStyle = c.fillStyle = cyan;
      c.lineWidth = 8;
      const mx = 128 + look * 30;
      c.beginPath();
      if (f === "surprised" || f === "dizzy") c.ellipse(mx, 132, 11, 13, 0, 0, PI * 2);
      else if (f === "sleep") c.ellipse(mx, 130, 7, 7, 0, 0, PI * 2);
      else if (f === "happy" || f === "love" || f === "star" || f === "wink") {
        c.arc(mx, 118, 22, 0.12 * PI, 0.88 * PI);
        c.closePath();
        c.fill();
      } else if (f === "focus" || f === "think") {
        c.moveTo(mx - 11, 132);
        c.lineTo(mx + 11, 132);
      } else c.arc(mx, 117, 17, 0.2 * PI, 0.8 * PI);
      c.stroke();
      c.shadowBlur = 0;
      c.fillStyle = "rgba(255,110,160,0.55)";
      for (const x of [42 + look * 18, 214 + look * 18]) {
        c.beginPath();
        c.ellipse(x, 122, 19, 10, 0, 0, PI * 2);
        c.fill();
      }
      c.fillStyle = "rgba(10,6,30,0.18)";
      for (let y = 6; y < 176; y += 5) c.fillRect(8, y, 240, 1.4);
    });
  }
}
