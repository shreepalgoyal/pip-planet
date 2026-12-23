// Every object in the world, built from code — no downloads, all charm.
import * as THREE from "three";
import {
  MAT, box, canvasTex, cone, cyl, glow, ico, merge, mesh, part, prop, rbox, roundRect, sphere, torus, unlit,
} from "./materials";
import { mulberry32 } from "./noise";

const PI = Math.PI;

// ---------------- vegetation (instanced) ----------------
export type TreeKind = "round" | "pine" | "cherry" | "autumn" | "snowpine" | "palm";

export function treeGeo(kind: TreeKind, seed: number) {
  const r = mulberry32(seed * 97 + 5);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const parts: THREE.BufferGeometry[] = [];
  if (kind === "round" || kind === "cherry" || kind === "autumn") {
    const cols =
      kind === "cherry" ? ["#ffb4ce", "#ffc9dc", "#ffdde9", "#ffa6c4"]
        : kind === "autumn" ? ["#ff9a4d", "#ffbe4a", "#f5774b", "#ffd267"]
          : seed % 2 ? ["#4fb873", "#66c97a", "#84d47f", "#43a86d"] : ["#62bd5f", "#7fcf62", "#9bda6c", "#53ae60"];
    const trunk = kind === "cherry" ? "#7d4f52" : "#8c5b45";
    parts.push(part(cyl(0.13, 0.24, 1.6, 7), trunk, { p: [0, 0.75, 0] }));
    parts.push(part(cyl(0.05, 0.08, 0.8, 5), trunk, { p: [0.3, 1.35, 0], r: [0, 0, -0.8] }));
    const blobs: [number, number, number, number][] = [
      [0, 2.15, 0, 0.95], [0.62, 1.82, 0.18, 0.66], [-0.6, 1.9, -0.12, 0.64], [0.06, 2.8, 0.02, 0.6], [-0.1, 1.85, 0.6, 0.55], [0.12, 2.0, -0.6, 0.58],
    ];
    for (const [x, y, z, s] of blobs) {
      parts.push(part(ico(s * (0.9 + r() * 0.2), 1), pick(cols), { p: [x, y, z], sway: 0.045 }));
    }
    if (kind === "cherry") {
      for (let i = 0; i < 34; i++) {
        const a = r() * PI * 2, b = r() * PI;
        parts.push(part(ico(0.06, 0), i % 3 ? "#fff6fa" : "#ff8fb6", { p: [Math.cos(a) * Math.sin(b) * 0.98, 2.2 + Math.cos(b) * 0.9, Math.sin(a) * Math.sin(b) * 0.98], sway: 0.05 }));
      }
    }
  } else if (kind === "pine" || kind === "snowpine") {
    parts.push(part(cyl(0.12, 0.18, 0.8, 6), "#7b5142", { p: [0, 0.4, 0] }));
    const greens = kind === "snowpine" ? ["#3d8a78", "#47997f", "#55a98a"] : ["#3c9a6e", "#49ac77", "#5abd82"];
    const tiers: [number, number, number][] = [[1.05, 1.3, 1.25], [0.82, 1.15, 2.0], [0.56, 0.95, 2.68]];
    tiers.forEach(([rad, h, y], i) => {
      parts.push(part(cone(rad, h, 9), greens[i], { p: [0, y, 0], sway: 0.02 + i * 0.012 }));
      if (kind === "snowpine") parts.push(part(cone(rad * 0.62, h * 0.55, 9), "#f4f8ff", { p: [0, y + h * 0.26, 0], sway: 0.02 + i * 0.012 }));
    });
  } else {
    let x = 0;
    for (let i = 0; i < 6; i++) {
      x = Math.pow(i / 5, 2) * 0.55;
      parts.push(part(cyl(0.13 - i * 0.008, 0.16 - i * 0.008, 0.52, 7), i % 2 ? "#a9774f" : "#94653f", { p: [x, 0.25 + i * 0.47, 0], r: [0, 0, -i * 0.045] }));
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI * 2;
      parts.push(part(cone(0.3, 1.7, 4), i % 2 ? "#4cbf6b" : "#62cf72", {
        p: [x + Math.cos(a) * 0.72, 2.9, Math.sin(a) * 0.72],
        r: [Math.sin(a) * 1.85, 0, -Math.cos(a) * 1.85],
        s: [1, 1, 0.28],
        sway: 0.07,
      }));
    }
    for (let i = 0; i < 3; i++) parts.push(part(sphere(0.14, 8, 6), "#8a5a35", { p: [x + Math.cos(i * 2.1) * 0.18, 2.72, Math.sin(i * 2.1) * 0.18] }));
  }
  return merge(parts);
}

export function bushGeo(seed: number) {
  const r = mulberry32(seed * 31 + 2);
  const cols = ["#54b86c", "#6cc771", "#86d377"];
  const parts = [
    part(ico(0.42, 1), cols[0], { p: [0, 0.3, 0], sway: 0.02 }),
    part(ico(0.3, 1), cols[1], { p: [0.36, 0.2, 0.08], sway: 0.02 }),
    part(ico(0.28, 1), cols[2], { p: [-0.33, 0.2, -0.05], sway: 0.02 }),
  ];
  const berry = seed % 2 ? "#ff6f7d" : "#fff1a8";
  for (let i = 0; i < 9; i++) {
    const a = r() * PI * 2;
    parts.push(part(ico(0.05, 0), berry, { p: [Math.cos(a) * 0.4, 0.28 + r() * 0.3, Math.sin(a) * 0.4], sway: 0.02 }));
  }
  return merge(parts);
}

export function rockGeo(seed: number) {
  const col = seed % 2 ? "#b9aec2" : "#c9bcae";
  return merge([
    part(ico(0.42, 0), col, { p: [0, 0.14, 0], s: [1.1, 0.7, 0.9], r: [0.2, seed, 0.1] }),
    part(ico(0.2, 0), "#d8d0d8", { p: [0.42, 0.08, 0.16], s: [1, 0.75, 1], r: [0, seed * 2, 0.3] }),
  ]);
}

export function grassGeo(seed: number, tint: string[] = ["#93da70", "#b6e682", "#7ed074"]) {
  const r = mulberry32(seed * 13 + 1);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const h = 0.18 + r() * 0.2;
    const x = (r() - 0.5) * 0.36, z = (r() - 0.5) * 0.36;
    parts.push(part(new THREE.ConeGeometry(0.052, h, 3, 1, true), tint[i % tint.length], { p: [x, h / 2 - 0.02, z], r: [(r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5], sway: 0.22, swayFrom: 0.02 }));
  }
  return merge(parts);
}

export function flowerGeo(color: string, center = "#ffd447") {
  const parts: THREE.BufferGeometry[] = [part(new THREE.CylinderGeometry(0.015, 0.022, 0.34, 3, 1, true), "#57b868", { p: [0, 0.16, 0], sway: 0.03 })];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    parts.push(part(new THREE.CircleGeometry(0.07, 6), color, { p: [Math.cos(a) * 0.072, 0.35, Math.sin(a) * 0.072], r: [-PI / 2 + Math.sin(a) * 0.3, Math.cos(a) * -0.3, 0], sway: 0.06 }));
  }
  parts.push(part(new THREE.OctahedronGeometry(0.05), center, { p: [0, 0.365, 0], sway: 0.06 }));
  return merge(parts);
}

export const mushroomStemGeo = () => merge([part(cyl(0.05, 0.08, 0.28, 6), "#f6eadb", { p: [0, 0.12, 0] })]);
export function mushroomCapGeo() {
  const g = new THREE.SphereGeometry(0.17, 12, 6, 0, PI * 2, 0, PI / 2);
  g.scale(1, 0.75, 1);
  g.translate(0, 0.24, 0);
  return g;
}

export function cloudGeo(seed: number) {
  const r = mulberry32(seed * 7 + 3);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.62 + (r() - 0.5) * 0.4;
    const s = 0.95 - Math.abs(i - 3) * 0.17 + r() * 0.2;
    parts.push(part(ico(s, 2), i % 3 === 0 ? "#fff3f0" : "#ffffff", { p: [x, (r() - 0.3) * 0.35, (r() - 0.5) * 0.8], s: [1, 0.72, 0.9] }));
  }
  return merge(parts);
}

// ---------------- little buildings & props ----------------
export function house() {
  const g = new THREE.Group();
  const trim = "#b9846a";
  const parts = [
    part(rbox(3.4, 2.3, 2.8, 0.18), "#fff0d8", { p: [0, 1.15, 0] }),
    part(rbox(3.6, 0.34, 3.0, 0.08), trim, { p: [0, 0.08, 0] }),
    part(rbox(0.86, 1.4, 0.14, 0.14), "#46b0a2", { p: [0, 0.75, 1.4] }),
    part(sphere(0.065), "#ffd166", { p: [0.25, 0.72, 1.5] }),
    part(rbox(1.2, 0.14, 0.55, 0.05), "#d7c2a6", { p: [0, 0.07, 1.7] }),
    part(torus(0.37, 0.07), trim, { p: [-1.08, 1.42, 1.42] }),
    part(torus(0.37, 0.07), trim, { p: [1.08, 1.42, 1.42] }),
    part(box(0.05, 0.7, 0.04), trim, { p: [-1.08, 1.42, 1.45] }),
    part(box(0.05, 0.7, 0.04), trim, { p: [1.08, 1.42, 1.45] }),
    part(torus(0.3, 0.06), trim, { p: [1.72, 1.4, 0], r: [0, PI / 2, 0] }),
    part(torus(0.3, 0.06), trim, { p: [-1.72, 1.4, 0], r: [0, PI / 2, 0] }),
    part(box(0.42, 1.0, 0.42), "#d9786a", { p: [0.95, 3.15, -0.6] }),
    part(box(0.56, 0.16, 0.56), "#8a5647", { p: [0.95, 3.68, -0.6] }),
    part(rbox(0.86, 0.22, 0.26, 0.05), "#a86b4c", { p: [-1.08, 0.9, 1.52] }),
    part(rbox(0.86, 0.22, 0.26, 0.05), "#a86b4c", { p: [1.08, 0.9, 1.52] }),
  ];
  const petals = ["#ff7aa2", "#ffd447", "#ff9a6b", "#c59bff"];
  for (const sx of [-1.08, 1.08])
    for (let i = 0; i < 5; i++) parts.push(part(ico(0.09, 0), petals[(i + (sx > 0 ? 1 : 0)) % 4], { p: [sx - 0.3 + i * 0.15, 1.06, 1.55], sway: 0.02 }));
  g.add(prop(parts));

  const shape = new THREE.Shape();
  shape.moveTo(-2.1, 0);
  shape.lineTo(2.1, 0);
  shape.lineTo(0, 1.55);
  shape.closePath();
  const roof = new THREE.ExtrudeGeometry(shape, { depth: 3.2, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  roof.translate(0, 0, -1.6);
  const roofParts = [part(roof, "#ee7d68", { p: [0, 2.25, 0] }), part(rbox(0.18, 0.18, 3.6, 0.07), "#c65d50", { p: [0, 3.86, 0] })];
  for (let i = 1; i < 4; i++) {
    const t = i / 4;
    roofParts.push(part(box(0.08, 0.08, 3.42), "#d8695a", { p: [-2.1 * (1 - t), 2.28 + 1.55 * t + 0.07, 0] }));
    roofParts.push(part(box(0.08, 0.08, 3.42), "#d8695a", { p: [2.1 * (1 - t), 2.28 + 1.55 * t + 0.07, 0] }));
  }
  g.add(prop(roofParts));

  const win = glow("#ffcf7a", 0.45, 2.4);
  const disc = new THREE.CircleGeometry(0.34, 24);
  for (const [x, y, z, ry] of [[-1.08, 1.42, 1.425, 0], [1.08, 1.42, 1.425, 0], [1.725, 1.4, 0, PI / 2], [-1.725, 1.4, 0, -PI / 2]]) {
    const w = mesh(disc, win, false, false);
    w.position.set(x, y, z);
    w.rotation.y = ry;
    g.add(w);
  }
  const attic = mesh(new THREE.CircleGeometry(0.24, 20), win, false, false);
  attic.position.set(0, 2.85, 1.7);
  g.add(attic);
  g.add(prop([part(torus(0.25, 0.05), trim, { p: [0, 2.85, 1.7] })]));
  // satellite dish, because dial-up
  g.add(prop([
    part(cyl(0.03, 0.03, 0.55), "#9a93a8", { p: [-1.15, 3.2, -0.7] }),
    part(new THREE.SphereGeometry(0.42, 16, 8, 0, PI * 2, 0, PI / 3.2), "#e9e6f2", { p: [-1.15, 3.85, -0.54], r: [-PI * 0.68, 0, 0] }),
    part(sphere(0.06), "#ff6b6b", { p: [-1.15, 3.7, -0.2] }),
  ]));
  return g;
}

export function crtComputer() {
  const g = new THREE.Group();
  g.add(prop([
    part(rbox(2.0, 0.14, 1.1, 0.05), "#b07a55", { p: [0, 0.82, 0] }),
    part(box(0.12, 0.8, 0.12), "#8d5e42", { p: [-0.85, 0.4, 0.42] }),
    part(box(0.12, 0.8, 0.12), "#8d5e42", { p: [0.85, 0.4, 0.42] }),
    part(box(0.12, 0.8, 0.12), "#8d5e42", { p: [-0.85, 0.4, -0.42] }),
    part(box(0.12, 0.8, 0.12), "#8d5e42", { p: [0.85, 0.4, -0.42] }),
    part(rbox(1.25, 1.02, 0.9, 0.14), "#eadfc4", { p: [0, 1.52, -0.12] }),
    part(rbox(0.9, 0.75, 0.55, 0.14), "#d9cdae", { p: [0, 1.5, -0.62] }),
    part(rbox(1.08, 0.82, 0.08, 0.06), "#5c5468", { p: [0, 1.56, 0.32] }),
    part(sphere(0.035), "#54e08a", { p: [0.48, 1.08, 0.34] }),
    part(rbox(1.1, 0.09, 0.36, 0.03), "#eadfc4", { p: [-0.12, 0.93, 0.34] }),
    part(rbox(0.18, 0.09, 0.26, 0.04), "#eadfc4", { p: [0.7, 0.93, 0.34] }),
    part(cyl(0.11, 0.09, 0.2, 10), "#ff7a68", { p: [-0.78, 0.99, -0.1] }),
    part(torus(0.07, 0.02, 6, 12), "#ff7a68", { p: [-0.9, 0.99, -0.1] }),
  ]));
  const keys: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 3; j++) keys.push(part(box(0.075, 0.04, 0.07), j === 2 && i > 6 ? "#ff8d7a" : "#fffaf0", { p: [-0.57 + i * 0.1, 0.99, 0.25 + j * 0.09] }));
  g.add(prop(keys));
  const tex = canvasTex(256, 192, (c) => {
    c.fillStyle = "#08251a";
    c.fillRect(0, 0, 256, 192);
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.72), unlit("#ffffff", 1.35, { map: tex }));
  screen.position.set(0, 1.56, 0.366);
  g.add(screen);
  return { group: g, tex };
}

export function mailbox() {
  const g = new THREE.Group();
  g.add(prop([
    part(cyl(0.07, 0.09, 1.0, 8), "#8c5b45", { p: [0, 0.5, 0] }),
    part(rbox(0.52, 0.42, 0.8, 0.2), "#5b8df0", { p: [0, 1.18, 0] }),
    part(box(0.4, 0.05, 0.04), "#2c3f7a", { p: [0, 1.2, 0.41] }),
    part(box(0.04, 0.4, 0.04), "#d8d3e0", { p: [0.3, 1.38, -0.1] }),
    part(box(0.04, 0.16, 0.24), "#ff5d5d", { p: [0.3, 1.52, 0.02] }),
    part(rbox(0.3, 0.2, 0.03, 0.02), "#fff8ec", { p: [0, 1.17, 0.45], r: [0.3, 0, 0.15] }),
  ]));
  return g;
}

export function signpost(lines: string[]) {
  const g = new THREE.Group();
  const parts = [part(cyl(0.07, 0.1, 1.7, 7), "#8c5b45", { p: [0, 0.85, 0] })];
  lines.forEach((_, i) => parts.push(part(rbox(1.75, 0.38, 0.1, 0.06), i % 2 ? "#e8b57b" : "#f2c78c", { p: [0, 1.62 - i * 0.44, 0.02] })));
  g.add(prop(parts));
  lines.forEach((text, i) => {
    const tex = canvasTex(350, 76, (c) => {
      c.font = "800 34px 'Nunito Variable', sans-serif";
      c.fillStyle = "#5a3724";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(text, 175, 40);
    });
    for (const s of [1, -1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.36), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9 }));
      p.position.set(0, 1.62 - i * 0.44, 0.02 + s * 0.056);
      if (s < 0) p.rotation.y = PI;
      g.add(p);
    }
  });
  return g;
}

const lampGlass = () => glow("#ffd48a", 0.5, 3.2);
let lampMat: THREE.MeshStandardMaterial | null = null;
export function lampPost() {
  lampMat ??= lampGlass();
  const g = new THREE.Group();
  g.add(prop([
    part(cyl(0.05, 0.09, 1.9, 8), "#4d4666", { p: [0, 0.95, 0] }),
    part(cyl(0.18, 0.22, 0.14, 8), "#4d4666", { p: [0, 0.06, 0] }),
    part(cone(0.3, 0.24, 6), "#4d4666", { p: [0, 2.35, 0] }),
    part(cyl(0.14, 0.14, 0.05, 6), "#4d4666", { p: [0, 1.9, 0] }),
  ]));
  const bulb = mesh(cyl(0.17, 0.12, 0.32, 6), lampMat, false, false);
  bulb.position.y = 2.09;
  g.add(bulb);
  return g;
}

export function fence(n: number, color = "#fff3e0") {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.55;
    parts.push(part(rbox(0.13, 0.75, 0.11, 0.05), color, { p: [x, 0.36, 0] }));
    if (i < n - 1) {
      parts.push(part(box(0.55, 0.08, 0.05), color, { p: [x + 0.275, 0.52, 0] }));
      parts.push(part(box(0.55, 0.08, 0.05), color, { p: [x + 0.275, 0.26, 0] }));
    }
  }
  return prop(parts);
}

export function bench() {
  return prop([
    part(rbox(1.6, 0.1, 0.55, 0.04), "#c98b5f", { p: [0, 0.48, 0] }),
    part(rbox(1.6, 0.28, 0.08, 0.04), "#c98b5f", { p: [0, 0.85, -0.26], r: [-0.14, 0, 0] }),
    part(box(0.1, 0.5, 0.45), "#4d4666", { p: [-0.65, 0.23, 0] }),
    part(box(0.1, 0.5, 0.45), "#4d4666", { p: [0.65, 0.23, 0] }),
    part(box(0.08, 0.5, 0.07), "#4d4666", { p: [-0.65, 0.7, -0.25] }),
    part(box(0.08, 0.5, 0.07), "#4d4666", { p: [0.65, 0.7, -0.25] }),
  ]);
}

export function windmill() {
  const g = new THREE.Group();
  g.add(prop([
    part(cyl(0.95, 1.55, 4.6, 10), "#fff2df", { p: [0, 2.3, 0] }),
    part(cyl(1.6, 1.7, 0.4, 10), "#c3b2a6", { p: [0, 0.2, 0] }),
    part(cyl(1.42, 1.45, 0.14, 10), "#e2a58a", { p: [0, 1.6, 0] }),
    part(cone(1.35, 1.5, 10), "#6c8fe0", { p: [0, 5.3, 0] }),
    part(sphere(0.16), "#ffd166", { p: [0, 6.1, 0] }),
    part(rbox(0.8, 1.2, 0.2, 0.15), "#8c5b45", { p: [0, 0.75, 1.42], r: [-0.13, 0, 0] }),
    part(torus(0.28, 0.07), "#8c5b45", { p: [0, 2.7, 1.2], r: [-0.13, 0, 0] }),
  ]));
  const w = mesh(new THREE.CircleGeometry(0.26, 16), glow("#ffd18a", 0.3, 2), false, false);
  w.position.set(0, 2.7, 1.215);
  w.rotation.x = -0.13;
  g.add(w);
  const blades = new THREE.Group();
  blades.position.set(0, 4.35, 1.35);
  const bp = [part(sphere(0.28), "#e2685a"), part(cyl(0.1, 0.1, 0.5), "#8c5b45", { p: [0, 0, -0.25], r: [PI / 2, 0, 0] })];
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    const c = Math.cos(a), s = Math.sin(a);
    bp.push(part(box(0.1, 3.0, 0.07), "#8c5b45", { p: [-s * 1.5, c * 1.5, 0.05], r: [0, 0, a] }));
    bp.push(part(box(0.62, 2.2, 0.03), "#fff8ea", { p: [-s * 1.8 + c * 0.34, c * 1.8 + s * 0.34, 0.03], r: [0, 0, a] }));
    for (let k = 0; k < 5; k++) {
      const d = 0.9 + k * 0.45;
      bp.push(part(box(0.66, 0.04, 0.05), "#c98b5f", { p: [-s * d + c * 0.34, c * d + s * 0.34, 0.05], r: [0, 0, a] }));
    }
  }
  blades.add(prop(bp));
  g.add(blades);
  return { group: g, blades };
}

export function observatory() {
  const g = new THREE.Group();
  g.add(prop([
    part(cyl(2.05, 2.25, 2.0, 20), "#efeaf8", { p: [0, 1.0, 0] }),
    part(cyl(2.3, 2.4, 0.3, 20), "#b7a9c9", { p: [0, 0.14, 0] }),
    part(torus(2.08, 0.11, 8, 40), "#ffd166", { p: [0, 2.02, 0], r: [PI / 2, 0, 0] }),
    part(rbox(0.85, 1.25, 0.2, 0.2), "#5a4f86", { p: [0, 0.8, 2.13] }),
    part(sphere(0.06), "#ffd166", { p: [0.24, 0.8, 2.25] }),
  ]));
  const dome = new THREE.Group();
  dome.position.y = 2.05;
  dome.add(prop([
    part(new THREE.SphereGeometry(2.05, 24, 12, 0, PI * 2, 0, PI / 2), "#7d8fe0"),
    part(rbox(0.7, 0.2, 2.1, 0.08), "#3f3a6b", { p: [0, 1.55, 1.15], r: [0.72, 0, 0] }),
    part(cyl(0.34, 0.34, 2.3, 14), "#fff8ea", { p: [0, 1.95, 1.3], r: [0.95, 0, 0] }),
    part(cyl(0.42, 0.42, 0.45, 14), "#ffb547", { p: [0, 2.57, 2.17], r: [0.95, 0, 0] }),
    part(cyl(0.22, 0.22, 0.4, 10), "#4d4666", { p: [0, 1.28, 0.36], r: [0.95, 0, 0] }),
  ]));
  g.add(dome);
  const win = glow("#ffd18a", 0.3, 2);
  for (const a of [-0.9, 0.9, PI]) {
    const w = mesh(new THREE.CircleGeometry(0.26, 16), win, false, false);
    w.position.set(Math.sin(a) * 2.17, 1.15, Math.cos(a) * 2.17);
    w.rotation.y = a;
    g.add(w);
  }
  return { group: g, dome };
}

export function arcadeCabinet() {
  const g = new THREE.Group();
  g.add(prop([
    part(rbox(1.5, 1.35, 1.1, 0.07), "#6b4bc0", { p: [0, 0.68, 0] }),
    part(rbox(1.5, 1.25, 0.75, 0.07), "#6b4bc0", { p: [0, 1.95, -0.18] }),
    part(rbox(1.56, 0.5, 0.95, 0.08), "#ff6f91", { p: [0, 2.8, -0.08] }),
    part(rbox(1.5, 0.12, 0.6, 0.04), "#3b2a70", { p: [0, 1.36, 0.42], r: [0.22, 0, 0] }),
    part(cyl(0.035, 0.035, 0.24), "#d8d3e0", { p: [-0.38, 1.52, 0.46] }),
    part(sphere(0.1), "#ff4f5e", { p: [-0.38, 1.66, 0.46] }),
    part(cyl(0.085, 0.085, 0.07), "#ffd447", { p: [0.15, 1.46, 0.48], r: [0.22, 0, 0] }),
    part(cyl(0.085, 0.085, 0.07), "#3ee0c0", { p: [0.42, 1.46, 0.48], r: [0.22, 0, 0] }),
    part(box(1.2, 0.95, 0.08), "#140f2a", { p: [0, 2.05, 0.19], r: [-0.1, 0, 0] }),
    part(box(0.3, 0.2, 0.05), "#3b2a70", { p: [0, 0.6, 0.56] }),
    part(box(0.04, 0.12, 0.02), "#ffd447", { p: [0, 0.6, 0.6] }),
  ]));
  const tex = canvasTex(160, 128, (c) => {
    c.fillStyle = "#140f2a";
    c.fillRect(0, 0, 160, 128);
  });
  tex.magFilter = THREE.NearestFilter;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.84), unlit("#ffffff", 1.4, { map: tex }));
  screen.position.set(0, 2.055, 0.238);
  screen.rotation.x = -0.1;
  g.add(screen);
  const marquee = canvasTex(300, 90, (c) => {
    c.fillStyle = "#1b1238";
    c.fillRect(0, 0, 300, 90);
    c.font = "44px 'VT323', monospace";
    c.textAlign = "center";
    c.fillStyle = "#ffe066";
    c.fillText("COMMIT", 150, 40);
    c.fillStyle = "#7ff6ff";
    c.fillText("CATCHER", 150, 76);
  });
  const mq = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.4), unlit("#ffffff", 1.3, { map: marquee }));
  mq.position.set(0, 2.8, 0.41);
  g.add(mq);
  return { group: g, tex };
}

export function neonSign(text: string, color: string, w = 3.4) {
  const g = new THREE.Group();
  const tex = canvasTex(512, 144, (c) => {
    c.font = "96px 'VT323', monospace";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.shadowColor = color;
    c.shadowBlur = 30;
    c.fillStyle = color;
    c.fillText(text, 256, 76);
    c.fillText(text, 256, 76);
    c.shadowBlur = 6;
    c.fillStyle = "#ffffff";
    c.fillText(text, 256, 76);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.28), unlit("#ffffff", 1.5, { map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  sign.position.y = 3.6;
  g.add(sign);
  g.add(prop([
    part(rbox(w * 0.92, w * 0.24, 0.12, 0.08), "#241a48", { p: [0, 3.6, -0.09] }),
    part(cyl(0.06, 0.06, 3.3), "#4d4666", { p: [-w * 0.4, 1.65, -0.12] }),
    part(cyl(0.06, 0.06, 3.3), "#4d4666", { p: [w * 0.4, 1.65, -0.12] }),
  ]));
  return g;
}

export function tvStack() {
  const g = new THREE.Group();
  const screens: THREE.CanvasTexture[] = [];
  const specs: [number, number, number, number, number, string][] = [
    [0, 0.5, 0, 1.3, 0.05, "#e8a06a"],
    [0.1, 1.35, 0, 1.0, -0.12, "#6fc3b8"],
    [-0.05, 2.03, 0.02, 0.75, 0.16, "#f3d37a"],
  ];
  specs.forEach(([x, y, z, s, ry, col], i) => {
    const tv = new THREE.Group();
    tv.position.set(x, y, z);
    tv.rotation.y = ry;
    tv.add(prop([
      part(rbox(s * 1.2, s * 0.9, s * 0.75, 0.1), col, {}),
      part(box(s * 0.85, s * 0.66, 0.04), "#2a2140", { p: [-s * 0.12, 0, s * 0.37] }),
      part(cyl(0.05 * s, 0.05 * s, 0.05), "#fff8ea", { p: [s * 0.45, s * 0.18, s * 0.39], r: [PI / 2, 0, 0] }),
      part(cyl(0.05 * s, 0.05 * s, 0.05), "#fff8ea", { p: [s * 0.45, -s * 0.04, s * 0.39], r: [PI / 2, 0, 0] }),
    ]));
    const tex = canvasTex(64, 48, (c) => {
      c.fillStyle = "#222";
      c.fillRect(0, 0, 64, 48);
    });
    tex.magFilter = THREE.NearestFilter;
    screens.push(tex);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(s * 0.78, s * 0.59), unlit("#ffffff", 1.25, { map: tex }));
    sc.position.set(-s * 0.12, 0, s * 0.394);
    tv.add(sc);
    if (i === 2) {
      tv.add(prop([
        part(cyl(0.015, 0.015, 0.7), "#d8d3e0", { p: [-0.18, 0.62, 0], r: [0, 0, 0.5] }),
        part(cyl(0.015, 0.015, 0.7), "#d8d3e0", { p: [0.18, 0.62, 0], r: [0, 0, -0.5] }),
        part(sphere(0.04), "#ff6b6b", { p: [-0.34, 0.92, 0] }),
        part(sphere(0.04), "#ff6b6b", { p: [0.34, 0.92, 0] }),
      ]));
    }
    g.add(tv);
  });
  return { group: g, screens };
}

export function cassette() {
  const g = new THREE.Group();
  g.add(prop([
    part(rbox(2.2, 1.4, 0.34, 0.12), "#3e365c", { p: [0, 0.75, 0] }),
    part(rbox(1.3, 0.3, 0.38, 0.06), "#57507a", { p: [0, 0.2, 0] }),
  ]));
  const tex = canvasTex(400, 200, (c) => {
    c.fillStyle = "#fff3dc";
    roundRect(c, 4, 4, 392, 192, 20);
    c.fill();
    c.fillStyle = "#ff8a6b";
    c.fillRect(4, 58, 392, 22);
    c.fillStyle = "#ffc857";
    c.fillRect(4, 82, 392, 18);
    c.fillStyle = "#3cc7b7";
    c.fillRect(4, 102, 392, 14);
    c.fillStyle = "#3b2f4a";
    c.font = "700 36px 'Caveat', cursive";
    c.fillText("side A — summer mix ♡", 40, 44);
    c.fillStyle = "#2a2140";
    roundRect(c, 90, 122, 220, 58, 29);
    c.fill();
    c.fillStyle = "#fff3dc";
    for (const x of [120, 280]) {
      c.beginPath();
      c.arc(x, 151, 20, 0, PI * 2);
      c.fill();
    }
  });
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.95), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8 }));
  lab.position.set(0, 0.84, 0.176);
  g.add(lab);
  return g;
}

export function boombox() {
  const g = new THREE.Group();
  g.add(prop([
    part(rbox(1.7, 0.85, 0.5, 0.14), "#ff7a68", { p: [0, 0.45, 0] }),
    part(torus(0.27, 0.05), "#fff3dc", { p: [-0.5, 0.42, 0.26] }),
    part(torus(0.27, 0.05), "#fff3dc", { p: [0.5, 0.42, 0.26] }),
    part(new THREE.CircleGeometry(0.27, 20), "#3b2f4a", { p: [-0.5, 0.42, 0.258] }),
    part(new THREE.CircleGeometry(0.27, 20), "#3b2f4a", { p: [0.5, 0.42, 0.258] }),
    part(sphere(0.08), "#8c83a8", { p: [-0.5, 0.42, 0.28], s: [1, 1, 0.4] }),
    part(sphere(0.08), "#8c83a8", { p: [0.5, 0.42, 0.28], s: [1, 1, 0.4] }),
    part(box(0.34, 0.24, 0.03), "#3b2f4a", { p: [0, 0.5, 0.26] }),
    part(box(0.34, 0.07, 0.05), "#ffd166", { p: [0, 0.76, 0.24] }),
    part(torus(0.55, 0.05, 6, 20, PI), "#3b2f4a", { p: [0, 0.86, 0], s: [1.1, 0.55, 1] }),
    part(cyl(0.015, 0.015, 1.0), "#d8d3e0", { p: [0.75, 1.25, -0.15], r: [0, 0, -0.45] }),
  ]));
  return g;
}

export function rocket() {
  const g = new THREE.Group();
  const prof = [
    [0.0, 0.55], [0.75, 0.6], [1.0, 1.4], [1.08, 2.6], [1.02, 3.8], [0.86, 4.7], [0.62, 5.35],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.LatheGeometry(prof, 28);
  const nose = new THREE.LatheGeometry([[0.63, 5.33], [0.4, 5.9], [0.18, 6.3], [0.0, 6.45]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const parts = [
    part(body, "#fdf6ec"),
    part(nose, "#ff6f61"),
    part(torus(1.06, 0.09, 8, 36), "#35c2b4", { p: [0, 2.0, 0], r: [PI / 2, 0, 0] }),
    part(torus(0.87, 0.08, 8, 36), "#ffc857", { p: [0, 4.68, 0], r: [PI / 2, 0, 0] }),
    part(torus(0.43, 0.11, 10, 28), "#ffc857", { p: [0, 3.7, 1.02] }),
    part(cyl(0.55, 0.72, 0.45, 18), "#4d4666", { p: [0, 0.38, 0] }),
    part(sphere(0.09), "#ffd166", { p: [0, 6.5, 0] }),
  ];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + PI / 3;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.95, -0.55);
    shape.lineTo(0.9, 0.3);
    shape.quadraticCurveTo(0.6, 1.5, 0, 1.9);
    shape.closePath();
    const fin = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 });
    fin.translate(0.85, 0, -0.07);
    parts.push(part(fin, "#ff6f61", { p: [0, 0.6, 0], r: [0, a, 0] }));
  }
  g.add(prop(parts));
  const win = mesh(new THREE.CircleGeometry(0.4, 24), glow("#8fe9ff", 0.7, 1.8), false, false);
  win.position.set(0, 3.7, 1.045);
  g.add(win);
  const tex = canvasTex(512, 96, (c) => {
    c.font = "900 70px 'Nunito Variable', sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#3b2f4a";
    c.fillText("hello, world", 256, 50);
  });
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(1.096, 1.096, 0.42, 32, 1, true, -0.9, 1.8),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6 }),
  );
  band.position.y = 2.6;
  g.add(band);
  const flame = new THREE.Group();
  const f1 = new THREE.Mesh(cone(0.6, 2.4, 14), unlit("#ff8a3d", 2.2, { transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  const f2 = new THREE.Mesh(cone(0.34, 1.6, 12), unlit("#ffe58a", 2.6, { transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  f1.rotation.x = f2.rotation.x = PI;
  f1.position.y = -1.05;
  f2.position.y = -0.65;
  flame.add(f1, f2);
  flame.visible = false;
  g.add(flame);
  return { group: g, flame };
}

export function launchTower() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const y = i * 0.9;
    const col = i % 2 ? "#fff3e0" : "#ff6f61";
    for (const [x, z] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) parts.push(part(box(0.11, 0.92, 0.11), col, { p: [x, y + 0.45, z] }));
    parts.push(part(box(1.0, 0.08, 0.08), col, { p: [0, y + 0.9, 0.45] }));
    parts.push(part(box(1.0, 0.08, 0.08), col, { p: [0, y + 0.9, -0.45] }));
    parts.push(part(box(0.08, 0.08, 1.0), col, { p: [0.45, y + 0.9, 0] }));
    parts.push(part(box(0.06, 1.25, 0.05), col, { p: [0, y + 0.45, 0.45], r: [0, 0, i % 2 ? 0.8 : -0.8] }));
  }
  parts.push(part(box(1.3, 0.12, 0.35), "#4d4666", { p: [1.0, 4.5, 0] }));
  parts.push(part(sphere(0.14), "#ff4f5e", { p: [0, 5.6, 0] }));
  return prop(parts);
}

export function console_(text: string) {
  const g = new THREE.Group();
  g.add(prop([
    part(rbox(1.3, 0.85, 0.7, 0.1), "#5d5680", { p: [0, 0.42, 0] }),
    part(rbox(1.4, 0.14, 0.85, 0.05), "#ffd166", { p: [0, 0.9, 0], r: [0.25, 0, 0] }),
    part(sphere(0.06), "#3ee0c0", { p: [-0.45, 1.0, 0.08] }),
    part(sphere(0.06), "#ffd447", { p: [0.45, 1.0, 0.08] }),
  ]));
  const button = mesh(new THREE.SphereGeometry(0.25, 20, 10, 0, PI * 2, 0, PI / 2), glow("#ff4154", 0.7, 1.4), true, false);
  button.position.set(0, 0.96, 0.04);
  button.rotation.x = 0.25;
  g.add(button);
  const tex = canvasTex(256, 72, (c) => {
    c.fillStyle = "#fff8ec";
    roundRect(c, 4, 4, 248, 64, 18);
    c.fill();
    c.fillStyle = "#e0475a";
    c.font = "900 38px 'Nunito Variable', sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, 128, 38);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.32), unlit("#ffffff", 1, { map: tex, transparent: true }));
  sign.position.set(0, 0.48, 0.36);
  g.add(sign);
  return { group: g, button };
}

export function dock(length: number) {
  const parts: THREE.BufferGeometry[] = [];
  const n = Math.floor(length / 0.42);
  for (let i = 0; i < n; i++) parts.push(part(rbox(1.8, 0.14, 0.38, 0.04), i % 3 === 0 ? "#b98259" : "#cf9868", { p: [0, 0, i * 0.42 + 0.2] }));
  for (let i = 0; i <= 3; i++) {
    const z = (i / 3) * (length - 0.3) + 0.15;
    parts.push(part(cyl(0.1, 0.1, 2.4), "#7c5138", { p: [-0.92, -0.85, z] }));
    parts.push(part(cyl(0.1, 0.1, 2.4), "#7c5138", { p: [0.92, -0.85, z] }));
  }
  return prop(parts);
}

export function lilyPad(withFlower: boolean) {
  const pad = new THREE.CircleGeometry(0.55, 20, 0.35, PI * 2 - 0.7);
  pad.rotateX(-PI / 2);
  const parts = [part(pad, "#4fb865"), part(torus(0.3, 0.012, 4, 20), "#72cf7a", { r: [PI / 2, 0, 0], p: [0, 0.01, 0] })];
  if (withFlower) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      parts.push(part(cone(0.07, 0.3, 5), i % 2 ? "#ffd0e2" : "#ff9cc4", { p: [Math.cos(a) * 0.12, 0.1, Math.sin(a) * 0.12], r: [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8] }));
    }
    parts.push(part(sphere(0.07), "#ffd447", { p: [0, 0.12, 0] }));
  }
  const m = prop(parts, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }));
  return m;
}

export function duck() {
  const g = new THREE.Group();
  g.add(prop([
    part(sphere(1.15, 26, 20), "#ffd93b", { p: [0, 0.55, 0], s: [1.05, 0.78, 1.25] }),
    part(cone(0.55, 0.9, 16), "#ffd93b", { p: [0, 1.0, -1.25], r: [-1.0, 0, 0] }),
    part(sphere(0.78, 24, 18), "#ffdf4d", { p: [0, 1.72, 0.72] }),
    part(sphere(0.34, 16, 10), "#ff9736", { p: [0, 1.57, 1.45], s: [1.15, 0.42, 1.1] }),
    part(sphere(0.3, 16, 10), "#ff8526", { p: [0, 1.47, 1.38], s: [1.0, 0.3, 1.0] }),
    part(sphere(0.11, 12, 8), "#2b2140", { p: [-0.34, 1.95, 1.36] }),
    part(sphere(0.11, 12, 8), "#2b2140", { p: [0.34, 1.95, 1.36] }),
    part(sphere(0.035, 8, 6), "#ffffff", { p: [-0.31, 2.0, 1.45] }),
    part(sphere(0.035, 8, 6), "#ffffff", { p: [0.37, 2.0, 1.45] }),
    part(sphere(0.6, 16, 12), "#ffcf2e", { p: [-1.08, 0.66, -0.12], s: [0.26, 0.65, 1.1] }),
    part(sphere(0.6, 16, 12), "#ffcf2e", { p: [1.08, 0.66, -0.12], s: [0.26, 0.65, 1.1] }),
    part(sphere(0.13, 10, 8), "#ff9bb0", { p: [-0.55, 1.67, 1.23], s: [1, 0.6, 0.35] }),
    part(sphere(0.13, 10, 8), "#ff9bb0", { p: [0.55, 1.67, 1.23], s: [1, 0.6, 0.35] }),
  ]));
  return g;
}

export function coffeeCart() {
  const g = new THREE.Group();
  const parts = [
    part(rbox(1.9, 0.9, 1.0, 0.08), "#a86b4c", { p: [0, 0.75, 0] }),
    part(box(1.98, 0.1, 1.1), "#e8c9a0", { p: [0, 1.25, 0] }),
    part(torus(0.3, 0.07), "#3b2f4a", { p: [-0.65, 0.34, 0.55] }),
    part(torus(0.3, 0.07), "#3b2f4a", { p: [0.65, 0.34, 0.55] }),
    part(cyl(0.04, 0.04, 1.3), "#d8d3e0", { p: [-0.88, 1.9, -0.4] }),
    part(cyl(0.04, 0.04, 1.3), "#d8d3e0", { p: [0.88, 1.9, -0.4] }),
    part(cyl(0.22, 0.17, 0.38, 16), "#fff8ea", { p: [-0.45, 1.5, 0.1] }),
    part(torus(0.11, 0.035, 8, 16), "#fff8ea", { p: [-0.68, 1.5, 0.1] }),
    part(cyl(0.19, 0.19, 0.02, 16), "#6b3d2a", { p: [-0.45, 1.69, 0.1] }),
    part(rbox(0.55, 0.55, 0.45, 0.08), "#c94f5c", { p: [0.4, 1.56, -0.1] }),
    part(sphere(0.06), "#ffd166", { p: [0.4, 1.66, 0.15] }),
  ];
  for (let i = 0; i < 7; i++) {
    parts.push(part(box(0.32, 0.08, 1.35), i % 2 ? "#fff8ea" : "#ff7a68", { p: [-0.96 + i * 0.32, 2.58, 0.05], r: [0.2, 0, 0] }));
    parts.push(part(cyl(0.16, 0.16, 0.06, 12, ), i % 2 ? "#fff8ea" : "#ff7a68", { p: [-0.96 + i * 0.32, 2.43, 0.71], r: [PI / 2, 0, 0] }));
  }
  g.add(prop(parts));
  const tex = canvasTex(320, 80, (c) => {
    c.fillStyle = "#fff3dc";
    roundRect(c, 4, 4, 312, 72, 22);
    c.fill();
    c.font = "900 36px 'Nunito Variable', sans-serif";
    c.fillStyle = "#6b3d2a";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("☕ JAVA CART", 160, 42);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.38), new THREE.MeshStandardMaterial({ map: tex, transparent: true }));
  sign.position.set(0, 0.78, 0.51);
  g.add(sign);
  return g;
}

export function serverAndCat() {
  const g = new THREE.Group();
  g.add(prop([
    part(rbox(1.1, 1.35, 0.85, 0.07), "#423a63", { p: [0, 0.68, 0] }),
    part(box(0.9, 0.04, 0.02), "#6e66a0", { p: [0, 1.05, 0.44] }),
    part(box(0.9, 0.04, 0.02), "#6e66a0", { p: [0, 0.75, 0.44] }),
    part(box(0.9, 0.04, 0.02), "#6e66a0", { p: [0, 0.45, 0.44] }),
  ]));
  const leds: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.MeshStandardMaterial({ color: "#59ffb0", emissive: i % 3 === 0 ? "#ffcc44" : "#59ffb0", emissiveIntensity: 2 });
    leds.push(m);
    const led = new THREE.Mesh(sphere(0.035, 8, 6), m);
    led.position.set(-0.36 + (i % 3) * 0.14, i < 3 ? 0.9 : 0.6, 0.44);
    g.add(led);
  }
  const cat = new THREE.Group();
  cat.position.set(0, 1.36, 0);
  const orange = "#ffa04d", light = "#ffe3bd", stripe = "#e57a2e";
  const body = prop([
    part(sphere(0.38, 18, 14), orange, { p: [0, 0.25, -0.05], s: [1.25, 0.78, 0.95] }),
    part(torus(0.3, 0.035, 6, 16, PI), stripe, { p: [-0.1, 0.28, -0.05], r: [0, PI / 2, 0], s: [1, 0.95, 1] }),
    part(torus(0.29, 0.035, 6, 16, PI), stripe, { p: [-0.28, 0.27, -0.05], r: [0, PI / 2, 0], s: [1, 0.88, 1] }),
    part(sphere(0.12), light, { p: [0.22, 0.08, 0.27], s: [1.2, 0.7, 1] }),
    part(sphere(0.12), light, { p: [0.48, 0.08, 0.18], s: [1.2, 0.7, 1] }),
  ]);
  cat.add(body);
  const head = new THREE.Group();
  head.position.set(0.4, 0.42, 0.08);
  head.add(prop([
    part(sphere(0.27, 18, 14), orange, { s: [1.08, 0.95, 0.95] }),
    part(cone(0.1, 0.2, 4), orange, { p: [-0.16, 0.26, 0], r: [0, 0, 0.3] }),
    part(cone(0.1, 0.2, 4), orange, { p: [0.16, 0.26, 0], r: [0, 0, -0.3] }),
    part(cone(0.055, 0.11, 4), "#ff9cb0", { p: [-0.155, 0.25, 0.05], r: [0, 0, 0.3] }),
    part(cone(0.055, 0.11, 4), "#ff9cb0", { p: [0.155, 0.25, 0.05], r: [0, 0, -0.3] }),
    part(sphere(0.1), light, { p: [0, -0.08, 0.2], s: [1.4, 0.85, 0.8] }),
    part(sphere(0.028), "#ff7a90", { p: [0, -0.03, 0.29] }),
    part(torus(0.055, 0.012, 4, 10, PI), "#4a2a22", { p: [-0.11, 0.04, 0.25], r: [0, -0.25, PI] }),
    part(torus(0.055, 0.012, 4, 10, PI), "#4a2a22", { p: [0.11, 0.04, 0.25], r: [0, 0.25, PI] }),
  ]));
  cat.add(head);
  const tail = new THREE.Group();
  tail.position.set(-0.45, 0.18, -0.05);
  tail.add(prop([
    part(torus(0.3, 0.075, 8, 20, PI * 1.1), orange, { p: [0.02, 0, 0.3], r: [PI / 2, 0, PI * 0.65] }),
  ]));
  cat.add(tail);
  g.add(cat);
  return { group: g, cat, head, tail, leds };
}

export function campfire() {
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    parts.push(part(ico(0.17, 0), "#aaa0b8", { p: [Math.cos(a) * 0.62, 0.07, Math.sin(a) * 0.62] }));
  }
  for (let i = 0; i < 4; i++) parts.push(part(cyl(0.08, 0.1, 0.9, 6), "#7c4a32", { p: [0, 0.18, 0], r: [PI / 2 - 0.35, (i / 4) * PI * 2, 0] }));
  parts.push(part(cyl(0.22, 0.24, 1.5, 9), "#9a6546", { p: [-1.45, 0.22, 0.1], r: [PI / 2, 0, 0.2] }));
  parts.push(part(cyl(0.22, 0.24, 1.5, 9), "#9a6546", { p: [1.45, 0.22, 0.1], r: [PI / 2, 0, -0.2] }));
  g.add(prop(parts));
  const flames: THREE.Mesh[] = [];
  const cols = ["#ff6a2a", "#ffa22e", "#ffe066"];
  cols.forEach((c, i) => {
    const f = new THREE.Mesh(cone(0.34 - i * 0.09, 0.95 - i * 0.18, 8), unlit(c, 1.9, { transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    f.position.set((i - 1) * 0.05, 0.55 - i * 0.05, 0);
    flames.push(f);
    g.add(f);
  });
  const light = new THREE.PointLight("#ff9a4a", 6, 11, 1.6);
  light.position.y = 1.1;
  g.add(light);
  return { group: g, flames, light };
}

export function snowman() {
  return prop([
    part(sphere(0.62, 18, 14), "#fbfcff", { p: [0, 0.55, 0] }),
    part(sphere(0.45, 18, 14), "#fbfcff", { p: [0, 1.35, 0] }),
    part(sphere(0.32, 18, 14), "#fbfcff", { p: [0, 1.95, 0] }),
    part(cone(0.07, 0.34, 8), "#ff8c32", { p: [0, 1.94, 0.45], r: [PI / 2, 0, 0] }),
    part(sphere(0.045), "#2b2140", { p: [-0.11, 2.05, 0.29] }),
    part(sphere(0.045), "#2b2140", { p: [0.11, 2.05, 0.29] }),
    part(torus(0.29, 0.085, 8, 20), "#ff5d6c", { p: [0, 1.68, 0], r: [PI / 2, 0, 0] }),
    part(box(0.16, 0.5, 0.08), "#ff5d6c", { p: [0.2, 1.45, 0.38], r: [0, 0, 0.2] }),
    part(cyl(0.21, 0.21, 0.34, 14), "#3e365c", { p: [0, 2.38, 0] }),
    part(cyl(0.34, 0.34, 0.05, 14), "#3e365c", { p: [0, 2.22, 0] }),
    part(sphere(0.05), "#2b2140", { p: [0, 1.45, 0.45] }),
    part(sphere(0.05), "#2b2140", { p: [0, 1.22, 0.45] }),
    part(cyl(0.03, 0.03, 0.75), "#7c4a32", { p: [-0.68, 1.5, 0], r: [0, 0, 1.0] }),
    part(cyl(0.03, 0.03, 0.75), "#7c4a32", { p: [0.68, 1.5, 0], r: [0, 0, -1.0] }),
  ]);
}

export function tent() {
  const shape = new THREE.Shape();
  shape.moveTo(-1.2, 0);
  shape.lineTo(1.2, 0);
  shape.lineTo(0, 1.55);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 2.0, bevelEnabled: false });
  geo.translate(0, 0, -1);
  const front = new THREE.Shape();
  front.moveTo(-0.55, 0);
  front.lineTo(0.55, 0);
  front.lineTo(0, 1.05);
  front.closePath();
  return prop([
    part(geo, "#ff8f5e"),
    part(new THREE.ShapeGeometry(front), "#3e2b4a", { p: [0, 0.01, 1.012] }),
    part(box(0.07, 0.07, 2.2), "#fff3dc", { p: [0, 1.56, 0] }),
    part(sphere(0.07), "#ffd166", { p: [0, 1.6, 1.1] }),
  ]);
}

export function beachSet() {
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [part(cyl(0.05, 0.05, 2.4), "#fff3dc", { p: [0, 1.2, 0], r: [0, 0, 0.12] })];
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.ConeGeometry(1.35, 0.65, 3, 1, true, (i / 8) * PI * 2, PI / 4);
    parts.push(part(seg, i % 2 ? "#fff8ea" : "#ff6f91", { p: [-0.15, 2.4, 0] }));
  }
  parts.push(part(rbox(0.95, 0.05, 1.7, 0.02), "#4ec6e0", { p: [0.35, 0.04, 1.1], r: [0, 0.3, 0] }));
  parts.push(part(rbox(0.95, 0.055, 0.3, 0.02), "#fff8ea", { p: [0.35, 0.045, 1.1], r: [0, 0.3, 0] }));
  g.add(prop(parts, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 })));
  const castle = [
    part(cyl(0.45, 0.55, 0.45, 12), "#f0cf8a", { p: [-1.7, 0.2, 0.6] }),
    part(cyl(0.2, 0.24, 0.45, 10), "#f0cf8a", { p: [-2.05, 0.6, 0.6] }),
    part(cyl(0.2, 0.24, 0.45, 10), "#f0cf8a", { p: [-1.4, 0.6, 0.6] }),
    part(cone(0.24, 0.3, 10), "#e9bf72", { p: [-2.05, 0.97, 0.6] }),
    part(cone(0.24, 0.3, 10), "#e9bf72", { p: [-1.4, 0.97, 0.6] }),
    part(box(0.02, 0.35, 0.02), "#8c5b45", { p: [-1.4, 1.27, 0.6] }),
    part(box(0.22, 0.13, 0.02), "#ff5d6c", { p: [-1.28, 1.38, 0.6] }),
    part(sphere(0.12), "#ff9cc4", { p: [1.6, 0.07, 0.4], s: [1, 0.45, 1] }),
    part(sphere(0.1), "#fff1a8", { p: [1.3, 0.06, 1.8], s: [1, 0.45, 1] }),
    part(cyl(0.28, 0.28, 0.5, 14), "#ff6f61", { p: [-0.9, 0.28, 1.6] }),
    part(torus(0.28, 0.04, 6, 18), "#fff8ea", { p: [-0.9, 0.53, 1.6], r: [PI / 2, 0, 0] }),
  ];
  g.add(prop(castle));
  return g;
}

export function darkSwitch() {
  const g = new THREE.Group();
  g.add(prop([
    part(cyl(0.16, 0.2, 1.2, 10), "#4d4666", { p: [0, 0.6, 0] }),
    part(cyl(0.6, 0.7, 0.18, 16), "#b7a9c9", { p: [0, 0.08, 0] }),
    part(rbox(1.5, 2.1, 0.3, 0.2), "#fdf8f0", { p: [0, 2.1, 0] }),
    part(sphere(0.07), "#c9c1d6", { p: [0, 2.98, 0.16] }),
    part(sphere(0.07), "#c9c1d6", { p: [0, 1.22, 0.16] }),
  ]));
  const rocker = new THREE.Group();
  rocker.position.set(0, 2.1, 0.18);
  rocker.add(prop([part(rbox(0.72, 1.2, 0.24, 0.1), "#e9e2f4"), part(box(0.3, 0.05, 0.02), "#8a80a8", { p: [0, 0.3, 0.125] })]));
  g.add(rocker);
  const tex = canvasTex(320, 80, (c) => {
    c.fillStyle = "#241a48";
    roundRect(c, 4, 4, 312, 72, 24);
    c.fill();
    c.font = "900 36px 'Nunito Variable', sans-serif";
    c.fillStyle = "#fff3dc";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("🌙 DARK MODE", 160, 42);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), unlit("#ffffff", 1, { map: tex, transparent: true, side: THREE.DoubleSide }));
  sign.position.set(0, 3.45, 0);
  g.add(sign);
  return { group: g, rocker };
}

export function redButton() {
  const g = new THREE.Group();
  g.add(prop([
    part(cyl(0.45, 0.6, 0.8, 14), "#5d5680", { p: [0, 0.4, 0] }),
    part(cyl(0.52, 0.52, 0.1, 14), "#ffd447", { p: [0, 0.84, 0] }),
  ]));
  const button = mesh(new THREE.SphereGeometry(0.34, 20, 12, 0, PI * 2, 0, PI / 2), glow("#ff3347", 0.6, 1.4), true, false);
  button.position.y = 0.88;
  g.add(button);
  const tex = canvasTex(320, 80, (c) => {
    c.fillStyle = "#ffd447";
    roundRect(c, 4, 4, 312, 72, 14);
    c.fill();
    c.font = "900 34px 'Nunito Variable', sans-serif";
    c.fillStyle = "#3b2f4a";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("DO NOT PRESS", 160, 42);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.28), unlit("#ffffff", 1, { map: tex, transparent: true }));
  sign.position.set(0, 0.45, 0.57);
  sign.rotation.x = -0.18;
  g.add(sign);
  return { group: g, button };
}

export function floppy() {
  const g = new THREE.Group();
  const disk = new THREE.Group();
  disk.add(prop([
    part(rbox(0.72, 0.74, 0.09, 0.04), "#4a67e8"),
    part(box(0.4, 0.25, 0.102), "#d9dbe8", { p: [0.02, 0.23, 0] }),
    part(box(0.08, 0.17, 0.112), "#4a4a6a", { p: [0.1, 0.23, 0] }),
    part(box(0.54, 0.36, 0.1), "#fff8ea", { p: [0, -0.17, 0] }),
    part(box(0.4, 0.035, 0.115), "#ff8a6b", { p: [0, -0.08, 0] }),
    part(box(0.4, 0.035, 0.115), "#3cc7b7", { p: [0, -0.18, 0] }),
    part(box(0.3, 0.035, 0.115), "#ffc857", { p: [-0.05, -0.27, 0] }),
  ]));
  g.add(disk);
  const ring = new THREE.Mesh(torus(0.55, 0.025, 6, 36), unlit("#8fe9ff", 2.2));
  ring.rotation.x = PI / 2;
  ring.position.y = -0.55;
  g.add(ring);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.42, 4.5, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: "#9fdcff", transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  beam.position.y = 1.7;
  g.add(beam);
  return { group: g, disk, ring };
}

export function seedPlot() {
  const g = new THREE.Group();
  g.add(prop([
    part(sphere(0.75, 16, 8), "#8a5a40", { s: [1, 0.22, 1], p: [0, 0.02, 0] }),
    part(torus(0.78, 0.07, 6, 24), "#e8c9a0", { r: [PI / 2, 0, 0], p: [0, 0.06, 0] }),
  ]));
  const marker = new THREE.Group();
  marker.add(prop([
    part(cyl(0.025, 0.025, 0.55), "#8c5b45", { p: [0.45, 0.3, 0.3] }),
    part(rbox(0.38, 0.24, 0.04, 0.03), "#fff8ea", { p: [0.45, 0.64, 0.3] }),
    part(sphere(0.06), "#7fe08a", { p: [0.45, 0.64, 0.33] }),
  ]));
  g.add(marker);
  const sparkle = new THREE.Mesh(ico(0.12, 0), unlit("#fff1a0", 2));
  sparkle.position.y = 0.8;
  g.add(sparkle);
  return { group: g, marker, sparkle };
}

const BLOSSOMS = [["#ff9fd0", "#ffc4e2"], ["#9fe0ff", "#c9f0ff"], ["#ffd36b", "#ffe9a8"], ["#c5a3ff", "#ded0ff"], ["#8ff0b8", "#c4f8da"]];
export function ideaTree(i: number) {
  const g = new THREE.Group();
  const [a, b] = BLOSSOMS[i % BLOSSOMS.length];
  g.add(prop([
    part(cyl(0.09, 0.2, 1.5, 7), "#9a6a55", { p: [0, 0.7, 0] }),
    part(cyl(0.04, 0.07, 0.7, 5), "#9a6a55", { p: [0.25, 1.3, 0], r: [0, 0, -0.75] }),
    part(cyl(0.04, 0.07, 0.65, 5), "#9a6a55", { p: [-0.22, 1.2, 0], r: [0, 0, 0.8] }),
    part(ico(0.66, 1), a, { p: [0, 1.85, 0], sway: 0.05 }),
    part(ico(0.46, 1), b, { p: [0.55, 1.6, 0.1], sway: 0.05 }),
    part(ico(0.44, 1), b, { p: [-0.5, 1.55, -0.1], sway: 0.05 }),
    part(ico(0.38, 1), a, { p: [0.08, 2.4, 0.05], sway: 0.05 }),
  ], MAT.sway));
  const orbMat = unlit(a, 2.4);
  const orbs: THREE.Mesh[] = [];
  for (let k = 0; k < 7; k++) {
    const orb = new THREE.Mesh(sphere(0.07, 8, 6), orbMat);
    orbs.push(orb);
    g.add(orb);
  }
  return { group: g, orbs };
}

export function balloon() {
  const g = new THREE.Group();
  const env = new THREE.SphereGeometry(1.7, 32, 24);
  env.scale(1, 1.12, 1);
  const parts: THREE.BufferGeometry[] = [];
  const non = env.toNonIndexed();
  env.dispose();
  non.deleteAttribute("uv");
  const pos = non.getAttribute("position") as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const palette = ["#ff6f61", "#fff1d6", "#ffc857", "#fff1d6", "#3cc7b7", "#fff1d6"].map((c) => new THREE.Color(c));
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const k = Math.floor(((Math.atan2(z, x) + PI) / (PI * 2)) * 12) % 6;
    for (let j = 0; j < 3; j++) cols.set([palette[k].r, palette[k].g, palette[k].b], (i + j) * 3);
  }
  non.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  non.setAttribute("aSway", new THREE.BufferAttribute(new Float32Array(pos.count), 1));
  non.translate(0, 2.9, 0);
  parts.push(non);
  parts.push(part(rbox(0.8, 0.55, 0.8, 0.1), "#a8704c", { p: [0, 0, 0] }));
  parts.push(part(torus(0.4, 0.05, 6, 16), "#8c5b45", { p: [0, 0.3, 0], r: [PI / 2, 0, 0] }));
  for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) parts.push(part(cyl(0.012, 0.012, 1.3), "#5a3d2c", { p: [x * 1.25, 0.9, z * 1.25], r: [z * 0.22, 0, -x * 0.22] }));
  parts.push(part(cone(0.5, 0.45, 12), "#ff6f61", { p: [0, 1.12, 0], r: [PI, 0, 0] }));
  g.add(prop(parts));
  const burner = new THREE.Mesh(cone(0.14, 0.45, 8), unlit("#ffb347", 2.4));
  burner.position.y = 0.72;
  g.add(burner);
  return { group: g, burner };
}

export function paperPlane() {
  const g = new THREE.BufferGeometry();
  const v = [
    0, 0, 0.7, -0.5, 0.05, -0.4, 0, 0.02, -0.3,
    0, 0, 0.7, 0, 0.02, -0.3, 0.5, 0.05, -0.4,
    0, 0, 0.7, 0, 0.02, -0.3, 0, -0.2, -0.35,
  ];
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#ffffff", side: THREE.DoubleSide, emissive: "#ffffff", emissiveIntensity: 0.15, flatShading: true }));
}

export function wateringCan() {
  return prop([
    part(cyl(0.25, 0.28, 0.45, 12), "#5bd1c4", { p: [0, 0.23, 0] }),
    part(cyl(0.04, 0.06, 0.55, 8), "#5bd1c4", { p: [0.38, 0.33, 0], r: [0, 0, -0.9] }),
    part(torus(0.18, 0.035, 6, 16, PI), "#3cae9f", { p: [-0.05, 0.45, 0] }),
    part(cyl(0.09, 0.05, 0.07, 10), "#3cae9f", { p: [0.6, 0.5, 0], r: [0, 0, -0.9] }),
  ]);
}
