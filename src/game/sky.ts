// Sky, sun, moon, stars, clouds and the slow turning of the day.
import * as THREE from "three";
import { U, glows, toy, unlit } from "./materials";
import { balloon, cloudGeo } from "./models";
import { mulberry32 } from "./noise";
import { R, waterUniforms } from "./planet";

const PI = Math.PI;
const C = (h: string) => new THREE.Color(h);

interface Key {
  t: number;
  top: THREE.Color;
  mid: THREE.Color;
  hor: THREE.Color;
  bot: THREE.Color;
  sun: THREE.Color;
  sunI: number;
  sky: THREE.Color;
  ground: THREE.Color;
  hemiI: number;
  rim: THREE.Color;
  water: THREE.Color;
  night: number;
  elev: number;
  az: number;
}

const K = (t: number, top: string, mid: string, hor: string, bot: string, sun: string, sunI: number, sky: string, ground: string, hemiI: number, rim: string, water: string, night: number, elev: number, az: number): Key => ({
  t, top: C(top), mid: C(mid), hor: C(hor), bot: C(bot), sun: C(sun), sunI, sky: C(sky), ground: C(ground), hemiI, rim: C(rim), water: C(water), night, elev, az,
});

// 0 = dawn, .25 = noon, .5 = golden hour, .75 = night
const KEYS: Key[] = [
  K(0.0, "#6f7fd0", "#d9a6dc", "#ffd0b6", "#9a86c8", "#ffd4b0", 1.9, "#ecdcff", "#7a6a96", 1.45, "#ffb4a8", "#ffe4e0", 0.08, 0.45, 1.2),
  K(0.22, "#2f7ae8", "#78bdfa", "#d5f2ff", "#86bdea", "#fff4e2", 2.35, "#d6ecff", "#8fa870", 1.55, "#bfe4ff", "#ffffff", 0, 1.05, 0.7),
  K(0.34, "#3a7ee8", "#82c2fa", "#d9f2ff", "#8fbce8", "#fff1da", 2.35, "#d9eaff", "#98a46c", 1.5, "#cfe4ff", "#ffffff", 0, 0.95, 0.5),
  K(0.5, "#4b55b8", "#c985c4", "#ffbd92", "#7e6ab0", "#ffc084", 2.25, "#d9d2ff", "#86688c", 1.55, "#ffa590", "#ffe6da", 0.04, 0.56, -0.9),
  K(0.6, "#2b2c70", "#7b58a8", "#f08a8a", "#3d2c66", "#ff9a78", 1.45, "#b7a6e8", "#4a3666", 1.35, "#ff86b0", "#c9a8d8", 0.45, 0.36, -1.2),
  K(0.7, "#060a24", "#1b1d52", "#3d3782", "#120d2c", "#b3c4ff", 1.15, "#7486da", "#322860", 1.35, "#8190ff", "#7788c8", 1, 0.85, -0.6),
  K(0.88, "#070b26", "#1e2056", "#453b88", "#140e2e", "#b3c4ff", 1.1, "#7486da", "#322860", 1.35, "#8190ff", "#7788c8", 1, 0.85, 0.6),
];

export type Phase = "dawn" | "day" | "golden" | "night";
export const PHASE_TIME: Record<Phase, number> = { dawn: 0.0, day: 0.27, golden: 0.485, night: 0.76 };

export class Sky {
  group = new THREE.Group();
  sunLight: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  time = PHASE_TIME.golden;
  private target: number | null = null;
  night = 0;
  sunDir = new THREE.Vector3(0.3, 1, 0.4).normalize();
  private dome: THREE.Mesh;
  private stars: THREE.Points;
  private domeU;
  private starU = { uTime: { value: 0 }, uOpacity: { value: 0 }, uPx: { value: 1 } };
  private moon = new THREE.Group();
  private clouds: { m: THREE.Mesh; axis: THREE.Vector3; base: THREE.Vector3; speed: number; alt: number; scale: number }[] = [];
  private balloon = balloon();
  private shooting: THREE.Mesh;
  private shootT = 3;
  private shootDir = new THREE.Vector3();
  private shootVel = new THREE.Vector3();
  private cur: Key = { ...KEYS[3], top: C("#000"), mid: C("#000"), hor: C("#000"), bot: C("#000"), sun: C("#000"), sky: C("#000"), ground: C("#000"), rim: C("#000"), water: C("#000") };
  constellations = new THREE.Group();

  constructor(pixelRatio: number) {
    this.starU.uPx.value = pixelRatio;
    this.sunLight = new THREE.DirectionalLight(0xffffff, 2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const cam = this.sunLight.shadow.camera;
    cam.left = cam.bottom = -24;
    cam.right = cam.top = 24;
    cam.near = 10;
    cam.far = 130;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.05;
    this.sunLight.shadow.radius = 4;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.group.add(this.sunLight, this.sunLight.target, this.hemi);

    this.domeU = {
      uTop: { value: C("#000") }, uMid: { value: C("#000") }, uDip: { value: 0.5 }, uHor: { value: C("#000") }, uBot: { value: C("#000") },
      uSun: { value: new THREE.Vector3() }, uSunColor: { value: C("#fff") }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uRef: { value: new THREE.Vector3(1, 0, 0) },
      uNight: { value: 0 }, uTime: { value: 0 },
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(420, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: this.domeU,
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop, uMid, uHor, uBot, uSun, uSunColor, uUp, uRef;
          uniform float uNight, uTime, uDip;
          varying vec3 vDir;
          float hash(vec3 p){ p = fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
            return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
          float fbm(vec3 p){ return noise(p)*0.55 + noise(p*2.1)*0.3 + noise(p*4.3)*0.15; }
          void main(){
            vec3 d = normalize(vDir);
            // h is measured from the planet's visible horizon, not from the tangent plane
            float h = dot(d, uUp) + uDip;
            vec3 col;
            if (h > 0.0) col = mix(mix(uHor, uMid, smoothstep(0.02, 0.34, h)), uTop, smoothstep(0.26, 1.05, h));
            else col = mix(uHor, uBot, smoothstep(0.02, 0.6, -h));
            float s = max(dot(d, uSun), 0.0);
            col += uSunColor * (smoothstep(0.9990, 0.9994, s) * 2.5 + pow(s, 60.0) * 0.45 + pow(s, 6.0) * 0.16) * (1.0 - uNight * 0.85);
            vec3 local = vec3(dot(d, uRef), dot(d, uUp) * 2.6, dot(d, cross(uUp, uRef)));
            float n = fbm(local * 2.8 + vec3(uTime * 0.012, 0.0, uTime * 0.006));
            float wisps = smoothstep(0.5, 0.82, n) * (1.0 - smoothstep(0.06, 0.45, abs(h - 0.22)));
            col = mix(col, uHor * 1.15 + 0.12, wisps * 0.65 * (1.0 - uNight * 0.8));
            if (uNight > 0.01) {
              float a = fbm(d * 2.4 + vec3(uTime * 0.025, 0.0, 0.0));
              float band = smoothstep(0.55, 1.0, sin(d.x * 5.0 + d.z * 3.0 + a * 7.0 + uTime * 0.08));
              col += mix(vec3(0.05, 0.6, 0.4), vec3(0.35, 0.15, 0.7), a) * band * uNight * 0.22 * smoothstep(0.0, 0.4, h);
              float mw = exp(-pow(dot(d, normalize(vec3(0.45, 0.35, 0.82))) * 3.5, 2.0));
              col += vec3(0.28, 0.22, 0.55) * mw * fbm(d * 11.0) * uNight * 0.55;
            }
            col += (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 220.0;
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    );
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;

    const rng = mulberry32(5);
    const n = 1700;
    const pos = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize().multiplyScalar(390);
      pos.set([v.x, v.y, v.z], i * 3);
      size[i] = rng() < 0.04 ? 4.5 + rng() * 2 : 1.2 + rng() * 2;
      ph[i] = rng() * 6.28;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    sg.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    sg.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
    this.stars = new THREE.Points(sg, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.starU,
      vertexShader: `attribute float aSize; attribute float aPh; uniform float uTime, uPx; varying float vA;
        void main(){ vA = 0.65 + 0.35*sin(uTime*1.8 + aPh*3.0); gl_PointSize = aSize*uPx; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uOpacity; varying float vA;
        void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.05,d); gl_FragColor = vec4(vec3(1.0,0.96,0.9)*1.4, a*vA*uOpacity); }`,
    }));
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -9;

    // moon
    const mg = new THREE.IcosahedronGeometry(4.2, 5);
    const mp = mg.getAttribute("position") as THREE.BufferAttribute;
    const cols = new Float32Array(mp.count * 3);
    const craters = Array.from({ length: 14 }, () => ({ d: new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), r: 0.12 + rng() * 0.3 }));
    const v = new THREE.Vector3();
    for (let i = 0; i < mp.count; i++) {
      v.fromBufferAttribute(mp, i).normalize();
      let depth = 0;
      for (const c of craters) {
        const a = v.angleTo(c.d);
        if (a < c.r) depth = Math.max(depth, Math.cos((a / c.r) * PI * 0.5));
      }
      const col = C("#f3edff").lerp(C("#b9aee0"), depth);
      cols.set([col.r, col.g, col.b], i * 3);
      v.multiplyScalar(4.2 - depth * 0.35);
      mp.setXYZ(i, v.x, v.y, v.z);
    }
    mg.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    mg.computeVertexNormals();
    const moonMat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: "#a9a0e0", emissiveIntensity: 0.3, roughness: 1 });
    glows.push({ mat: moonMat, day: 0.28, night: 0.6 });
    this.moon.add(new THREE.Mesh(mg, moonMat));

    const cloudMat = toy({ vertex: true, emissive: "#ffe9ee", emissiveIntensity: 0.34, rim: 1.6 });
    glows.push({ mat: cloudMat, day: 0.34, night: 0.02 });
    for (let i = 0; i < 17; i++) {
      const m = new THREE.Mesh(cloudGeo(i), cloudMat);
      m.castShadow = true;
      const axis = new THREE.Vector3(rng() - 0.5, 1, rng() - 0.5).normalize();
      const base = new THREE.Vector3(rng() - 0.5, rng() * 2 - 1, rng() - 0.5).normalize();
      this.clouds.push({ m, axis, base, speed: 0.008 + rng() * 0.014, alt: 11 + rng() * 6, scale: 0.55 + rng() * 0.65 });
      this.group.add(m);
    }

    this.shooting = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.45, 18, 6), unlit("#dff4ff", 2.2, { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.shooting.frustumCulled = false;

    this.balloon.group.scale.setScalar(0.85);
    this.group.add(this.dome, this.stars, this.moon, this.shooting, this.balloon.group, this.constellations);
    this.sample(this.time);
  }

  /** Smoothly travel to a time of day. */
  goTo(phase: Phase | number) {
    let t = typeof phase === "number" ? phase : PHASE_TIME[phase];
    while (t <= this.time + 0.001) t += 1;
    this.target = t;
  }

  get phase(): Phase {
    const t = this.time % 1;
    if (t >= 0.64 && t < 0.95) return "night";
    if (t >= 0.95 || t < 0.12) return "dawn";
    if (t < 0.42) return "day";
    return "golden";
  }

  private sample(time: number) {
    const t = ((time % 1) + 1) % 1;
    let i = KEYS.length - 1;
    for (let k = 0; k < KEYS.length; k++) if (KEYS[k].t <= t) i = k;
    const a = KEYS[i];
    const b = KEYS[(i + 1) % KEYS.length];
    const span = ((b.t - a.t + 1) % 1) || 1;
    let f = (((t - a.t + 1) % 1) / span) || 0;
    f = f * f * (3 - 2 * f);
    const c = this.cur;
    (["top", "mid", "hor", "bot", "sun", "sky", "ground", "rim", "water"] as const).forEach((key) => c[key].copy(a[key]).lerp(b[key], f));
    c.sunI = a.sunI + (b.sunI - a.sunI) * f;
    c.hemiI = a.hemiI + (b.hemiI - a.hemiI) * f;
    c.night = a.night + (b.night - a.night) * f;
    c.elev = a.elev + (b.elev - a.elev) * f;
    c.az = a.az + (b.az - a.az) * f;
  }

  addConstellation(index: number, points: [number, number][], anchor: THREE.Vector3) {
    const up = anchor.clone();
    const east = new THREE.Vector3(0, 1, 0).cross(up).normalize();
    const north = up.clone().cross(east).normalize();
    const az = index * 2.1;
    const center = up.clone().multiplyScalar(0.62).addScaledVector(east, Math.cos(az) * 0.78).addScaledVector(north, Math.sin(az) * 0.78).normalize();
    const cx = new THREE.Vector3().crossVectors(up, center).normalize();
    const cy = new THREE.Vector3().crossVectors(center, cx).normalize();
    const pts = points.map(([x, y]) => center.clone().addScaledVector(cx, (x - 0.5) * -0.42).addScaledVector(cy, (0.5 - y) * 0.42).normalize().multiplyScalar(370));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#8fd8ff", transparent: true, opacity: 0.8, depthWrite: false }));
    line.frustumCulled = false;
    this.constellations.add(line);
    for (const p of pts.slice(0, -1)) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), unlit("#ffffff", 2.2));
      s.position.copy(p);
      this.constellations.add(s);
    }
    return center;
  }

  update(dt: number, t: number, camera: THREE.Camera, up: THREE.Vector3, sunRef: THREE.Vector3, player: THREE.Vector3, camDist: number) {
    if (this.target !== null) {
      this.time += Math.min(this.target - this.time, dt * 0.16 + (this.target - this.time) * dt * 1.4);
      if (this.target - this.time < 0.002) {
        this.time = this.target % 1;
        this.target = null;
      }
    } else this.time = (this.time + dt / 900) % 1;
    this.sample(this.time);
    const c = this.cur;
    this.night = c.night;

    const side = new THREE.Vector3().crossVectors(up, sunRef).normalize();
    this.sunDir.copy(up).multiplyScalar(Math.sin(c.elev))
      .addScaledVector(sunRef, Math.cos(c.az) * Math.cos(c.elev))
      .addScaledVector(side, Math.sin(c.az) * Math.cos(c.elev))
      .normalize();
    this.sunLight.position.copy(player).addScaledVector(this.sunDir, 65);
    this.sunLight.target.position.copy(player);
    this.sunLight.color.copy(c.sun);
    this.sunLight.intensity = c.sunI;
    this.hemi.position.copy(up);
    this.hemi.color.copy(c.sky);
    this.hemi.groundColor.copy(c.ground);
    this.hemi.intensity = c.hemiI;
    U.rim.value.copy(c.rim);
    U.rimStrength.value = 0.5 + c.night * 0.15;

    const u = this.domeU;
    u.uTop.value.copy(c.top);
    u.uMid.value.copy(c.mid);
    const ratio = Math.min(1, (R + 0.6) / camera.position.length());
    u.uDip.value = Math.min(0.72, Math.sqrt(1 - ratio * ratio)) * 0.92;
    u.uHor.value.copy(c.hor);
    u.uBot.value.copy(c.bot);
    u.uSun.value.copy(this.sunDir).addScaledVector(up, -Math.sin(c.elev) * 0.7).normalize();
    u.uSunColor.value.copy(c.sun);
    u.uUp.value.copy(up);
    u.uRef.value.copy(sunRef);
    u.uNight.value = c.night;
    u.uTime.value = t;
    this.dome.position.copy(camera.position);
    this.stars.position.copy(camera.position);
    this.constellations.position.copy(camera.position);
    this.constellations.visible = c.night > 0.25;
    this.starU.uTime.value = t;
    this.starU.uOpacity.value = Math.min(1, c.night * 1.1 + 0.05);

    waterUniforms.uTime.value = t;
    waterUniforms.uSky.value.copy(c.hor);
    waterUniforms.uSunDir.value.copy(this.sunDir);
    waterUniforms.uSunColor.value.copy(c.sun).multiplyScalar(c.sunI / 2.2);
    waterUniforms.uLight.value.copy(c.water);

    for (const g of glows) g.mat.emissiveIntensity = THREE.MathUtils.lerp(g.day, g.night, c.night);

    const ma = t * 0.012 + 1.2;
    this.moon.position.set(Math.cos(ma) * 96, 38 + Math.sin(ma * 0.7) * 14, Math.sin(ma) * 96);
    this.moon.rotation.y = t * 0.03;

    const playerUp = up;
    for (const cl of this.clouds) {
      const d = cl.base.clone().applyAxisAngle(cl.axis, t * cl.speed);
      cl.m.position.copy(d).multiplyScalar(R + cl.alt);
      cl.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      // never let a cloud hide Pip
      let fade = 1;
      if (camDist > 16) fade = THREE.MathUtils.smoothstep(d.angleTo(playerUp), 0.24, 0.55);
      cl.m.scale.setScalar(Math.max(0.001, cl.scale * fade));
    }

    const bd = new THREE.Vector3(0.75, 0.45, 0.48).normalize().applyAxisAngle(new THREE.Vector3(0.2, 1, -0.3).normalize(), t * 0.022);
    this.balloon.group.position.copy(bd).multiplyScalar(R + 12.5 + Math.sin(t * 0.5) * 0.6);
    this.balloon.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bd);
    this.balloon.burner.scale.y = 1 + Math.sin(t * 19) * 0.25;

    // shooting stars
    this.shootT -= dt;
    const mat = this.shooting.material as THREE.MeshBasicMaterial;
    if (this.shootT <= 0 && c.night > 0.6) {
      this.shootT = 3 + Math.random() * 6;
      const tangent = new THREE.Vector3().randomDirection().addScaledVector(up, -0.3).normalize();
      this.shootDir.copy(up).multiplyScalar(0.5 + Math.random() * 0.4).addScaledVector(tangent, 0.8).normalize().multiplyScalar(300);
      this.shootVel.crossVectors(this.shootDir, up).normalize().multiplyScalar(170).addScaledVector(up, -60);
      mat.opacity = 1;
    }
    if (mat.opacity > 0) {
      mat.opacity = Math.max(0, mat.opacity - dt * 0.9);
      this.shootDir.addScaledVector(this.shootVel, dt);
      this.shooting.position.copy(camera.position).add(this.shootDir);
      this.shooting.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.shootVel.clone().normalize().negate());
    }
  }
}
