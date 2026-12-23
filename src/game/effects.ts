// Sparkles, hearts, dust, code glyphs, fireflies, petals, snow, confetti and fireworks.
import * as THREE from "three";
import { canvasTex } from "./materials";
import { mulberry32 } from "./noise";
import { R, SPOTS, frameAt, heightAt, offsetDir, WATER, type Frame } from "./planet";

const PI = Math.PI;

type Tex = "dot" | "spark" | "heart" | "note" | "z" | "puff" | "{ }" | "</>" | ";" | "✓" | "=>";

interface Particle {
  s: THREE.Sprite;
  v: THREE.Vector3;
  life: number;
  max: number;
  g: number;
  size: number;
  grow: number;
  drag: number;
}

export interface EmitOpts {
  tex?: Tex;
  color?: THREE.ColorRepresentation;
  vel?: THREE.Vector3;
  life?: number;
  size?: number;
  gravity?: number;
  grow?: number;
  drag?: number;
  additive?: boolean;
  boost?: number;
}

function makeTex(kind: Tex) {
  return canvasTex(64, 64, (c) => {
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#fff";
    if (kind === "dot" || kind === "puff") {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 31);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(kind === "puff" ? 0.6 : 0.25, "rgba(255,255,255,0.75)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    } else if (kind === "spark") {
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4;
        const r = i % 2 ? 7 : 31;
        c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
      }
      c.fill();
    } else if (kind === "heart") {
      c.beginPath();
      c.moveTo(32, 56);
      c.bezierCurveTo(-8, 30, 10, 0, 32, 20);
      c.bezierCurveTo(54, 0, 72, 30, 32, 56);
      c.fill();
    } else {
      const text = kind === "note" ? "♫" : kind === "z" ? "Z" : kind;
      c.font = `900 ${text.length > 2 ? 30 : 46}px 'Nunito Variable', monospace`;
      c.lineWidth = 7;
      c.strokeStyle = "rgba(40,24,70,0.85)";
      c.strokeText(text, 32, 34);
      c.fillText(text, 32, 34);
    }
  });
}

export class Effects {
  group = new THREE.Group();
  private pool: Particle[] = [];
  private live: Particle[] = [];
  private tex = new Map<Tex, THREE.Texture>();
  private confettiMesh: THREE.InstancedMesh;
  private confettiData: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; life: number }[] = [];
  private confettiNext = 0;
  private fireworks: { pts: THREE.Points; vel: Float32Array; life: number }[] = [];
  private flyU = { uTime: { value: 0 }, uOpacity: { value: 0 }, uPx: { value: 1 } };
  private petals: THREE.InstancedMesh;
  private petalData: { x: number; z: number; y: number; s: number; ph: number }[] = [];
  private petalFrame: Frame = frameAt(SPOTS.cherry);
  private snow: THREE.Points;
  private snowFrame: Frame = frameAt(SPOTS.snow);
  private snowData: { x: number; z: number; y: number; ph: number }[] = [];
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();

  constructor(pixelRatio: number) {
    const cg = new THREE.PlaneGeometry(0.16, 0.24);
    this.confettiMesh = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 500);
    const cols = ["#ff6f91", "#ffd447", "#5ff5e0", "#8f7bff", "#ff9a4d", "#ffffff", "#7fe08a"];
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 500; i++) {
      this.confettiMesh.setColorAt(i, new THREE.Color(cols[i % cols.length]));
      this.confettiMesh.setMatrixAt(i, zero);
      this.confettiData.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), life: 0 });
    }
    this.confettiMesh.frustumCulled = false;
    this.group.add(this.confettiMesh);

    // fireflies all over the planet
    const rng = mulberry32(31);
    const n = 750;
    const pos = new Float32Array(n * 3), ph = new Float32Array(n);
    let k = 0;
    while (k < n) {
      let d = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize();
      if (k < 260) d = offsetDir(frameAt(k < 130 ? SPOTS.mushroom : SPOTS.pond), (rng() - 0.5) * 16, (rng() - 0.5) * 16);
      const h = Math.max(heightAt(d), WATER);
      d.multiplyScalar(R + h + 0.35 + rng() * 2.2);
      pos.set([d.x, d.y, d.z], k * 3);
      ph[k] = rng() * 100;
      k++;
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    fg.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
    this.flyU.uPx.value = pixelRatio;
    const flies = new THREE.Points(fg, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.flyU,
      vertexShader: `attribute float aPh; uniform float uTime, uPx; varying float vA;
        void main(){
          vec3 p = position + 0.6*vec3(sin(uTime*0.7+aPh), sin(uTime*0.9+aPh*1.7), cos(uTime*0.6+aPh*0.6));
          vec4 mv = modelViewMatrix*vec4(p,1.0);
          vA = smoothstep(-0.2, 0.9, sin(uTime*2.0+aPh*5.0));
          gl_PointSize = uPx * 110.0 / -mv.z;
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: `uniform float uOpacity; varying float vA;
        void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d);
          gl_FragColor = vec4(mix(vec3(0.9,1.0,0.35), vec3(1.0,0.9,0.5), a)*2.4, a*a*vA*uOpacity); }`,
    }));
    flies.frustumCulled = false;
    this.group.add(flies);

    const pg = new THREE.CircleGeometry(0.09, 5);
    pg.scale(1, 0.65, 1);
    const pm = new THREE.MeshStandardMaterial({ color: "#ffc2d8", emissive: "#ff9dc0", emissiveIntensity: 0.3, side: THREE.DoubleSide });
    this.petals = new THREE.InstancedMesh(pg, pm, 260);
    for (let i = 0; i < 260; i++) this.petalData.push({ x: (rng() - 0.5) * 15, z: (rng() - 0.5) * 15, y: rng() * 6, s: 0.3 + rng() * 0.5, ph: rng() * 10 });
    this.petals.frustumCulled = false;
    this.group.add(this.petals);

    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(420 * 3), 3));
    for (let i = 0; i < 420; i++) this.snowData.push({ x: (rng() - 0.5) * 19, z: (rng() - 0.5) * 19, y: rng() * 8, ph: rng() * 10 });
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ map: makeTex("dot"), size: 0.17, transparent: true, depthWrite: false, color: "#ffffff" }));
    this.snow.frustumCulled = false;
    this.group.add(this.snow);
  }

  emit(pos: THREE.Vector3, o: EmitOpts = {}) {
    if (this.live.length > 260) return;
    const p = this.pool.pop() ?? {
      s: new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })),
      v: new THREE.Vector3(), life: 0, max: 1, g: 0, size: 1, grow: 0, drag: 0,
    };
    const kind = o.tex ?? "dot";
    let t = this.tex.get(kind);
    if (!t) {
      t = makeTex(kind);
      this.tex.set(kind, t);
    }
    const m = p.s.material;
    m.map = t;
    m.color.set(o.color ?? "#ffffff").multiplyScalar(o.boost ?? 1);
    m.blending = o.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    m.opacity = 1;
    m.needsUpdate = true;
    p.s.position.copy(pos);
    p.v.copy(o.vel ?? new THREE.Vector3());
    p.life = p.max = o.life ?? 1;
    p.g = o.gravity ?? 0;
    p.size = o.size ?? 0.3;
    p.grow = o.grow ?? 0;
    p.drag = o.drag ?? 1.5;
    p.s.scale.setScalar(p.size);
    this.live.push(p);
    this.group.add(p.s);
  }

  burst(pos: THREE.Vector3, n: number, o: EmitOpts & { speed?: number; colors?: string[] }) {
    const up = pos.clone().normalize();
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection().addScaledVector(up, 0.8).normalize().multiplyScalar((o.speed ?? 3) * (0.5 + Math.random() * 0.7));
      this.emit(pos, { ...o, vel: v, color: o.colors ? o.colors[i % o.colors.length] : o.color });
    }
  }

  confetti(center: THREE.Vector3, n = 140, speed = 7) {
    const up = center.clone().normalize();
    for (let i = 0; i < n; i++) {
      const d = this.confettiData[this.confettiNext];
      this.confettiNext = (this.confettiNext + 1) % this.confettiData.length;
      d.p.copy(center);
      d.v.randomDirection().multiplyScalar(speed * 0.55).addScaledVector(up, speed * (0.5 + Math.random() * 0.7));
      d.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      d.w.randomDirection().multiplyScalar(9);
      d.life = 2.6 + Math.random() * 1.6;
    }
  }

  firework(pos: THREE.Vector3, color: THREE.ColorRepresentation) {
    const n = 170;
    const p = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      p.set([pos.x, pos.y, pos.z], i * 3);
      v.randomDirection().multiplyScalar(i < 30 ? 3 + Math.random() * 2 : 7.5 + Math.random() * 1.2);
      vel.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    let t = this.tex.get("dot");
    if (!t) {
      t = makeTex("dot");
      this.tex.set("dot", t);
    }
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: t, size: 0.85, color: new THREE.Color(color).multiplyScalar(2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false;
    this.group.add(pts);
    this.fireworks.push({ pts, vel, life: 1.9 });
  }

  update(dt: number, t: number, night: number) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.s);
        this.live.splice(i, 1);
        this.pool.push(p);
        continue;
      }
      p.v.multiplyScalar(Math.exp(-p.drag * dt));
      if (p.g) p.v.addScaledVector(p.s.position.clone().normalize(), -p.g * dt);
      p.s.position.addScaledVector(p.v, dt);
      const k = p.life / p.max;
      p.s.material.opacity = Math.min(1, k * 2.2);
      const pop = Math.min(1, (p.max - p.life) * 9);
      p.s.scale.setScalar(Math.max(0.001, (p.size + p.grow * (1 - k)) * pop));
    }

    let dirty = false;
    this.confettiData.forEach((d, i) => {
      if (d.life <= 0) return;
      dirty = true;
      d.life -= dt;
      d.v.multiplyScalar(Math.exp(-1.6 * dt)).addScaledVector(d.p.clone().normalize(), -6 * dt);
      d.p.addScaledVector(d.v, dt);
      d.r.x += d.w.x * dt;
      d.r.y += d.w.y * dt;
      d.r.z += d.w.z * dt;
      const s = d.life > 0 ? Math.min(1, d.life) : 0;
      this.m4.compose(d.p, this.q.setFromEuler(d.r), new THREE.Vector3(s, s, s));
      this.confettiMesh.setMatrixAt(i, this.m4);
    });
    if (dirty) this.confettiMesh.instanceMatrix.needsUpdate = true;

    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const f = this.fireworks[i];
      f.life -= dt;
      const attr = f.pts.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const damp = Math.exp(-2.1 * dt);
      for (let k = 0; k < arr.length; k += 3) {
        const len = Math.hypot(arr[k], arr[k + 1], arr[k + 2]) || 1;
        for (let a = 0; a < 3; a++) {
          f.vel[k + a] = f.vel[k + a] * damp - (arr[k + a] / len) * 2.4 * dt;
          arr[k + a] += f.vel[k + a] * dt;
        }
      }
      attr.needsUpdate = true;
      const mat = f.pts.material as THREE.PointsMaterial;
      mat.opacity = Math.min(1, f.life);
      if (f.life <= 0) {
        this.group.remove(f.pts);
        f.pts.geometry.dispose();
        mat.dispose();
        this.fireworks.splice(i, 1);
      }
    }

    this.flyU.uTime.value = t;
    this.flyU.uOpacity.value = THREE.MathUtils.smoothstep(night, 0.15, 0.9);

    const pf = this.petalFrame;
    this.petalData.forEach((d, i) => {
      d.y -= dt * d.s;
      if (d.y < 0) d.y = 5.5 + Math.random();
      const dir = offsetDir(pf, d.x + Math.sin(t * 0.8 + d.ph) * 0.8, d.z + Math.cos(t * 0.6 + d.ph) * 0.6);
      const p = dir.multiplyScalar(R + 0.2 + d.y);
      this.q.setFromEuler(new THREE.Euler(t * 2 * d.s + d.ph, t + d.ph, Math.sin(t + d.ph)));
      this.m4.compose(p, this.q, new THREE.Vector3(1, 1, 1));
      this.petals.setMatrixAt(i, this.m4);
    });
    this.petals.instanceMatrix.needsUpdate = true;

    const sa = this.snow.geometry.getAttribute("position") as THREE.BufferAttribute;
    this.snowData.forEach((d, i) => {
      d.y -= dt * 0.75;
      if (d.y < 0) d.y = 8;
      const dir = offsetDir(this.snowFrame, d.x + Math.sin(t + d.ph) * 0.35, d.z + Math.cos(t * 0.7 + d.ph) * 0.35);
      dir.multiplyScalar(R + 2.4 + d.y);
      sa.setXYZ(i, dir.x, dir.y, dir.z);
    });
    sa.needsUpdate = true;
  }
}
