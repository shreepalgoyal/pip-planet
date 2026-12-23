// The tiny planet: height field, painted terrain, water, and helpers for living on a sphere.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm, noise3 } from "./noise";
import type { SpotId } from "./content";

export const R = 28;
export const WATER = -0.55;

export function latLon(lat: number, lon: number) {
  const a = THREE.MathUtils.degToRad(lat);
  const o = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o));
}

export const SPOTS: Record<SpotId, THREE.Vector3> = {
  home: latLon(58, 0),
  coffee: latLon(46, -32),
  cat: latLon(58, 42),
  garden: latLon(36, 58),
  pond: latLon(12, 8),
  cherry: latLon(30, -68),
  arcade: latLon(2, -115),
  windmill: latLon(36, 132),
  observatory: latLon(-10, 80),
  launch: latLon(-24, -36),
  mushroom: latLon(-30, 150),
  snow: latLon(-72, 40),
  beach: latLon(-16, -165),
  switch: latLon(48, -150),
};

const u = (units: number) => units / R; // world units -> radians

// [center, radius(rad), height]
const bumps: [THREE.Vector3, number, number][] = [
  [SPOTS.windmill, u(11), 2.6],
  [SPOTS.observatory, u(10), 2.4],
  [SPOTS.snow, u(15), 2.8],
  [latLon(-50, -95), u(10), 1.8],
  [latLon(12, 170), u(8), 1.4],
  [latLon(70, 100), u(8), 1.2],
];
// flat building sites: [center, inner, outer, level]
const flats: [THREE.Vector3, number, number, number][] = [
  [SPOTS.home, u(6), u(9.5), 0.25],
  [SPOTS.garden, u(4.5), u(7.5), 0.2],
  [SPOTS.arcade, u(5.5), u(8.5), 0.15],
  [SPOTS.launch, u(5.5), u(8.5), 0.2],
  [SPOTS.coffee, u(2.5), u(5), 0.25],
  [SPOTS.cat, u(2), u(4.5), 0.25],
  [SPOTS.observatory, u(3.8), u(6.5), 2.0],
  [SPOTS.windmill, u(3), u(6), 2.2],
  [SPOTS.snow, u(4), u(7), 2.5],
  [SPOTS.mushroom, u(5), u(8), 0.0],
  [SPOTS.cherry, u(3), u(6), 0.2],
  [SPOTS.switch, u(2), u(4), 0.2],
];
export const POND_R = u(6.8);
const COVE = latLon(-24, -176);
// water basins: [center, radius, floor]
const basins: [THREE.Vector3, number, number][] = [
  [SPOTS.pond, POND_R, -2.5],
  [COVE, u(7), -2.3],
  [latLon(-48, 105), u(5), -1.8],
  [latLon(8, -62), u(4), -1.5],
];

const smooth = THREE.MathUtils.smoothstep;

export function heightAt(d: THREE.Vector3): number {
  let h = fbm(d.x * 2.2 + 3.1, d.y * 2.2, d.z * 2.2, 3) * 0.85 + 0.14 + noise3(d.x * 7, d.y * 7, d.z * 7) * 0.08;
  for (const [c, r, height] of bumps) {
    const dot = d.dot(c);
    if (dot < Math.cos(r)) continue;
    const a = Math.acos(Math.min(1, dot));
    h += height * (0.5 + 0.5 * Math.cos((Math.PI * a) / r));
  }
  for (const [c, inner, outer, level] of flats) {
    const dot = d.dot(c);
    if (dot < Math.cos(outer)) continue;
    const a = Math.acos(Math.min(1, dot));
    h = THREE.MathUtils.lerp(h, level, 1 - smooth(a, inner, outer));
  }
  for (const [c, r, floor] of basins) {
    const dot = d.dot(c);
    if (dot < Math.cos(r * 1.3)) continue;
    const a = Math.acos(Math.min(1, dot));
    h = THREE.MathUtils.lerp(h, floor, 1 - smooth(a, r * 0.55, r * 1.3));
  }
  return h;
}

export function arcDist(a: THREE.Vector3, b: THREE.Vector3) {
  return Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1)) * R;
}

export interface Frame {
  up: THREE.Vector3;
  right: THREE.Vector3;
  fwd: THREE.Vector3;
  quat: THREE.Quaternion;
}

export function frameAt(dir: THREE.Vector3, toward: THREE.Vector3 = new THREE.Vector3(0, 1, 0)): Frame {
  const up = dir.clone().normalize();
  const fwd = toward.clone().addScaledVector(up, -toward.dot(up));
  if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1).addScaledVector(up, -up.z);
  fwd.normalize();
  const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd));
  return { up, right, fwd, quat };
}

/** Move `x` units right and `z` units forward from the frame's origin along the sphere. */
export function offsetDir(f: Frame, x: number, z: number): THREE.Vector3 {
  const t = new THREE.Vector3().addScaledVector(f.right, x).addScaledVector(f.fwd, z);
  const len = t.length();
  if (len < 1e-6) return f.up.clone();
  t.divideScalar(len);
  const a = len / R;
  return f.up.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a)).normalize();
}

export function groundPoint(dir: THREE.Vector3, lift = 0) {
  return dir.clone().multiplyScalar(R + heightAt(dir) + lift);
}

export function place(obj: THREE.Object3D, dir: THREE.Vector3, toward?: THREE.Vector3, lift = 0, spin = 0) {
  const f = frameAt(dir, toward);
  obj.position.copy(groundPoint(dir, lift));
  obj.quaternion.copy(f.quat);
  if (spin) obj.rotateY(spin);
  return f;
}

/** A decal that hugs the terrain (plazas, soil, launch pad). */
export function surfaceDisc(center: THREE.Vector3, toward: THREE.Vector3, radius: number, material: THREE.Material, lift = 0.05) {
  const f = frameAt(center, toward);
  const rings = 14, segs = 64;
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let k = 0; k <= rings; k++) {
    for (let s = 0; s <= segs; s++) {
      const r = (radius * k) / rings;
      const a = (s / segs) * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const d = offsetDir(f, x, z);
      const p = groundPoint(d, lift);
      pos.push(p.x, p.y, p.z);
      nor.push(d.x, d.y, d.z);
      uv.push(0.5 + x / (2 * radius), 0.5 - z / (2 * radius));
    }
  }
  for (let k = 0; k < rings; k++) {
    for (let s = 0; s < segs; s++) {
      const a = k * (segs + 1) + s;
      const b = a + segs + 1;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}

// ---------- paths ----------
const links: [SpotId, SpotId][] = [
  ["home", "coffee"], ["home", "cat"], ["cat", "garden"], ["home", "pond"], ["coffee", "cherry"],
  ["cherry", "arcade"], ["garden", "windmill"], ["garden", "observatory"], ["pond", "launch"],
  ["arcade", "beach"], ["windmill", "switch"], ["observatory", "mushroom"], ["launch", "snow"],
  ["mushroom", "snow"], ["beach", "mushroom"],
];
const arcs = links.map(([a, b]) => {
  const A = SPOTS[a], B = SPOTS[b];
  return { A, B, n: new THREE.Vector3().crossVectors(A, B).normalize(), total: A.angleTo(B) };
});
const tmpW = new THREE.Vector3();
const tmpP = new THREE.Vector3();

export function pathDistance(d: THREE.Vector3) {
  const wob = noise3(d.x * 9, d.y * 9, d.z * 9) * 0.028;
  tmpW.set(d.x + wob, d.y - wob * 0.6, d.z + wob * 0.4).normalize();
  let best = 10;
  for (const arc of arcs) {
    const s = tmpW.dot(arc.n);
    if (Math.abs(s) > 0.08) continue;
    tmpP.copy(tmpW).addScaledVector(arc.n, -s).normalize();
    if (arc.A.angleTo(tmpP) + arc.B.angleTo(tmpP) <= arc.total + 0.002) best = Math.min(best, Math.abs(Math.asin(s)));
  }
  return best;
}

// ---------- geometry ----------
function cubeSphere(N: number): THREE.BufferGeometry {
  const faces: [number[], number[], number[]][] = [
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  ];
  const pos = new Float32Array(6 * (N + 1) * (N + 1) * 3);
  const idx: number[] = [];
  let v = 0;
  const p = new THREE.Vector3();
  for (const [n, a, b] of faces) {
    const start = v / 3;
    for (let j = 0; j <= N; j++) {
      const q = Math.tan(((j / N) * 2 - 1) * Math.PI * 0.25);
      for (let i = 0; i <= N; i++) {
        const s = Math.tan(((i / N) * 2 - 1) * Math.PI * 0.25);
        p.set(n[0] + a[0] * s + b[0] * q, n[1] + a[1] * s + b[1] * q, n[2] + a[2] * s + b[2] * q).normalize();
        pos[v++] = p.x;
        pos[v++] = p.y;
        pos[v++] = p.z;
      }
    }
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const v00 = start + j * (N + 1) + i;
        const v10 = v00 + 1;
        const v01 = v00 + N + 1;
        const v11 = v01 + 1;
        idx.push(v00, v10, v11, v00, v11, v01);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

const C = (hex: string) => new THREE.Color(hex);
const PAL = {
  grassA: C("#62c26e"), grassB: C("#9ddc72"), grassC: C("#cbe578"), deep: C("#48aa7c"),
  cherry: C("#c5d98a"), petal: C("#f7b6c9"),
  mushA: C("#5ea99b"), mushB: C("#8a7fc4"),
  sand: C("#f5dca2"), seabed: C("#63b9a2"), abyss: C("#356a8e"),
  snowA: C("#f7f9ff"), snowB: C("#cfdcf5"),
  path: C("#ead6a8"), pathB: C("#d8bf90"),
  wheat: C("#ead06b"), dusk: C("#8b70bd"), ridge: C("#7fb8a0"), rock: C("#b5a193"),
};

export function zoneWeight(d: THREE.Vector3, spot: THREE.Vector3, inner: number, outer: number) {
  const dot = d.dot(spot);
  if (dot < Math.cos(outer / R)) return 0;
  return 1 - smooth(Math.acos(Math.min(1, dot)) * R, inner, outer);
}

function paint(d: THREE.Vector3, h: number, out: THREE.Color) {
  const n1 = noise3(d.x * 5, d.y * 5, d.z * 5);
  const n2 = noise3(d.x * 12 + 7, d.y * 12, d.z * 12);
  const n3 = noise3(d.x * 34, d.y * 34 + 3, d.z * 34);
  out.copy(PAL.grassA).lerp(PAL.grassB, smooth(n1, -0.45, 0.45));
  out.lerp(PAL.deep, smooth(-n2, 0.15, 0.7) * 0.7);
  out.lerp(PAL.grassC, smooth(n2, 0.3, 0.8) * 0.85);

  let w = zoneWeight(d, SPOTS.cherry, 6, 11);
  if (w > 0) {
    out.lerp(PAL.cherry, w);
    if (n3 > 0.42) out.lerp(PAL.petal, w);
  }
  w = zoneWeight(d, SPOTS.mushroom, 6, 12);
  if (w > 0) out.lerp(n1 > 0 ? PAL.mushA : PAL.mushB, w * 0.92);
  w = zoneWeight(d, SPOTS.arcade, 6, 11);
  if (w > 0) out.lerp(PAL.dusk, w * 0.85);
  w = zoneWeight(d, SPOTS.windmill, 4, 10);
  if (w > 0) out.lerp(PAL.wheat, w * smooth(n2 + n1 * 0.5, -0.3, 0.3));
  w = zoneWeight(d, SPOTS.observatory, 5, 10);
  if (w > 0) out.lerp(PAL.ridge, w * 0.7);
  if (h > 2.4) out.lerp(PAL.rock, smooth(h, 2.4, 3.2) * 0.5);

  const snow = zoneWeight(d, SPOTS.snow, 9 + n2 * 2, 13 + n2 * 2);
  if (snow > 0) out.lerp(n1 > 0.15 ? PAL.snowB : PAL.snowA, snow);

  if (h < WATER + 0.5) out.lerp(PAL.sand, 1 - smooth(h, WATER + 0.18, WATER + 0.5));
  if (h < WATER - 0.15) {
    out.lerp(PAL.seabed, smooth(-h, -WATER + 0.15, -WATER + 0.6));
    out.lerp(PAL.abyss, smooth(-h, 1.2, 2.4));
  }
  if (h > WATER + 0.12) {
    const pd = pathDistance(d);
    const t = 1 - smooth(pd, 0.014, 0.026);
    if (t > 0) out.lerp(snow > 0.5 ? PAL.snowB : n3 > 0.25 ? PAL.pathB : PAL.path, t * 0.96);
  }
  const jitter = 1 + n3 * 0.045;
  out.r *= jitter;
  out.g *= jitter;
  out.b *= jitter;
}

export function buildTerrain(material: THREE.Material): THREE.Mesh {
  const base = cubeSphere(110);
  const pos = base.getAttribute("position") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const d = new THREE.Vector3();
  const col = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    const h = heightAt(d);
    paint(d, h, col);
    colors.set([col.r, col.g, col.b], i * 3);
    d.multiplyScalar(R + h);
    pos.setXYZ(i, d.x, d.y, d.z);
  }
  base.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const geo = mergeVertices(base);
  geo.computeVertexNormals();
  base.dispose();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.name = "terrain";
  return mesh;
}

export const waterUniforms = {
  uTime: { value: 0 },
  uShallow: { value: new THREE.Color("#63e0d2") },
  uDeep: { value: new THREE.Color("#2a6fb8") },
  uFoam: { value: new THREE.Color("#ffffff") },
  uSky: { value: new THREE.Color("#ffc9b0") },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunColor: { value: new THREE.Color("#ffd2a0") },
  uLight: { value: new THREE.Color(1, 1, 1) },
};

export function buildWater(): THREE.Mesh {
  const g = cubeSphere(90);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const depth = new Float32Array(pos.count);
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    depth[i] = WATER - heightAt(d);
    d.multiplyScalar(R + WATER);
    pos.setXYZ(i, d.x, d.y, d.z);
  }
  g.setAttribute("aDepth", new THREE.BufferAttribute(depth, 1));
  // drop triangles that are fully buried under land
  const index = g.getIndex()!;
  const keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    if (Math.max(depth[a], depth[b], depth[c]) > -0.3) keep.push(a, b, c);
  }
  g.setIndex(keep);
  const mat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      attribute float aDepth;
      uniform float uTime;
      varying float vDepth;
      varying vec3 vWorld;
      void main() {
        vDepth = aDepth;
        vec3 dir = normalize(position);
        float w = sin(dir.x * 44.0 + uTime * 1.3) * sin(dir.z * 39.0 + uTime * 1.1) + 0.6 * sin(dir.y * 57.0 - uTime * 1.7);
        vec3 p = position + dir * w * 0.035 * clamp(aDepth * 2.0, 0.0, 1.0);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uShallow, uDeep, uFoam, uSky, uSunDir, uSunColor, uLight;
      varying float vDepth;
      varying vec3 vWorld;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main() {
        if (vDepth < -0.1) discard;
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 q = vWorld * 1.3;
        vec3 ripple = vec3(noise(q + uTime * 0.7), noise(q.zxy - uTime * 0.6 + 7.3), noise(q.yzx + uTime * 0.5 + 3.1)) - 0.5;
        vec3 N = normalize(normalize(vWorld) + 0.22 * ripple);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 col = mix(uShallow, uDeep, smoothstep(0.1, 1.8, vDepth));
        col = mix(col, uSky, fres * 0.7);
        float n = noise(vWorld * 1.8 + uTime * 0.35);
        float foam = 1.0 - smoothstep(0.02, 0.2, vDepth - n * 0.1);
        float ring = smoothstep(0.86, 0.98, sin(vDepth * 17.0 - uTime * 1.6 + n * 3.0)) * (1.0 - smoothstep(0.15, 0.75, vDepth));
        col = mix(col, uFoam, clamp(foam + ring * 0.55, 0.0, 1.0));
        col *= uLight;
        vec3 H = normalize(uSunDir + V);
        col += uSunColor * pow(max(dot(N, H), 0.0), 220.0) * 1.4 * uLight.r;
        float tw = smoothstep(0.84, 0.92, noise(vWorld * 5.0 + vec3(uTime * 1.3)));
        col += uSunColor * tw * 0.35 * uLight.r;
        float alpha = max(mix(0.72, 0.94, smoothstep(0.0, 1.2, vDepth)), foam);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.renderOrder = 1;
  return mesh;
}
