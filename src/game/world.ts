// Assembles the planet: vegetation, landmarks, colliders and all the living little details.
import * as THREE from "three";
import { BUGS, IDEAS, MEMORIES, type SpotId } from "./content";
import { MAT, canvasTex, cyl, label, merge, part, redraw, roundRect, sphere } from "./materials";
import * as M from "./models";
import { fbm, mulberry32 } from "./noise";
import { R, SPOTS, WATER, arcDist, frameAt, groundPoint, heightAt, latLon, offsetDir, pathDistance, place, surfaceDisc, type Frame } from "./planet";
import { friend, type Progress } from "./store";

export interface Collider {
  dir: THREE.Vector3;
  r: number;
}

const COVE = latLon(-32, 176);
const rng = mulberry32(77);
const rand = (a: number, b: number) => a + rng() * (b - a);

const FACING: Record<SpotId, THREE.Vector3> = {
  home: SPOTS.pond, coffee: SPOTS.home, cat: SPOTS.home, garden: SPOTS.home, pond: SPOTS.home,
  cherry: SPOTS.coffee, arcade: SPOTS.cherry, windmill: SPOTS.garden, observatory: SPOTS.garden,
  launch: SPOTS.pond, mushroom: SPOTS.observatory, snow: SPOTS.launch, beach: COVE, switch: SPOTS.windmill,
};

const KEEP: [THREE.Vector3, number][] = [
  [SPOTS.home, 8], [SPOTS.coffee, 3.2], [SPOTS.cat, 2.6], [SPOTS.garden, 6], [SPOTS.pond, 9.6], [SPOTS.cherry, 6.5],
  [SPOTS.arcade, 7], [SPOTS.windmill, 6], [SPOTS.observatory, 5], [SPOTS.launch, 7], [SPOTS.mushroom, 5.5], [SPOTS.snow, 5.2],
  [SPOTS.beach, 5.5], [SPOTS.switch, 3.2],
];

interface Plot {
  dir: THREE.Vector3;
  group: THREE.Group;
  marker: THREE.Group;
  sparkle: THREE.Mesh;
  tree?: { group: THREE.Group; orbs: THREE.Mesh[]; grow: number };
}

export class World {
  root = new THREE.Group();
  colliders: Collider[] = [];
  frames = {} as Record<SpotId, Frame>;
  points: Record<string, THREE.Vector3> = {};
  windmill!: ReturnType<typeof M.windmill>;
  windBoost = 0;
  rocket!: ReturnType<typeof M.rocket>;
  rocketHome = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  launchConsole!: ReturnType<typeof M.console_>;
  cat!: ReturnType<typeof M.serverAndCat>;
  catPurr = 0;
  duck!: THREE.Group;
  duckBase = new THREE.Vector3();
  duckHop = 0;
  plots: Plot[] = [];
  floppies: { id: number; dir: THREE.Vector3; group: THREE.Group; disk: THREE.Group; taken: boolean }[] = [];
  rocker!: THREE.Group;
  redBtn!: THREE.Mesh;
  redPress = 0;
  boombox!: THREE.Group;
  musicOn = true;
  emitters: Record<string, THREE.Vector3> = {};
  private observ!: ReturnType<typeof M.observatory>;
  private camp!: ReturnType<typeof M.campfire>;
  private crt!: ReturnType<typeof M.crtComputer>;
  private arcade!: ReturnType<typeof M.arcadeCabinet>;
  private tvs!: ReturnType<typeof M.tvStack>;
  private lilies: THREE.Object3D[] = [];
  private dockFrame!: Frame;
  private screenT = 0;
  private crtLines = ["pip@tiny-world ~ %", "> hello, world"];
  private tmp = new THREE.Vector3();

  constructor(progress: Progress) {
    for (const k in SPOTS) this.frames[k as SpotId] = frameAt(SPOTS[k as SpotId], FACING[k as SpotId]);
    this.landmarks();
    this.vegetation();
    this.lampsAlongPaths();
    this.collectibles(progress);
    for (const idea of progress.ideas) this.plantTree(idea.plot, idea.text, true);
    if (friend) this.lanterns(friend.ideas);
  }

  private lanternList: { g: THREE.Group; base: THREE.Vector3 }[] = [];

  /** A friend's ideas drift over the meadow as paper lanterns. */
  private lanterns(ideas: string[]) {
    const spots: [number, number][] = [[-3.4, 2.6], [3.6, 2.2], [-6, -0.4], [6, -1.6], [0.4, 7]];
    const colors = ["#ffb35a", "#ff8fb0", "#8fe3ff", "#c6a4ff", "#9dffb0"];
    ideas.forEach((text, i) => {
      const g = new THREE.Group();
      const glowMat = new THREE.MeshStandardMaterial({ color: colors[i % 5], emissive: colors[i % 5], emissiveIntensity: 0.8 });
      this.nightMats.push({ mat: glowMat, day: 0.7, night: 2.2 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), glowMat);
      body.scale.y = 1.12;
      const rib = (y: number) => part(new THREE.TorusGeometry(Math.sqrt(0.1156 - (y / 1.12) ** 2), 0.009, 4, 28), "#fff1d6", { p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
      const trim = new THREE.Mesh(merge([
        rib(-0.19), rib(0), rib(0.19),
        part(cyl(0.11, 0.13, 0.08, 14), "#c9433f", { p: [0, 0.39, 0] }),
        part(cyl(0.13, 0.11, 0.08, 14), "#c9433f", { p: [0, -0.39, 0] }),
        part(cyl(0.008, 0.008, 0.3, 4), "#ffd166", { p: [0, -0.56, 0] }),
        part(new THREE.ConeGeometry(0.07, 0.22, 8), "#ff6457", { p: [0, -0.8, 0] }),
      ]), MAT.solid);
      const tag = label(`💌 ${text.length > 30 ? text.slice(0, 29) + "…" : text}`, { size: 0.75 });
      tag.position.y = 0.78;
      g.add(body, trim, tag);
      const d = this.at("home", spots[i][0], spots[i][1]);
      place(g, d, this.frames.home.fwd, 2.3 + (i % 2) * 0.5);
      this.lanternList.push({ g, base: g.position.clone() });
      this.root.add(g);
    });
  }

  // ------------------------------------------------------------------ helpers
  at(spot: SpotId, x: number, z: number) {
    return offsetDir(this.frames[spot], x, z);
  }

  private anchor(name: string, obj: THREE.Object3D, x: number, y: number, z: number) {
    obj.updateMatrixWorld(true);
    this.emitters[name] = obj.localToWorld(new THREE.Vector3(x, y, z));
  }

  private put(obj: THREE.Object3D, spot: SpotId, x: number, z: number, o: { spin?: number; lift?: number; r?: number; scale?: number } = {}) {
    const d = this.at(spot, x, z);
    place(obj, d, this.frames[spot].fwd, o.lift ?? 0, o.spin ?? 0);
    if (o.scale) obj.scale.setScalar(o.scale);
    if (o.r) this.colliders.push({ dir: d, r: o.r });
    this.root.add(obj);
    return d;
  }

  groundHeight(d: THREE.Vector3) {
    let h = heightAt(d);
    const f = this.dockFrame;
    if (f && d.dot(f.up) > 0.9) {
      const x = d.dot(f.right) * R;
      const z = d.dot(f.fwd) * R;
      if (Math.abs(x) < 1.05 && z > 3.3 && z < 9.0) h = Math.max(h, WATER + 0.4);
    }
    return h;
  }

  private decal(spot: SpotId, radius: number, tex: THREE.Texture, lift: number, emissive = 0, x = 0, z = 0) {
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    if (emissive) {
      mat.emissive.set("#ffffff");
      mat.emissiveMap = tex;
      mat.emissiveIntensity = emissive;
    }
    const m = surfaceDisc(this.at(spot, x, z), this.frames[spot].fwd, radius, mat, lift);
    this.root.add(m);
    return m;
  }

  private tree(kind: M.TreeKind, spot: SpotId, x: number, z: number, scale = 1, seed = 1) {
    const m = new THREE.Mesh(M.treeGeo(kind, seed), MAT.sway);
    m.castShadow = m.receiveShadow = true;
    this.put(m, spot, x, z, { scale, lift: -0.08, spin: rand(0, 6), r: 0.42 * scale });
  }

  private sign(spot: SpotId, x: number, z: number, lines: string[], spin = 0) {
    this.put(M.signpost(lines), spot, x, z, { spin, r: 0.3, lift: -0.05 });
  }

  // ------------------------------------------------------------------ landmarks
  private landmarks() {
    const P = this.points;
    // ----- Home
    const home = M.house();
    this.put(home, "home", 0, -3.6, { lift: -0.06 });
    this.anchor("chimney", home, 0.95, 3.9, -0.6);
    this.colliders.push({ dir: this.at("home", -0.8, -3.6), r: 1.6 }, { dir: this.at("home", 0.8, -3.6), r: 1.6 });
    this.crt = M.crtComputer();
    P.crt = this.put(this.crt.group, "home", 3.7, -0.9, { spin: -0.55, r: 0.9 });
    P.mailbox = this.put(M.mailbox(), "home", -3.3, 0.6, { spin: 0.45, r: 0.35 });
    this.sign("home", -2.2, 4.3, ["🦆 Duck Pond", "🌱 Idea Garden", "☕ Java Cart"], 0.35);
    this.put(M.lampPost(), "home", 2.4, 2.9, { r: 0.2 });
    this.put(M.lampPost(), "home", -2.7, -1.7, { r: 0.2 });
    this.put(M.bench(), "home", -4.6, -2.2, { spin: 0.9, r: 0.7 });
    for (let i = -1; i <= 1; i++) this.put(M.fence(6), "home", i * 3.2 + 0.3, -7.4 + Math.abs(i) * 0.7, { spin: -i * 0.25 });
    this.tree("round", "home", -6.4, -4.6, 1.15, 1);
    this.tree("round", "home", 5.2, -5.4, 1.3, 2);
    this.tree("cherry", "home", 6.8, 1.8, 0.95, 3);
    this.tree("round", "home", -6.8, 2.8, 0.9, 4);
    const mosaic = canvasTex(256, 256, (c) => {
      const r = mulberry32(4);
      for (let i = 0; i < 150; i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 112;
        c.fillStyle = ["#f6e2bd", "#eacb99", "#fff0d3", "#e2bd8b"][i % 4];
        c.beginPath();
        c.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 13 + r() * 8, 10 + r() * 6, r() * 3, 0, 7);
        c.fill();
      }
      c.fillStyle = "#ff7a68";
      c.font = "900 70px 'Nunito Variable', sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("</>", 128, 132);
    });
    this.decal("home", 1.7, mosaic, 0.05, 0, 0.3, 1.4);
    P.spawn = this.at("home", 0.3, 1.5);

    // ----- Coffee & cat
    const cart = M.coffeeCart();
    P.coffee = this.put(cart, "coffee", 0, -0.4, { r: 1.15, lift: -0.04 });
    this.anchor("steam", cart, -0.45, 1.85, 0.1);
    this.cat = M.serverAndCat();
    P.cat = this.put(this.cat.group, "cat", 0, 0, { spin: 0.2, r: 0.72 });

    // ----- Idea garden
    const soil = canvasTex(512, 512, (c) => {
      const g = c.createRadialGradient(256, 256, 60, 256, 256, 252);
      g.addColorStop(0, "rgba(176,116,78,1)");
      g.addColorStop(0.82, "rgba(160,104,70,1)");
      g.addColorStop(1, "rgba(160,104,70,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 512);
      c.strokeStyle = "rgba(110,68,45,0.45)";
      c.lineWidth = 9;
      for (let r = 40; r < 220; r += 34) {
        c.beginPath();
        c.arc(256, 256, r, 0, 7);
        c.stroke();
      }
    });
    this.decal("garden", 4.3, soil, 0.04);
    const plotPos: [number, number][] = [[-2.7, 0.5], [-1.5, -2.1], [1.3, -2.2], [2.8, 0.3], [0.1, 0.3]];
    plotPos.forEach(([x, z]) => {
      const s = M.seedPlot();
      const dir = this.put(s.group, "garden", x, z);
      this.plots.push({ dir, group: s.group, marker: s.marker, sparkle: s.sparkle });
    });
    for (let i = -1; i <= 1; i++) this.put(M.fence(7), "garden", i * 3.6, -4.9 + Math.abs(i) * 1.1, { spin: -i * 0.42 });
    this.put(M.wateringCan(), "garden", -3.6, 2.5, { spin: 0.6 });
    this.sign("garden", 3.7, 3.2, ["🌱 Idea Garden"], -0.4);
    this.put(M.lampPost(), "garden", -4.4, -1.4, { r: 0.2 });
    this.put(M.lampPost(), "garden", 4.4, -1.4, { r: 0.2 });

    // ----- Duck pond
    this.dockFrame = this.frames.pond;
    const dockLen = 5.4;
    const dock = M.dock(dockLen);
    const dockDir = this.at("pond", 0, 9.0);
    const df = frameAt(dockDir, SPOTS.pond);
    dock.position.copy(dockDir).multiplyScalar(R + WATER + 0.3);
    dock.quaternion.copy(df.quat);
    this.root.add(dock);
    P.dock = this.at("pond", 0, 4.0);
    this.duck = M.duck();
    const duckDir = this.at("pond", -0.6, -0.9);
    place(this.duck, duckDir, SPOTS.home, 0, 0.3);
    this.duckBase.copy(duckDir).multiplyScalar(R + WATER - 0.12);
    this.duck.position.copy(this.duckBase);
    this.root.add(this.duck);
    this.colliders.push({ dir: duckDir, r: 1.45 });
    P.duck = duckDir;
    const pads: [number, number, boolean][] = [[2.6, -1.5, false], [3.8, 0.8, true], [-3.9, 1.3, true], [-2.8, -3.7, false], [1.0, -4.4, true], [-4.4, -1.6, false], [3.2, -3.4, false], [-1.8, 2.6, false], [4.6, -1.0, true]];
    pads.forEach(([x, z, fl], i) => {
      const pad = M.lilyPad(fl);
      const d = this.at("pond", x, z);
      place(pad, d, undefined, 0, i * 1.7);
      pad.position.copy(d).multiplyScalar(R + WATER + 0.06);
      pad.userData.base = pad.position.clone();
      this.lilies.push(pad);
      this.root.add(pad);
    });
    // cattails
    const reed = merge([
      part(cyl(0.02, 0.03, 0.95, 4), "#6fae5a", { p: [0, 0.45, 0], sway: 0.08, swayFrom: 0 }),
      part(cyl(0.065, 0.065, 0.28, 6), "#8a5a3c", { p: [0, 0.94, 0], sway: 0.08, swayFrom: 0 }),
      part(cyl(0.012, 0.012, 0.7, 3), "#8ecb63", { p: [0.12, 0.3, 0.03], r: [0, 0, -0.25], sway: 0.1, swayFrom: 0 }),
    ]);
    const reeds: THREE.Matrix4[] = [];
    for (let i = 0; i < 150; i++) {
      const a = rng() * Math.PI * 2;
      const rr = rand(5.8, 8.4);
      const x = Math.sin(a) * rr, z = Math.cos(a) * rr;
      if (z > 2 && Math.abs(x) < 2.6) continue;
      const d = this.at("pond", x, z);
      const h = heightAt(d);
      if (h < WATER - 0.35 || h > WATER + 0.3) continue;
      for (let k = 0; k < 3; k++) reeds.push(this.matrix(this.at("pond", x + rand(-0.3, 0.3), z + rand(-0.3, 0.3)), rand(0.7, 1.15), -0.05));
    }
    this.instanced(reed, MAT.sway, reeds, false);
    this.put(M.lampPost(), "pond", 1.6, 9.0, { r: 0.2 });
    this.sign("pond", -2.3, 9.2, ["🦆 Duck Pond", "🎣 Fishing →"], 0);
    this.put(M.bench(), "pond", -5.2, 7.6, { spin: 2.55, r: 0.7 });

    // ----- Cherry blossom grove
    this.tree("cherry", "cherry", 0, -2.2, 1.9, 7);
    this.tree("cherry", "cherry", -4.6, 0.4, 1.15, 8);
    this.tree("cherry", "cherry", 4.6, 1.0, 1.05, 9);
    this.tree("cherry", "cherry", -3.0, -5.2, 1.3, 10);
    this.tree("cherry", "cherry", 3.4, -5.4, 1.2, 11);
    this.put(M.bench(), "cherry", 2.0, 0.6, { spin: -0.5, r: 0.7 });
    this.put(M.lampPost(), "cherry", -2.2, 1.6, { r: 0.2 });
    const torii = merge([
      part(cyl(0.16, 0.19, 3.4, 10), "#e8503f", { p: [-1.6, 1.6, 0] }),
      part(cyl(0.16, 0.19, 3.4, 10), "#e8503f", { p: [1.6, 1.6, 0] }),
      part(new THREE.BoxGeometry(4.6, 0.3, 0.42), "#e8503f", { p: [0, 3.35, 0] }),
      part(new THREE.BoxGeometry(4.9, 0.16, 0.5), "#3b2f4a", { p: [0, 3.58, 0] }),
      part(new THREE.BoxGeometry(3.9, 0.2, 0.26), "#e8503f", { p: [0, 2.72, 0] }),
      part(new THREE.BoxGeometry(0.2, 0.5, 0.2), "#e8503f", { p: [0, 3.0, 0] }),
    ]);
    const toriiMesh = new THREE.Mesh(torii, MAT.solid);
    toriiMesh.castShadow = true;
    this.put(toriiMesh, "cherry", 0, 4.4);
    this.colliders.push({ dir: this.at("cherry", -1.6, 4.4), r: 0.25 }, { dir: this.at("cherry", 1.6, 4.4), r: 0.25 });

    // ----- Arcade plaza
    const grid = canvasTex(512, 512, (c) => {
      const g = c.createRadialGradient(256, 256, 20, 256, 256, 254);
      g.addColorStop(0, "rgba(98,56,150,0.98)");
      g.addColorStop(0.8, "rgba(66,38,112,0.96)");
      g.addColorStop(1, "rgba(66,38,112,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 512);
      c.save();
      c.beginPath();
      c.arc(256, 256, 226, 0, 7);
      c.clip();
      c.lineWidth = 3;
      for (let i = 0; i <= 512; i += 40) {
        c.strokeStyle = "rgba(255,106,213,0.75)";
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i, 512);
        c.stroke();
        c.strokeStyle = "rgba(95,240,255,0.55)";
        c.beginPath();
        c.moveTo(0, i);
        c.lineTo(512, i);
        c.stroke();
      }
      c.restore();
      c.strokeStyle = "#ff8ad8";
      c.lineWidth = 8;
      c.beginPath();
      c.arc(256, 256, 228, 0, 7);
      c.stroke();
    });
    this.decal("arcade", 6, grid, 0.05, 0.22);
    this.arcade = M.arcadeCabinet();
    P.arcade = this.put(this.arcade.group, "arcade", 0, -2.2, { r: 0.95 });
    this.tvs = M.tvStack();
    this.put(this.tvs.group, "arcade", -3.4, -1.3, { spin: 0.5, r: 0.85 });
    this.put(M.cassette(), "arcade", 3.5, -1.5, { spin: -0.5, r: 1.0 });
    this.put(M.neonSign("ARCADE", "#ff5fd2", 4.4), "arcade", 0, -4.3, { lift: 0.2 });
    this.put(M.lampPost(), "arcade", -4.4, 2.6, { r: 0.2 });
    this.put(M.lampPost(), "arcade", 4.4, 2.6, { r: 0.2 });

    // ----- Build hill
    this.windmill = M.windmill();
    P.windmill = this.put(this.windmill.group, "windmill", 0, -1.4, { lift: -0.1, r: 1.7 });
    for (const [x, z, s] of [[3.8, 0.8, 1], [4.6, -0.2, 0.85], [-4.2, -2.4, 1.05]]) {
      const bale = new THREE.Mesh(merge([part(cyl(0.6, 0.6, 0.85, 14), "#efc95c", { p: [0, 0.55, 0], r: [0, 0, Math.PI / 2] }), part(new THREE.TorusGeometry(0.6, 0.03, 4, 18), "#c99b35", { p: [0.2, 0.55, 0], r: [0, Math.PI / 2, 0] })]), MAT.solid);
      bale.castShadow = bale.receiveShadow = true;
      this.put(bale, "windmill", x, z, { scale: s, spin: x, r: 0.6 });
    }
    this.sign("windmill", -2.6, 3.0, ["🌬️ Build Hill"], 0.3);
    const red = M.redButton();
    this.redBtn = red.button;
    P.redbutton = this.put(red.group, "windmill", -4.6, 1.4, { spin: 0.5, r: 0.55 });

    // ----- Observatory
    this.observ = M.observatory();
    this.put(this.observ.group, "observatory", 0, -1.6, { lift: -0.12, r: 2.35 });
    P.observatory = this.at("observatory", 0, 1.4);
    this.put(M.lampPost(), "observatory", 3.0, 1.2, { r: 0.2 });
    this.sign("observatory", -3.1, 1.8, ["🔭 Stargaze"], 0.5);

    // ----- Launch pad
    const pad = canvasTex(512, 512, (c) => {
      c.fillStyle = "rgba(188,182,204,1)";
      c.beginPath();
      c.arc(256, 256, 250, 0, 7);
      c.fill();
      c.lineWidth = 26;
      for (let i = 0; i < 36; i++) {
        c.strokeStyle = i % 2 ? "#ffd447" : "#4d4666";
        c.beginPath();
        c.arc(256, 256, 232, (i / 36) * Math.PI * 2, ((i + 1) / 36) * Math.PI * 2);
        c.stroke();
      }
      c.strokeStyle = "rgba(255,255,255,0.85)";
      c.lineWidth = 8;
      c.beginPath();
      c.arc(256, 256, 130, 0, 7);
      c.stroke();
      c.fillStyle = "#fff";
      c.font = "900 54px 'Nunito Variable', sans-serif";
      c.textAlign = "center";
      c.fillText("v1.0", 256, 440);
    });
    this.decal("launch", 5.2, pad, 0.07);
    this.rocket = M.rocket();
    const rd = this.put(this.rocket.group, "launch", 0, -0.8, { lift: 0.05 });
    this.colliders.push({ dir: rd, r: 1.45 });
    this.rocketHome.pos.copy(this.rocket.group.position);
    this.rocketHome.quat.copy(this.rocket.group.quaternion);
    this.put(M.launchTower(), "launch", -2.6, -1.1, { r: 0.75 });
    this.launchConsole = M.console_("SHIP IT 🚀");
    P.launch = this.put(this.launchConsole.group, "launch", 0.8, 3.5, { r: 0.7 });
    this.put(M.lampPost(), "launch", -3.9, 3.3, { r: 0.2 });
    this.put(M.lampPost(), "launch", 3.9, 3.3, { r: 0.2 });

    // ----- Glowcap grove
    const capColors = ["#ff7ab8", "#8f7bff", "#3fd6c0", "#ffb35a", "#ff7ab8"];
    const giants: [number, number, number][] = [[-3.4, -2.2, 1.45], [3.6, -1.2, 1.1], [0.2, -4.6, 1.85], [4.4, 3.0, 0.75], [-4.4, 2.3, 0.85]];
    giants.forEach(([x, z, s], i) => {
      const g = new THREE.Group();
      const stem = new THREE.Mesh(merge([part(cyl(0.32, 0.55, 2.3, 12), "#f4e7da", { p: [0, 1.1, 0] }), part(cyl(1.3, 1.3, 0.08, 24), "#e7d3e8", { p: [0, 2.16, 0] })]), MAT.solid);
      stem.castShadow = true;
      const capMat = new THREE.MeshStandardMaterial({ color: capColors[i], emissive: capColors[i], emissiveIntensity: 0.15, roughness: 0.6 });
      this.nightMats.push({ mat: capMat, day: 0.12, night: 0.85 });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.55, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
      cap.scale.y = 0.72;
      cap.position.y = 2.15;
      cap.castShadow = true;
      const dots = new THREE.Group();
      const dotMat = new THREE.MeshStandardMaterial({ color: "#fff6ea", emissive: "#fff6ea", emissiveIntensity: 0.25 });
      this.nightMats.push({ mat: dotMat, day: 0.2, night: 1.6 });
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4, b = 0.25 + (k % 3) * 0.38;
        const dot = new THREE.Mesh(sphere(0.16, 10, 8), dotMat);
        dot.position.set(Math.sin(b) * Math.cos(a) * 1.55, 2.15 + Math.cos(b) * 1.55 * 0.72, Math.sin(b) * Math.sin(a) * 1.55);
        dot.scale.set(1, 0.45, 1);
        dot.lookAt(dot.position.x * 2, dot.position.y * 2 - 2.15, dot.position.z * 2);
        dot.rotateX(Math.PI / 2);
        dots.add(dot);
      }
      g.add(stem, cap, dots);
      this.put(g, "mushroom", x, z, { scale: s, r: 0.5 * s, lift: -0.1 });
    });
    this.sign("mushroom", 2.0, 3.4, ["🍄 Glowcap Grove"], -0.3);

    // ----- Cold start summit
    this.camp = M.campfire();
    P.campfire = this.put(this.camp.group, "snow", 0, 0.3, { r: 0.65 });
    this.anchor("fire", this.camp.group, 0, 1.0, 0);
    this.put(M.snowman(), "snow", 3.0, -0.8, { spin: -0.6, r: 0.6 });
    this.put(M.tent(), "snow", -2.6, -2.3, { spin: 0.65, r: 1.15 });
    this.put(M.lampPost(), "snow", 2.0, 2.6, { r: 0.2 });

    // ----- Cassette cove
    this.put(M.beachSet(), "beach", -0.6, 0.2, { r: 0.2 });
    this.boombox = M.boombox();
    P.boombox = this.put(this.boombox, "beach", 2.0, -0.6, { spin: -0.3, r: 0.8 });
    this.anchor("notes", this.boombox, 0, 1.2, 0.1);
    this.tree("palm", "beach", -4.0, -1.4, 1.2, 1);
    this.tree("palm", "beach", 4.6, -1.8, 1.0, 1);
    this.tree("palm", "beach", 0.4, -3.8, 1.35, 1);
    this.sign("beach", -2.4, -2.4, ["📼 Cassette Cove"], 0.4);

    // ----- Dark mode switch
    const sw = M.darkSwitch();
    this.rocker = sw.rocker;
    P.switch = this.put(sw.group, "switch", 0, 0, { r: 0.75, lift: -0.04 });
  }

  nightMats: { mat: THREE.MeshStandardMaterial; day: number; night: number }[] = [];

  // ------------------------------------------------------------------ vegetation
  private matrix(d: THREE.Vector3, scale: number, lift = 0, spin = rng() * 6.28) {
    const f = frameAt(d, this.tmp.set(0.3, 0.9, 0.2));
    const q = f.quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));
    return new THREE.Matrix4().compose(groundPoint(d, lift), q, new THREE.Vector3(scale, scale, scale));
  }

  private instanced(geo: THREE.BufferGeometry, mat: THREE.Material, matrices: THREE.Matrix4[], cast = true) {
    if (!matrices.length) return;
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = cast;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    this.root.add(im);
    return im;
  }

  private *fib(n: number, jitter: number) {
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.399963;
      yield new THREE.Vector3(Math.cos(a) * r + rand(-jitter, jitter), y + rand(-jitter, jitter), Math.sin(a) * r + rand(-jitter, jitter)).normalize();
    }
  }

  private clearOf(d: THREE.Vector3, pad = 0) {
    for (const [s, r] of KEEP) if (d.dot(s) > Math.cos((r + pad) / R)) return false;
    for (const b of BUGS) if (arcDist(d, this.at(b.spot, b.offset[0], b.offset[1])) < 1.4) return false;
    for (const m of MEMORIES) if (arcDist(d, this.at(m.spot, m.offset[0], m.offset[1])) < 1.8 + pad) return false;
    return true;
  }

  private vegetation() {
    const trees: Record<string, THREE.Matrix4[]> = {};
    const add = (key: string, m: THREE.Matrix4) => (trees[key] ??= []).push(m);
    for (const d of this.fib(330, 0.045)) {
      const h = heightAt(d);
      if (h < WATER + 0.3 || pathDistance(d) < 0.055 || !this.clearOf(d, 0.4)) continue;
      const forest = fbm(d.x * 3.3 + 9, d.y * 3.3, d.z * 3.3, 2);
      const snow = arcDist(d, SPOTS.snow) < 14;
      const cherry = arcDist(d, SPOTS.cherry) < 12;
      const beach = arcDist(d, COVE) < 13 && h < 0.35;
      const mush = arcDist(d, SPOTS.mushroom) < 10;
      const autumn = arcDist(d, SPOTS.windmill) < 13;
      const pine = arcDist(d, SPOTS.observatory) < 12 || forest > 0.32;
      if (!snow && !cherry && forest < -0.22) continue; // keep open meadows
      const v = rng();
      const key = snow ? "snowpine" : cherry ? `cherry${v < 0.5 ? 0 : 1}` : beach ? "palm" : mush ? "pine" : autumn && v < 0.65 ? "autumn" : pine ? "pine" : `round${v < 0.5 ? 0 : 1}`;
      const s = rand(0.72, 1.2);
      add(key, this.matrix(d, s, -0.1));
      this.colliders.push({ dir: d, r: 0.4 * s });
    }
    const kinds: Record<string, [M.TreeKind, number]> = {
      round0: ["round", 1], round1: ["round", 2], cherry0: ["cherry", 3], cherry1: ["cherry", 4],
      autumn: ["autumn", 5], pine: ["pine", 6], snowpine: ["snowpine", 7], palm: ["palm", 8],
    };
    for (const k in trees) this.instanced(M.treeGeo(...kinds[k]), MAT.sway, trees[k]);

    const bushes: THREE.Matrix4[][] = [[], []];
    for (const d of this.fib(260, 0.05)) {
      if (heightAt(d) < WATER + 0.3 || pathDistance(d) < 0.042 || !this.clearOf(d) || arcDist(d, SPOTS.snow) < 13) continue;
      bushes[rng() < 0.5 ? 0 : 1].push(this.matrix(d, rand(0.55, 1.15), -0.05));
    }
    this.instanced(M.bushGeo(1), MAT.sway, bushes[0]);
    this.instanced(M.bushGeo(2), MAT.sway, bushes[1]);

    const rocks: THREE.Matrix4[][] = [[], []];
    for (const d of this.fib(230, 0.07)) {
      if (heightAt(d) < WATER - 0.1 || pathDistance(d) < 0.04 || !this.clearOf(d)) continue;
      const s = rand(0.4, 1.15);
      rocks[rng() < 0.5 ? 0 : 1].push(this.matrix(d, s, -0.06));
      if (s > 0.75) this.colliders.push({ dir: d, r: 0.42 * s });
    }
    this.instanced(M.rockGeo(1), MAT.solid, rocks[0]);
    this.instanced(M.rockGeo(2), MAT.solid, rocks[1]);

    const flowerColors = ["#ff7aa8", "#ffd447", "#ffffff", "#b48bff", "#ff8a5c", "#73cfff"];
    const flowers: THREE.Matrix4[][] = flowerColors.map(() => []);
    const flatZones = [SPOTS.arcade, SPOTS.launch, SPOTS.garden];
    for (const c of this.fib(620, 0.06)) {
      if (arcDist(c, SPOTS.snow) < 13) continue;
      let color = Math.floor(rng() * flowerColors.length);
      if (arcDist(c, SPOTS.cherry) < 11) color = rng() < 0.6 ? 0 : 2;
      if (arcDist(c, SPOTS.mushroom) < 10) color = rng() < 0.5 ? 3 : 5;
      const f = frameAt(c);
      const n = 2 + Math.floor(rng() * 7);
      for (let i = 0; i < n; i++) {
        const d = offsetDir(f, rand(-1.1, 1.1), rand(-1.1, 1.1));
        if (heightAt(d) < WATER + 0.35 || pathDistance(d) < 0.032 || flatZones.some((z) => arcDist(d, z) < 5.8)) continue;
        flowers[color].push(this.matrix(d, rand(0.65, 1.15), -0.02));
      }
    }
    flowerColors.forEach((c, i) => this.instanced(M.flowerGeo(c, i === 1 ? "#ff9d3b" : "#ffd447"), MAT.grass, flowers[i], false));

    const grass: THREE.Matrix4[][] = [[], [], []];
    for (const d of this.fib(9000, 0.012)) {
      if (heightAt(d) < WATER + 0.32 || pathDistance(d) < 0.03) continue;
      if (arcDist(d, SPOTS.snow) < 12.5 || arcDist(d, SPOTS.arcade) < 6 || arcDist(d, SPOTS.launch) < 5.5 || arcDist(d, SPOTS.garden) < 4.4) continue;
      if (arcDist(d, this.points.spawn) < 1.8) continue;
      const kind = arcDist(d, SPOTS.mushroom) < 10 ? 2 : arcDist(d, SPOTS.windmill) < 10 ? 1 : 0;
      grass[kind].push(this.matrix(d, rand(0.6, 1.25)));
    }
    this.instanced(M.grassGeo(1), MAT.grass, grass[0], false);
    this.instanced(M.grassGeo(2, ["#ffdc6b", "#efc64e", "#ffe794"]), MAT.grass, grass[1], false);
    this.instanced(M.grassGeo(3, ["#5cc2a8", "#8d86d6", "#49a893"]), MAT.grass, grass[2], false);

    // little glowing mushrooms
    const caps: THREE.Matrix4[][] = [[], []];
    const f = this.frames.mushroom;
    for (let i = 0; i < 320; i++) {
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * 10.5;
      const d = offsetDir(f, Math.cos(a) * r, Math.sin(a) * r);
      if (heightAt(d) < WATER + 0.25 || pathDistance(d) < 0.03) continue;
      caps[i % 2].push(this.matrix(d, rand(0.6, 1.6), -0.02));
    }
    ["#5ff5e0", "#c38bff"].forEach((color, i) => {
      const mat = new THREE.MeshStandardMaterial({ color, emissive: color, roughness: 0.5 });
      this.nightMats.push({ mat, day: 0.25, night: 2.2 });
      this.instanced(M.mushroomStemGeo(), MAT.solid, caps[i], false);
      this.instanced(M.mushroomCapGeo(), mat, caps[i], false);
    });
  }

  private lampsAlongPaths() {
    const links: [SpotId, SpotId][] = [["home", "pond"], ["home", "coffee"], ["coffee", "cherry"], ["cherry", "arcade"], ["garden", "windmill"], ["garden", "observatory"], ["pond", "launch"], ["arcade", "beach"], ["observatory", "mushroom"], ["launch", "snow"], ["windmill", "switch"]];
    for (const [a, b] of links) {
      const A = SPOTS[a], B = SPOTS[b];
      const side = new THREE.Vector3().crossVectors(A, B).normalize();
      for (const t of [0.34, 0.66]) {
        const d = A.clone().lerp(B, t).normalize().addScaledVector(side, (1.35 / R) * (t < 0.5 ? 1 : -1)).normalize();
        if (heightAt(d) < WATER + 0.25 || !this.clearOf(d, -1.5)) continue;
        if (this.colliders.some((c) => arcDist(c.dir, d) < c.r + 0.35)) continue;
        const lamp = M.lampPost();
        place(lamp, d, A, -0.05);
        this.root.add(lamp);
        this.colliders.push({ dir: d, r: 0.2 });
      }
    }
  }

  private collectibles(progress: Progress) {
    for (const m of MEMORIES) {
      const dir = this.at(m.spot, m.offset[0], m.offset[1]);
      const f = M.floppy();
      place(f.group, dir, this.frames[m.spot].fwd);
      const base = Math.max(this.groundHeight(dir), WATER);
      f.group.position.copy(dir).multiplyScalar(R + base + 0.95);
      const taken = progress.memories.includes(m.id);
      f.group.visible = !taken;
      this.root.add(f.group);
      this.floppies.push({ id: m.id, dir, group: f.group, disk: f.disk, taken });
    }
  }

  plantTree(i: number, text: string, instant = false) {
    const plot = this.plots[i];
    if (!plot || plot.tree) return;
    const t = M.ideaTree(i);
    const tag = label(text.length > 34 ? text.slice(0, 33) + "…" : text, { size: 0.85 });
    tag.position.y = 3.25 + (i % 2) * 0.45;
    t.group.add(tag);
    t.group.position.copy(plot.group.position);
    t.group.quaternion.copy(plot.group.quaternion);
    t.group.scale.setScalar(instant ? 1 : 0.01);
    this.root.add(t.group);
    plot.marker.visible = false;
    plot.sparkle.visible = false;
    plot.tree = { group: t.group, orbs: t.orbs, grow: instant ? 1 : 0 };
    this.colliders.push({ dir: plot.dir, r: 0.3 });
  }

  randomIdea(taken: string[] = []) {
    const free = IDEAS.filter((i) => !taken.includes(i));
    const list = free.length ? free : IDEAS;
    return list[Math.floor(Math.random() * list.length)];
  }

  // ------------------------------------------------------------------ animation
  update(dt: number, t: number, night: number) {
    this.lanternList.forEach((l, i) => {
      const up = this.tmp.copy(l.base).normalize();
      l.g.position.copy(l.base).addScaledVector(up, Math.sin(t * 0.9 + i * 1.7) * 0.22);
    });
    for (const g of this.nightMats) g.mat.emissiveIntensity = THREE.MathUtils.lerp(g.day, g.night, night);
    this.windBoost = Math.max(0, this.windBoost - dt * 0.12);
    this.windmill.blades.rotation.z -= dt * (0.7 + this.windBoost * 7);
    this.observ.dome.rotation.y = Math.sin(t * 0.12) * 0.5;

    // cat
    this.catPurr = Math.max(0, this.catPurr - dt);
    const purr = this.catPurr > 0 ? Math.sin(t * 40) * 0.012 : 0;
    this.cat.cat.scale.set(1 + purr, 1 + Math.sin(t * 1.8) * 0.035 + purr, 1);
    this.cat.head.rotation.z = this.catPurr > 0 ? Math.sin(t * 5) * 0.14 : 0;
    this.cat.head.position.y = 0.42 + (this.catPurr > 0 ? 0.07 : Math.sin(t * 1.8) * 0.01);
    this.cat.tail.rotation.y = Math.sin(t * (this.catPurr > 0 ? 6 : 1.3)) * 0.22;
    this.cat.leds.forEach((l, i) => (l.emissiveIntensity = Math.sin(t * (3 + i * 1.7) + i) > 0 ? 2.5 : 0.2));

    // duck & pond
    this.duckHop = Math.max(0, this.duckHop - dt);
    const up = this.tmp.copy(this.duckBase).normalize();
    this.duck.position.copy(this.duckBase).addScaledVector(up, Math.sin(t * 1.4) * 0.07 + Math.sin(Math.min(1, this.duckHop) * Math.PI * 3) ** 2 * this.duckHop * 0.6);
    this.duck.rotateY(Math.sin(t * 0.3) * dt * 0.12);
    this.lilies.forEach((l, i) => {
      const base = l.userData.base as THREE.Vector3;
      l.position.copy(base).addScaledVector(up, Math.sin(t * 1.5 + i) * 0.025);
    });

    // fire
    this.camp.flames.forEach((f, i) => {
      f.scale.set(1 + Math.sin(t * 13 + i * 2) * 0.12, 1 + Math.sin(t * 9 + i) * 0.22 + Math.sin(t * 23 + i * 4) * 0.08, 1 + Math.cos(t * 11 + i) * 0.12);
      f.rotation.y = t * 2 + i;
    });
    this.camp.light.intensity = (3 + night * 9) * (1 + Math.sin(t * 17) * 0.08 + Math.sin(t * 7) * 0.1);

    // floppies & plots
    this.floppies.forEach((f, i) => {
      if (f.taken) return;
      f.disk.rotation.y = t * 1.6 + i;
      f.disk.position.y = Math.sin(t * 2.2 + i) * 0.16;
    });
    for (const p of this.plots) {
      p.sparkle.rotation.y = t * 2;
      p.sparkle.position.y = 0.8 + Math.sin(t * 2.4 + p.dir.x * 30) * 0.12;
      const tr = p.tree;
      if (!tr) continue;
      if (tr.grow < 1) {
        tr.grow = Math.min(1, tr.grow + dt / 2.4);
        const x = tr.grow;
        const elastic = x === 1 ? 1 : 1 + Math.pow(2, -9 * x) * Math.sin(((x * 10 - 0.75) * (2 * Math.PI)) / 3);
        tr.group.scale.setScalar(Math.max(0.01, elastic));
      }
      tr.orbs.forEach((o, k) => {
        const a = t * 0.7 + (k / tr.orbs.length) * Math.PI * 2;
        o.position.set(Math.cos(a) * (1.15 + Math.sin(t + k) * 0.15), 1.8 + Math.sin(t * 1.3 + k * 2) * 0.65, Math.sin(a) * (1.15 + Math.cos(t + k) * 0.15));
      });
    }

    // red button & boombox
    this.redPress = Math.max(0, this.redPress - dt * 2);
    this.redBtn.scale.y = 1 - this.redPress * 0.6;
    const beat = this.musicOn ? Math.pow(Math.max(0, Math.sin(t * Math.PI * 2.4)), 6) : 0;
    this.boombox.scale.set(1 + beat * 0.04, 1 - beat * 0.03, 1);

    // screens
    this.screenT += dt;
    if (this.screenT > 0.14) {
      this.screenT = 0;
      this.drawScreens(t);
    }
  }

  private crtTarget = "";
  private drawScreens(t: number) {
    const msgs = ["> npm run dream", "✓ compiled with love", "> git commit -m 'joy'", "> echo $HAPPINESS", "100%", "> pip --explore", "✓ 0 warnings (lol)"];
    const last = this.crtLines[this.crtLines.length - 1];
    if (this.crtTarget && last.length < this.crtTarget.length) this.crtLines[this.crtLines.length - 1] = this.crtTarget.slice(0, last.length + 2);
    else if (Math.random() < 0.08) {
      this.crtTarget = msgs[Math.floor(Math.random() * msgs.length)];
      this.crtLines.push("");
      if (this.crtLines.length > 6) this.crtLines.shift();
    }
    redraw(this.crt.tex, (c, w, h) => {
      c.fillStyle = "#08271c";
      c.fillRect(0, 0, w, h);
      c.font = "24px 'VT323', monospace";
      c.fillStyle = "#7dffb0";
      this.crtLines.forEach((l, i) => c.fillText(l, 12, 30 + i * 28));
      if (Math.floor(t * 2) % 2) c.fillRect(14 + c.measureText(this.crtLines[this.crtLines.length - 1]).width, 14 + (this.crtLines.length - 1) * 28, 11, 20);
      c.fillStyle = "rgba(0,0,0,0.18)";
      for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.6);
    });
    redraw(this.arcade.tex, (c, w, h) => {
      c.fillStyle = "#140f2a";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 18; i++) {
        c.fillStyle = "#6e66c0";
        c.fillRect((i * 47) % w, (i * 31 + t * 40) % h, 2, 2);
      }
      for (let i = 0; i < 4; i++) {
        const y = ((t * (28 + i * 9) + i * 40) % (h + 20)) - 10;
        c.fillStyle = i === 2 ? "#ff5d73" : "#5dff9b";
        c.fillRect(22 + i * 36, y, 10, 10);
      }
      const px = w / 2 + Math.sin(t * 1.7) * 52;
      c.fillStyle = "#fff0d8";
      c.fillRect(px - 10, h - 26, 20, 16);
      c.fillStyle = "#141030";
      c.fillRect(px - 7, h - 22, 14, 8);
      c.fillStyle = "#7ff6ff";
      c.fillRect(px - 5, h - 20, 3, 3);
      c.fillRect(px + 2, h - 20, 3, 3);
      c.font = "18px 'VT323', monospace";
      c.fillStyle = "#ffe066";
      if (Math.floor(t * 1.5) % 2) c.fillText("PRESS START", 40, 40);
    });
    this.tvs.screens.forEach((tex, i) => {
      redraw(tex, (c, w, h) => {
        if (i === 0) {
          ["#fff", "#ffe14d", "#4de3ff", "#54e06a", "#ff5fd2", "#ff5050", "#4a62ff"].forEach((col, k) => {
            c.fillStyle = col;
            c.fillRect((k * w) / 7, 0, w / 7 + 1, h);
          });
          c.fillStyle = "#000";
          c.fillRect(0, (t * 18) % h, w, 3);
        } else if (i === 1) {
          c.fillStyle = "#2a1c58";
          c.fillRect(0, 0, w, h);
          const s = 4 + (Math.floor(t * 3) % 2 ? 0.6 : 0);
          const heart = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
          c.fillStyle = "#ff6f91";
          heart.forEach((row, y) => [...row].forEach((v, x) => v === "1" && c.fillRect(32 - 3.5 * s + x * s, 24 - 3 * s + y * s, s, s)));
        } else {
          for (let y = 0; y < h; y += 3)
            for (let x = 0; x < w; x += 3) {
              const v = Math.floor(Math.random() * 230);
              c.fillStyle = `rgb(${v},${v},${v + 20})`;
              c.fillRect(x, y, 3, 3);
            }
          c.fillStyle = "rgba(0,0,0,0.55)";
          roundRect(c, 12, 16, 40, 16, 3);
          c.fill();
          c.fillStyle = "#fff";
          c.font = "16px 'VT323', monospace";
          c.fillText("CH 03", 17, 29);
        }
      });
    });
  }
}

