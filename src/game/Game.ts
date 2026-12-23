// The heart of "hello, world": game loop, player, interactions, agent mode and the big finale.
import * as THREE from "three";
import { Pip, type Activity } from "./agent";
import { AudioEngine, STATIONS } from "./audio";
import { Brain, type Goal } from "./brain";
import { CameraRig } from "./camera";
import { BUGS, CATCHES, CHATTER, CONSTELLATIONS, LETTERS, MEMORIES, ZONES, type SpotId } from "./content";
import { Bug, Butterfly, Flyers, tangentTo } from "./creatures";
import { Effects } from "./effects";
import { MAT, U } from "./materials";
import { R, SPOTS, WATER, arcDist, buildTerrain, buildWater, frameAt, offsetDir } from "./planet";
import { createPost } from "./post";
import { Sky, type Phase } from "./sky";
import * as S from "./store";
import { trackEvent } from "../lib/analytics";
import { World } from "./world";

const PI = Math.PI;

interface Interactable {
  id: string;
  dir: () => THREE.Vector3;
  range: number;
  icon: () => string;
  label: () => string;
  use: (byAgent: boolean) => void;
}

interface Finale {
  t: number;
  count: number;
  fw: number;
  confetti: boolean;
  photo: string;
}

export class Game {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private post;
  private world: World;
  private sky: Sky;
  private pip = new Pip();
  private effects: Effects;
  private flyers = new Flyers();
  private rig: CameraRig;
  readonly audio = new AudioEngine();
  private brain = new Brain();
  private bugs: Bug[] = [];
  private butterflies: Butterfly[] = [];
  private items: Interactable[] = [];
  private nearest: Interactable | null = null;

  private dir = new THREE.Vector3();
  private facing = new THREE.Vector3();
  private sunRef = new THREE.Vector3();
  private vel = 0;
  private vy = 0;
  private jumpH = 0;
  private baseH = 0;
  private swimming = false;
  private moveTarget: THREE.Vector3 | null = null;
  private pending: Interactable | null = null;
  private chase: Bug | null = null;
  private stuckT = 0;
  private lastStuck = new THREE.Vector3();
  private marker: THREE.Mesh;
  private markerT = 0;

  private keys = new Set<string>();
  private joy = { x: 0, y: 0 };
  private pointers = new Map<number, { x: number; y: number; sx: number; sy: number; t: number; moved: boolean }>();

  private t = 0;
  private last = performance.now();
  private raf = 0;
  private timers: { at: number; fn: () => void }[] = [];
  private act: { type: Activity; until: number } | null = null;
  private idleT = 0;
  private boost = 0;
  private lowGrav = 0;
  private stepDist = 0;
  private sayT = 0;
  private chatterT = 14;
  private zone: SpotId | null = null;
  private zoneSeen: Partial<Record<SpotId, number>> = {};
  private radar: HTMLCanvasElement | null = null;
  private radarT = 0;
  private persistT = 0;
  private fxT: Record<string, number> = {};
  private finale: Finale | null = null;
  private afterShip = false;
  private newStar: THREE.Vector3 | null = null;
  private rocketReady = false;
  private fpsT = 0;
  private fpsN = 0;
  private qualityChecks = 0;
  private observer: ResizeObserver;
  private disposers: (() => void)[] = [];
  private tmp = new THREE.Vector3();

  constructor(private host: HTMLElement, private bubble: HTMLDivElement) {
    const lowPower = window.matchMedia("(pointer: coarse)").matches || Math.min(window.innerWidth, window.innerHeight) < 560;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.5 : 1.75));
    this.renderer.setSize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    const canvas = this.renderer.domElement;
    canvas.style.touchAction = "none";
    canvas.style.display = "block";
    host.appendChild(canvas);

    const progress = S.getState().progress;
    this.world = new World(progress);
    this.scene.add(buildTerrain(MAT.terrain), buildWater(), this.world.root);
    this.sky = new Sky(this.renderer.getPixelRatio());
    this.effects = new Effects(this.renderer.getPixelRatio());
    this.scene.add(this.sky.group, this.pip.root, this.effects.group, this.flyers.group);

    for (const def of BUGS) {
      const dir = this.world.at(def.spot, def.offset[0], def.offset[1]);
      const bug = new Bug(def, dir);
      if (progress.bugs.includes(def.id)) {
        bug.done = true;
        bug.group.visible = false;
        const start = dir.clone().multiplyScalar(R + 1.5);
        this.addButterfly(def.color, start, dir, 0);
      }
      this.bugs.push(bug);
      this.scene.add(bug.group);
    }
    for (const id of progress.stars) this.sky.addConstellation(id, CONSTELLATIONS[id].points, SPOTS.observatory);
    this.rocketReady = S.fuelOf(progress) >= 100;

    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.46, 32),
      new THREE.MeshBasicMaterial({ color: "#fff6d8", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.scene.add(this.marker);

    this.rig = new CameraRig(canvas);
    this.post = createPost(this.renderer, this.scene, this.rig.camera, lowPower);

    // start: Pip napping in his meadow, facing the camera
    const home = this.world.frames.home;
    this.dir.copy(this.world.points.spawn);
    const f = frameAt(this.dir, home.fwd);
    this.facing.copy(f.fwd).applyAxisAngle(f.up, 0.25);
    this.rig.heading.copy(f.fwd).negate().applyAxisAngle(f.up, -0.42);
    this.sunRef.copy(f.fwd).applyAxisAngle(f.up, -0.3);
    this.baseH = this.world.groundHeight(this.dir);

    this.buildInteractables();
    this.bindInput(canvas);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }

  // ------------------------------------------------------------------ lifecycle
  dispose() {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.disposers.forEach((d) => d());
    this.audio.dispose();
    this.rig.dispose();
    this.post.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private resize() {
    const w = this.host.clientWidth || window.innerWidth;
    const h = this.host.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    const cam = this.rig.camera;
    cam.aspect = w / h;
    cam.fov = w < h ? 56 : 46;
    cam.updateProjectionMatrix();
    this.post.resize(w, h);
  }

  private after(seconds: number, fn: () => void) {
    this.timers.push({ at: this.t + seconds, fn });
  }

  private get playing() {
    return S.getState().screen === "playing";
  }

  begin(auto: boolean) {
    if (this.playing) return;
    this.audio.start();
    this.audio.setMuted(S.getState().muted);
    S.setState({ screen: "playing" });
    trackEvent("play", { mode: auto ? "agent" : "player" });
    this.rig.targetDist = 12.5;
    this.rig.pitch = 0.48;
    this.act = { type: "sleep", until: this.t + 0.7 };
    const p = S.getState().progress;
    S.logLine("$ pip boot --cozy", "cmd");
    this.after(0.5, () => S.logLine("✓ curiosity.dll loaded", "ok"));
    this.after(0.75, () => {
      this.act = null;
      this.pip.face("surprised", 0.8);
      this.audio.blip();
    });
    this.after(1.1, () => S.logLine("✓ coffee module ready", "ok"));
    this.after(1.6, () => {
      this.pip.face("happy", 2.4);
      this.pip.spin();
      this.audio.collect();
      this.say(p.playMs > 4000 ? "welcome back! i kept your butterflies 🦋" : "hello, world! ✨", 3.4);
      this.effects.burst(this.head(), 18, { tex: "spark", colors: ["#fff1a0", "#8ff6ff", "#ffb3d1"], speed: 3, size: 0.32, life: 1, additive: true, boost: 1.5 });
      const left = this.bugs.filter((b) => !b.done).length;
      S.logLine(left ? `> ${left} bugs detected on this planet` : "> 0 bugs. suspicious. enjoy it.", "warn");
      if (S.friend?.ideas.length) {
        S.logLine(`> received ${S.friend.ideas.length} idea lanterns from a friend 💌`, "pip");
        this.after(3.6, () => S.toast("💌", "A friend's ideas are floating here", "Look for the paper lanterns around your meadow.", 6000));
      }
      if (auto) this.setAgent(true);
      else {
        const touch = window.matchMedia("(pointer: coarse)").matches;
        S.toast("🎮", touch ? "Joystick or tap to walk" : "WASD or click to walk", touch ? "Swipe to look around · pinch to zoom" : "Drag to orbit · scroll to zoom · E to interact", 6500);
        this.after(5.5, () => {
          if (!S.getState().progress.bugs.length && !S.getState().agentMode) {
            this.pip.face("surprised", 1.2);
            this.say("psst… a bug by the signpost! walk into it 🐛", 4.5);
          }
        });
      }
    });
  }

  // ------------------------------------------------------------------ input
  private bindInput(canvas: HTMLCanvasElement) {
    const on = <K extends keyof WindowEventMap>(target: Window | HTMLElement, type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      target.addEventListener(type, fn as EventListener, opts);
      this.disposers.push(() => target.removeEventListener(type, fn as EventListener, opts));
    };
    on(window, "keydown", (e) => {
      const el = e.target as HTMLElement;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || e.metaKey || e.ctrlKey) return;
      const k = e.key.toLowerCase();
      if (!this.playing) {
        if (k === "enter" && el.tagName !== "BUTTON") this.begin(false);
        return;
      }
      const st = S.getState();
      if (st.modal) {
        if (k === "escape") this.closeModal();
        return;
      }
      if (k.startsWith("arrow") || k === " ") e.preventDefault();
      this.keys.add(k);
      if (e.repeat) return;
      if (k === "e" || (k === "enter" && el.tagName !== "BUTTON")) {
        e.preventDefault(); // don't let the key land in a freshly focused input
        this.interact();
      }
      else if (k === " ") this.jump();
      else if (k === "v") this.togglePlanetView();
      else if (k === "g") this.setAgent(!st.agentMode);
      else if (k === "m") this.toggleMute();
      else if (k === "t") this.cycleTime();
      else if (k === "p") this.setPhotoMode(!st.photoMode);
      else if (k === "h") this.openModal({ type: "help" });
      else if (k === "escape") {
        if (st.photoMode) this.setPhotoMode(false);
        else if (st.planetView) this.togglePlanetView();
      }
    });
    on(window, "keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    on(window, "blur", () => this.keys.clear());
    on(window, "pagehide", () => S.saveNow());

    on(canvas, "pointerdown", (e) => {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already gone */
      }
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false });
    });
    on(canvas, "pointermove", (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const other = a === p ? b : a;
        const before = Math.hypot(p.x - other.x, p.y - other.y);
        const now = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (now > 10) this.rig.zoom(before / now);
        p.moved = other.moved = true;
      } else {
        if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 7) p.moved = true;
        if (p.moved && !S.getState().cinematic) this.rig.drag(dx, dy, this.dir, this.t);
      }
      p.x = e.clientX;
      p.y = e.clientY;
    });
    const end = (e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      this.pointers.delete(e.pointerId);
      if (p && e.type === "pointerup" && !p.moved && performance.now() - p.t < 500) this.tap(e.clientX, e.clientY);
    };
    on(canvas, "pointerup", end);
    on(canvas, "pointercancel", end);
    on(
      canvas,
      "wheel",
      (e) => {
        e.preventDefault();
        if (!S.getState().cinematic) this.rig.zoom(Math.exp(e.deltaY * 0.0011));
      },
      { passive: false },
    );
  }

  private tap(x: number, y: number) {
    const st = S.getState();
    if (!this.playing || st.cinematic || st.modal || st.photoMode) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1), this.rig.camera);
    const ground = ray.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), R + 0.4), new THREE.Vector3());
    const limit = ground ? ground.distanceTo(ray.ray.origin) + 4 : Infinity;
    const hits = (p: THREE.Vector3, r: number) => ray.ray.distanceSqToPoint(p) < r * r && p.distanceTo(ray.ray.origin) < limit;

    // tap Pip himself for a little hello
    if (hits(this.pip.root.position.clone().addScaledVector(this.dir, 1.1), 0.9)) {
      this.poke();
      return;
    }
    const bug = this.bugs.find((b) => !b.done && hits(b.group.position.clone().addScaledVector(b.dir, 0.4), 0.95));
    if (bug) {
      this.setAgent(false);
      this.chase = bug;
      this.pending = null;
      this.moveTarget = bug.dir.clone();
      this.audio.click();
      return;
    }
    const item = this.items.find((i) => {
      const d = i.dir();
      return hits(d.clone().multiplyScalar(R + this.world.groundHeight(d) + 1), 1.25);
    });
    let target: THREE.Vector3 | null = null;
    if (item) {
      target = item.dir().clone();
      if (arcDist(this.dir, target) < item.range) {
        item.use(false);
        return;
      }
    } else if (ground) target = ground.clone().normalize();
    if (!target) return;
    this.setAgent(false);
    this.chase = null;
    this.pending = item ?? null;
    this.moveTarget = target;
    this.stuckT = 0;
    this.lastStuck.copy(this.dir);
    this.marker.position.copy(target).multiplyScalar(R + Math.max(this.world.groundHeight(target), WATER) + 0.14);
    this.marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), target);
    this.markerT = 1;
    this.audio.click();
  }

  private poke() {
    const faces = ["love", "wink", "star", "happy", "surprised"] as const;
    this.pip.face(faces[Math.floor(Math.random() * faces.length)], 1.6);
    this.pip.spin();
    this.audio.blip();
    this.say(CHATTER[Math.floor(Math.random() * CHATTER.length)], 2.4);
    this.effects.burst(this.head(), 6, { tex: "heart", color: "#ff7fae", speed: 2, size: 0.3, life: 1 });
  }

  // ------------------------------------------------------------------ public actions (UI)
  setJoystick(x: number, y: number) {
    this.joy.x = x;
    this.joy.y = y;
  }

  jump() {
    if (!this.playing || S.getState().cinematic || this.jumpH > 0.02) return;
    this.vy = this.lowGrav > 0 ? 9 : 7.4;
    this.jumpH = 0.021;
    this.act = null;
    this.idleT = 0;
    this.audio.jump();
  }

  interact() {
    const st = S.getState();
    if (!this.playing || st.modal || st.cinematic) return;
    if (this.nearest) {
      this.setAgent(false);
      this.nearest.use(false);
    }
  }

  setAgent(on: boolean) {
    if (S.getState().agentMode === on) return;
    S.setState({ agentMode: on });
    if (on) trackEvent("agent_mode");
    this.brain.reset();
    this.moveTarget = null;
    this.pending = null;
    this.chase = null;
    if (on) {
      this.act = null;
      S.logLine("$ pip agent --explore --be-delightful", "cmd");
      this.say("agent mode: engaged 🤖", 2.4);
      this.audio.blip();
    } else S.logLine("human took the wheel. hi!", "pip");
  }

  togglePlanetView() {
    if (!this.playing || S.getState().cinematic) return;
    const on = !this.rig.planet;
    this.rig.setPlanet(on, this.dir);
    S.setState({ planetView: on, banner: null });
    this.audio.whoosh();
  }

  cycleTime() {
    const order: Phase[] = ["golden", "night", "dawn", "day"];
    const next = order[(order.indexOf(this.sky.phase) + 1) % order.length];
    this.sky.goTo(next);
    this.audio.toggle(next === "night");
    S.toast(next === "night" ? "🌙" : next === "dawn" ? "🌅" : next === "day" ? "☀️" : "🌇", next === "golden" ? "Golden hour" : next === "night" ? "Night" : next === "dawn" ? "Dawn" : "Daytime", undefined, 1800);
  }

  toggleMute() {
    const muted = !S.getState().muted;
    S.setState({ muted });
    this.audio.setMuted(muted);
  }

  setPhotoMode(on: boolean) {
    if (!this.playing || S.getState().cinematic) return;
    S.setState({ photoMode: on, prompt: null });
    this.post.final.uniforms.uFilter.value = on ? S.getState().filter : 0;
    if (!on) S.setState({ filter: 0 });
    this.audio.click();
  }

  setFilter(i: number) {
    S.setState({ filter: i });
    this.post.final.uniforms.uFilter.value = i;
    this.audio.click();
  }

  takePhoto() {
    const image = this.snapshot();
    this.pip.face("wink", 1.4);
    this.audio.bite();
    S.setState({ modal: { type: "postcard", image, kind: "photo" } });
    trackEvent("photo_taken");
  }

  private snapshot() {
    this.post.composer.render();
    return this.renderer.domElement.toDataURL("image/jpeg", 0.93);
  }

  openModal(modal: S.Modal) {
    this.keys.clear();
    this.joy.x = this.joy.y = 0;
    this.moveTarget = null;
    this.pending = null;
    S.setState({ modal, prompt: null });
    if (modal.type === "help") trackEvent("help_opened");
  }

  closeModal() {
    const modal = S.getState().modal;
    if (!modal) return;
    S.setState({ modal: null });
    this.audio.click();
    if (modal.type === "fishing" || modal.type === "duck") this.act = null;
    if (modal.type === "postcard" && modal.kind === "ship") this.endFinale();
    if (modal.type === "stars") {
      this.act = null;
      if (this.newStar) this.lookAtSky(this.newStar);
      this.newStar = null;
    }
  }

  private lookAtSky(center: THREE.Vector3) {
    const up = this.dir.clone();
    const flat = center.clone().addScaledVector(up, -center.dot(up)).normalize();
    const feet = this.pip.root.position.clone();
    const pos = feet.clone().addScaledVector(up, 2.4).addScaledVector(flat, -7);
    const look = pos.clone().addScaledVector(center, 20);
    this.rig.shot = { pos, look, up, speed: 2.2 };
    this.pip.face("star", 4);
    this.say("look! it's up there ✨", 3.5);
    this.after(5.5, () => {
      if (!this.finale && !this.afterShip) this.rig.shot = null;
    });
  }

  private freshIdea() {
    return this.world.randomIdea(S.getState().progress.ideas.map((i) => i.text));
  }

  plantIdea(plot: number, text: string) {
    const clean = text.trim().slice(0, 60) || this.freshIdea();
    if (S.getState().progress.ideas.some((i) => i.plot === plot)) return;
    this.world.plantTree(plot, clean);
    S.updateProgress((p) => ({ ideas: [...p.ideas, { plot, text: clean }] }));
    trackEvent("idea_planted", { count: S.getState().progress.ideas.length });
    this.audio.plant();
    this.pip.face("love", 2.5);
    this.say("it's growing!! 🌱", 2.6);
    const pos = this.world.plots[plot].dir.clone().multiplyScalar(R + this.world.groundHeight(this.world.plots[plot].dir) + 1.2);
    this.effects.burst(pos, 30, { tex: "spark", colors: ["#aaffc8", "#fff1a0", "#ffc4e8"], speed: 3.5, size: 0.3, life: 1.3, additive: true, boost: 1.4 });
    S.commit(`feat: plant "${clean}"`);
    S.toast("🌱", "Idea planted", clean);
    if (S.getState().progress.ideas.length === 5) S.toast("🏆", "Idea Machine", "Five new things exist in the world now.", 5000);
    this.checkRocket();
  }

  landFish(index: number) {
    const c = CATCHES[index];
    S.updateProgress((p) => ({ fish: [...p.fish, c.name] }));
    trackEvent("fish_caught", { count: S.getState().progress.fish.length });
    this.audio.collect();
    this.pip.face("star", 2);
    S.commit(`chore: caught ${c.name.toLowerCase()} ${c.icon}`);
    if (S.getState().progress.fish.length === 3) S.toast("🏆", "Master Angler", "Three very questionable catches.", 5000);
    this.checkRocket();
  }

  finishArcade(score: number) {
    const p = S.getState().progress;
    const win = score >= 15;
    S.updateProgress(() => ({ arcadeBest: Math.max(p.arcadeBest, score), arcadeWon: p.arcadeWon || win }));
    if (win && !p.arcadeWon) {
      trackEvent("arcade_won", { score });
      S.commit(`perf: high score of ${score} in Commit Catcher`);
      S.toast("🕹️", "High Score!", "The cabinet plays a tiny victory song.");
      this.audio.fanfare();
      this.effects.confetti(this.head(), 90, 6);
      this.checkRocket();
    }
  }

  completeStars(id: number) {
    if (S.getState().progress.stars.includes(id)) return;
    this.newStar = this.sky.addConstellation(id, CONSTELLATIONS[id].points, SPOTS.observatory);
    S.updateProgress((p) => ({ stars: [...p.stars, id] }));
    trackEvent("constellation_done", { count: S.getState().progress.stars.length });
    S.commit(`feat: discovered ${CONSTELLATIONS[id].name}`);
    this.audio.collect();
    if (S.getState().progress.stars.length === 3) S.toast("🏆", "Astronomer", "The night sky has your doodles in it now.", 5000);
    this.checkRocket();
  }

  finishDuck() {
    this.world.duckHop = 1;
    this.audio.quack();
    this.pip.face("love", 2.5);
    this.say("thank you, duck. 🥹", 3);
    this.effects.burst(this.head(), 16, { tex: "heart", color: "#ff8fbd", speed: 3, size: 0.34, life: 1.4 });
    if (S.getState().progress.duck) return;
    S.updateProgress(() => ({ duck: true }));
    trackEvent("duck_debugged");
    S.commit("refactor: explained it to the duck");
    S.toast("🦆", "Rubber Duck Debugging", "The duck accepts payment in bread.");
    this.checkRocket();
  }

  playSfx(name: "click" | "blip" | "bite" | "splash" | "collect" | "lose" | "star" | "quack" | "fix") {
    this.audio[name]();
  }

  private flag(key: string, commitMsg: string) {
    if (S.getState().progress.flags[key]) return;
    S.updateProgress((p) => ({ flags: { ...p.flags, [key]: true } }));
    S.commit(commitMsg);
    this.checkRocket();
  }

  private checkRocket() {
    const fuel = S.fuelOf(S.getState().progress);
    if (fuel >= 100 && !this.rocketReady) {
      this.rocketReady = true;
      this.after(1.2, () => {
        S.toast("🚀", "Rocket fully fueled!", "Head to the Launch Pad and SHIP IT.", 7000);
        S.logLine("✓ all systems go. rocket is waiting at the Launch Pad", "ok");
        this.audio.fanfare();
        this.say("the rocket's ready!! 🚀", 4);
      });
    }
  }

  // ------------------------------------------------------------------ interactions
  private buildInteractables() {
    const P = this.world.points;
    const add = (id: string, dir: () => THREE.Vector3, range: number, icon: string | (() => string), label: string | (() => string), use: (byAgent: boolean) => void) => {
      this.items.push({ id, dir, range, icon: typeof icon === "string" ? () => icon : icon, label: typeof label === "string" ? () => label : label, use });
    };
    const prog = () => S.getState().progress;
    const sparkle = (dir: THREE.Vector3, colors: string[]) =>
      this.effects.burst(dir.clone().multiplyScalar(R + this.world.groundHeight(dir) + 1.6), 14, { tex: "spark", colors, speed: 3, size: 0.3, life: 1, additive: true, boost: 1.5 });

    add("crt", () => P.crt, 2.2, "💻", "Read the terminal", (agent) => {
      if (agent) S.logLine("$ cat README.md → 'be curious. be kind. ship it.'", "cmd");
      else this.openModal({ type: "help" });
    });
    add("mailbox", () => P.mailbox, 1.8, "📬", "Check the mail", (agent) => {
      const index = Math.floor(Math.random() * LETTERS.length);
      this.audio.blip();
      if (agent) {
        S.logLine(`mail from ${LETTERS[index].from}: "${LETTERS[index].text}"`, "pip");
        this.say("aww, i got mail 💌", 3);
      } else this.openModal({ type: "letter", index });
      this.flag("mailbox", "docs: read a kind letter");
    });
    add("cat", () => P.cat, 2.1, "🐈", "Pet the cat", () => {
      this.world.catPurr = 2.6;
      this.audio.meow();
      this.pip.face("love", 2.4);
      const at = P.cat.clone().multiplyScalar(R + this.world.groundHeight(P.cat) + 2.4);
      this.effects.burst(at, 9, { tex: "heart", color: "#ff7fae", speed: 2.2, size: 0.34, life: 1.4 });
      const first = prog().pets === 0;
      S.updateProgress((p) => ({ pets: p.pets + 1 }));
      this.say(["purrr…", "who's a good server cat", "she approves your PR", "warm. like the CPU."][prog().pets % 4], 2.2);
      if (first) {
        trackEvent("cat_petted");
        S.commit("chore: pet the cat (critical path)");
        this.checkRocket();
      }
      if (prog().pets === 10) S.toast("🏆", "Cat Person", "10 pets. The cat has filed no issues.", 5000);
    });
    add("coffee", () => P.coffee, 2.4, "☕", "Drink a coffee", () => {
      this.act = { type: "sip", until: this.t + 1.5 };
      this.audio.sip();
      const first = prog().coffees === 0;
      S.updateProgress((p) => ({ coffees: p.coffees + 1 }));
      this.after(1.4, () => {
        this.boost = 16;
        this.pip.face("star", 2);
        this.say(prog().coffees >= 3 ? "I CAN SEE SOUNDS" : "+caffeine! zoomies ⚡", 2.8);
      });
      S.toast("☕", "+Caffeine", "Speed boost for 16 seconds.", 2600);
      if (first) {
        trackEvent("coffee_boost");
        S.commit("chore: acquired coffee");
        this.checkRocket();
      }
      if (prog().coffees === 3) S.toast("🏆", "Overcaffeinated", "Pip's antenna is vibrating.", 5000);
    });
    this.world.plots.forEach((plot, i) => {
      const planted = () => prog().ideas.find((x) => x.plot === i);
      add(`plot${i}`, () => plot.dir, 1.5, () => (planted() ? "🌳" : "🌱"), () => (planted() ? "Admire your idea" : "Plant an idea"), (agent) => {
        const idea = planted();
        if (idea) {
          this.pip.face("love", 2);
          this.say(`“${idea.text}” 💚`, 3.2);
          sparkle(plot.dir, ["#aaffc8", "#fff1a0"]);
        } else if (agent) this.plantIdea(i, this.freshIdea());
        else this.openModal({ type: "idea", plot: i });
      });
    });
    add("fish", () => P.dock, 1.7, "🎣", "Go fishing", (agent) => {
      this.facing.copy(tangentTo(this.dir, this.world.frames.pond.up));
      this.act = { type: "fish", until: this.t + (agent ? 4.2 : 999) };
      this.audio.splash();
      if (agent) {
        this.say("fishing for pull requests…", 3);
        this.after(4, () => {
          if (!S.getState().agentMode) return;
          const i = Math.floor(Math.random() * CATCHES.length);
          this.landFish(i);
          this.say(`caught: ${CATCHES[i].name} ${CATCHES[i].icon}`, 3);
        });
      } else this.openModal({ type: "fishing" });
    });
    add("duck", () => P.duck, 5.4, "🦆", "Talk to the duck", (agent) => {
      this.facing.copy(tangentTo(this.dir, P.duck));
      this.audio.quack();
      this.world.duckHop = 0.8;
      if (!agent) {
        this.act = { type: "sit", until: this.t + 999 };
        this.openModal({ type: "duck" });
        return;
      }
      this.act = { type: "sit", until: this.t + 7 };
      this.say("duck, my code doesn't work.", 2.2);
      this.after(2.3, () => this.audio.quack());
      this.after(3.2, () => this.say("…did i save the file?", 2));
      this.after(5.4, () => {
        if (S.getState().agentMode) this.finishDuck();
      });
    });
    add("arcade", () => P.arcade, 2.3, "🕹️", "Play Commit Catcher", (agent) => {
      if (agent) return;
      this.openModal({ type: "arcade" });
    });
    add("observatory", () => P.observatory, 2.4, "🔭", "Stargaze", (agent) => {
      if (agent) return;
      if (this.sky.phase !== "night") this.sky.goTo("night");
      this.act = { type: "sit", until: this.t + 999 };
      this.openModal({ type: "stars" });
    });
    add("switch", () => P.switch, 2.1, "🌗", () => (this.sky.phase === "night" ? "Switch to light mode" : "Switch to dark mode"), () => {
      const night = this.sky.phase === "night";
      this.sky.goTo(night ? "day" : "night");
      this.audio.toggle(!night);
      this.pip.face(night ? "dizzy" : "happy", 1.8);
      this.say(night ? "AAAA, bright mode" : "finally. my eyes. 😌", 2.8);
      this.flag("darkmode", "feat: add dark mode (finally)");
    });
    add("windmill", () => P.windmill, 3.1, "🌬️", "Run the build", () => {
      this.world.windBoost = 1;
      this.audio.plant();
      this.say("npm run build… ⏳", 1.6);
      this.after(1.8, () => {
        S.toast("✅", "build passing", "compiled the breeze in 1.2s");
        S.logLine("✓ built in 1.2s · 0 errors · 1 very happy windmill", "ok");
        this.pip.face("happy", 2);
        sparkle(P.windmill, ["#aaffc8", "#ffffff"]);
      });
      this.flag("windmill", "ci: the windmill build is green");
    });
    add("campfire", () => P.campfire, 2.2, "🔥", "Warm up", () => {
      this.facing.copy(tangentTo(this.dir, P.campfire));
      this.act = { type: "sit", until: this.t + 8 };
      this.pip.face("happy", 3);
      this.say("warming my circuits…", 2.8);
      this.after(3.4, () => this.say("this is nice. no notifications.", 3));
      this.flag("campfire", "chore: rested by the campfire");
    });
    add("boombox", () => P.boombox, 2.1, "📼", "Change the tape", () => {
      this.audio.station = (this.audio.station + 1) % STATIONS.length;
      this.world.musicOn = this.audio.station !== 3;
      this.audio.click();
      this.pip.face("happy", 2);
      S.toast("📻", STATIONS[this.audio.station], "Now playing", 2400);
      this.flag("boombox", "style: changed the vibe");
    });
    add("redbutton", () => P.redbutton, 1.8, "🔴", "DO NOT PRESS", () => {
      this.lowGrav = 16;
      this.world.redPress = 1;
      this.audio.whoosh();
      this.effects.confetti(P.redbutton.clone().multiplyScalar(R + 3), 130, 8);
      this.pip.face("surprised", 1.2);
      this.say("you had ONE job 😂", 2.6);
      S.toast("🌕", "Low gravity enabled", "Press jump. Trust me.", 4200);
      this.after(0.7, () => this.jump());
      this.flag("redbutton", "revert: nothing. (pressed it anyway)");
    });
    add("launch", () => P.launch, 2.2, "🚀", () => (S.fuelOf(prog()) >= 100 ? "SHIP IT!" : "Inspect the rocket"), (agent) => {
      const fuel = S.fuelOf(prog());
      if (fuel >= 100) {
        if (agent) {
          this.say("final deploy needs human approval 🫡", 4);
          S.logLine("⚠ deploy gate: waiting for a human to press SHIP IT", "warn");
        } else this.ship();
      } else {
        this.audio.lose();
        this.pip.face("think", 2);
        this.say(`rocket fuel: ${fuel}% — more joy needed!`, 3.2);
        S.toast("🚀", `Rocket fuel ${fuel}%`, "Fix bugs, find memories and plant ideas to fill it.");
      }
    });
  }

  private goals(): Goal[] {
    const p = S.getState().progress;
    const out: Goal[] = [];
    for (const bug of this.bugs)
      if (!bug.done)
        out.push({ id: `bug${bug.def.id}`, plan: `debug "${bug.def.name}" 🐛`, dir: () => bug.dir, range: 0.8, weight: 0.8, alive: () => !bug.done, act: () => ({ wait: 0.8 }) });
    for (const f of this.world.floppies)
      if (!f.taken) out.push({ id: `mem${f.id}`, plan: `recover ${MEMORIES[f.id].title} 💾`, dir: () => f.dir, range: 0.8, weight: 0.85, alive: () => !f.taken, act: () => ({ wait: 1.4 }) });
    const use = (id: string, plan: string, weight: number, wait: number, alive: () => boolean, activity?: Activity, goalDir?: THREE.Vector3) => {
      const it = this.items.find((i) => i.id === id)!;
      if (!alive()) return;
      out.push({
        id, plan, weight, alive,
        dir: goalDir ? () => goalDir : it.dir,
        range: goalDir ? 1.1 : Math.min(it.range - 0.15, 2.4),
        act: () => {
          it.use(true);
          return { wait, activity };
        },
      });
    };
    const pr = () => S.getState().progress;
    this.world.plots.forEach((_, i) => use(`plot${i}`, "plant a new idea 🌱", 0.9, 2.6, () => !pr().ideas.some((x) => x.plot === i)));
    use("cat", "pet the cat (critical path) 🐈", 0.8, 2.6, () => pr().pets === 0);
    use("coffee", "acquire coffee ☕", 0.9, 1.8, () => pr().coffees === 0);
    use("mailbox", "check the mail 📬", 1.0, 2.2, () => !pr().flags.mailbox);
    use("fish", "fish for pull requests 🎣", 1.2, 4.6, () => pr().fish.length < 3, "fish");
    use("duck", "consult the rubber duck 🦆", 1.15, 6.8, () => !pr().duck, "sit", this.world.points.dock);
    use("campfire", "warm circuits by the fire 🔥", 1.2, 7, () => !pr().flags.campfire, "sit");
    use("windmill", "run the build 🌬️", 1.2, 3, () => !pr().flags.windmill);
    use("boombox", "flip the tape 📼", 1.3, 2, () => !pr().flags.boombox);
    use("switch", "enable dark mode 🌙", 1.45, 3, () => !pr().flags.darkmode);
    use("redbutton", "press the button (don't) 🔴", 1.55, 3, () => !pr().flags.redbutton);
    use("launch", "request deploy approval 🚀", 0.5, 7, () => S.fuelOf(pr()) >= 100, "sit");
    if (!out.length || (out.length === 1 && out[0].id === "launch" && Math.random() < 0.6)) {
      const spot = ZONES[Math.floor(Math.random() * ZONES.length)];
      const d = offsetDir(this.world.frames[spot.id], 1.5, 3);
      const born = this.t;
      out.length = 0;
      out.push({ id: `wander-${spot.id}-${Math.floor(born)}`, plan: `enjoy the view at ${spot.name} ${spot.icon}`, dir: () => d, range: 2, weight: 1, alive: () => this.t - born < 45, act: () => ({ wait: 5, activity: p.playMs % 2 ? "code" : "sit" }) });
    }
    return out;
  }

  // ------------------------------------------------------------------ loop
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const raw = (now - this.last) / 1000;
    this.last = now;
    this.adaptQuality(raw);
    // substep on slow devices so the game never drops into slow motion
    let left = Math.min(0.15, Math.max(0.001, raw));
    while (left > 0.0005) {
      const dt = Math.min(0.05, left);
      left -= dt;
      this.update(dt);
    }
    this.post.final.uniforms.uTime.value = this.t % 100;
    this.post.composer.render();
  };

  private adaptQuality(raw: number) {
    if (!this.playing || this.qualityChecks >= 2 || raw > 1 || document.hidden) return;
    this.fpsT += raw;
    this.fpsN++;
    if (this.fpsT < 5) return;
    const avg = this.fpsT / this.fpsN;
    this.fpsT = this.fpsN = 0;
    this.qualityChecks++;
    if (avg > 1 / 36) {
      this.renderer.setPixelRatio(Math.max(0.85, this.renderer.getPixelRatio() * 0.72));
      this.resize();
    }
  }

  private update(dt: number) {
    this.t += dt;
    const t = this.t;
    for (let i = this.timers.length - 1; i >= 0; i--) {
      if (this.timers[i].at <= t) {
        const [timer] = this.timers.splice(i, 1);
        timer.fn();
      }
    }
    const st = S.getState();
    const playing = st.screen === "playing";
    const frozen = !playing || !!st.modal || st.cinematic;
    this.boost = Math.max(0, this.boost - dt);
    this.lowGrav = Math.max(0, this.lowGrav - dt);

    this.updatePlayer(dt, frozen);

    const pipPos = this.pip.root.position;
    const busy = st.cinematic;
    for (const bug of this.bugs) {
      if (bug.done) continue;
      bug.update(dt, t, this.dir, this.world.colliders, !st.photoMode);
      if (playing && !busy && bug.catchable && arcDist(this.dir, bug.dir) < 1.2 && this.jumpH < 1.8) this.catchBug(bug);
    }
    for (const b of this.butterflies) b.update(dt, t, pipPos, this.dir);
    if (playing && !busy) {
      for (const f of this.world.floppies)
        if (!f.taken && arcDist(this.dir, f.dir) < 1.3 && this.jumpH < 2) this.collectMemory(f.id);
    }

    if (this.finale) this.updateFinale(dt);
    else if (this.afterShip && Math.random() < dt * 1.6) this.randomFirework();

    this.world.update(dt, t, this.sky.night);
    this.world.rocker.rotation.x += ((this.sky.phase === "night" ? 0.22 : -0.22) - this.world.rocker.rotation.x) * Math.min(1, dt * 10);
    if (!playing) this.rig.heading.applyAxisAngle(this.dir, dt * 0.045);
    this.rig.update(dt, pipPos, this.dir);
    this.updateHole(st.cinematic || this.rig.planet);
    this.sky.update(dt, t, this.rig.camera, this.dir, this.sunRef, pipPos, this.rig.planet ? 60 : this.rig.dist);
    this.effects.update(dt, t, this.sky.night);
    this.flyers.update(t);
    U.time.value = t;
    U.player.value.copy(pipPos).addScaledVector(this.dir, 0.2);
    this.ambient(dt);

    if (playing) {
      this.updatePrompt(frozen || st.agentMode || st.photoMode);
      this.updateZone();
      this.persistT += dt;
      if (this.persistT > 5 && !document.hidden) {
        const add = this.persistT * 1000;
        this.persistT = 0;
        S.updateProgress((p) => ({ playMs: p.playMs + add }));
      }
      this.chatterT -= dt;
      if (this.chatterT <= 0) {
        this.chatterT = 16 + Math.random() * 18;
        if (!frozen && this.sayT <= 0) this.say(CHATTER[Math.floor(Math.random() * CHATTER.length)], 2.6);
      }
      this.radarT -= dt;
      if (this.radarT <= 0) {
        this.radarT = 0.1;
        this.drawRadar();
      }
    }
    this.updateBubble(dt, st.photoMode);
    this.audio.setNight(this.sky.night);
    if (this.sky.phase !== st.phase) S.setState({ phase: this.sky.phase });
  }

  private updateHole(off: boolean) {
    if (off) {
      U.hole.value.w = 0;
      return;
    }
    const cam = this.rig.camera;
    cam.updateMatrixWorld();
    const p = this.tmp.copy(this.pip.root.position).addScaledVector(this.dir, 0.95);
    const depth = -p.clone().applyMatrix4(cam.matrixWorldInverse).z;
    p.project(cam);
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const radius = (size.y * 1.5) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * Math.max(4, depth));
    U.hole.value.set((p.x * 0.5 + 0.5) * size.x, (p.y * 0.5 + 0.5) * size.y, depth, radius);
  }

  private updatePlayer(dt: number, frozen: boolean) {
    const up = this.dir;
    const st = S.getState();
    let move: THREE.Vector3 | null = null;
    let mag = 1;
    let run = false;
    if (!frozen) {
      let ix = (this.keys.has("d") || this.keys.has("arrowright") ? 1 : 0) - (this.keys.has("a") || this.keys.has("arrowleft") ? 1 : 0) + this.joy.x;
      let iz = (this.keys.has("w") || this.keys.has("arrowup") ? 1 : 0) - (this.keys.has("s") || this.keys.has("arrowdown") ? 1 : 0) + this.joy.y;
      const len = Math.hypot(ix, iz);
      if (len > 0.15) {
        if (st.agentMode) this.setAgent(false);
        this.moveTarget = null;
        this.pending = null;
        this.chase = null;
        ix /= Math.max(1, len);
        iz /= Math.max(1, len);
        const fwd = this.rig.planet ? this.facing.clone() : this.rig.heading.clone().addScaledVector(up, -this.rig.heading.dot(up)).normalize();
        const right = new THREE.Vector3().crossVectors(fwd, up).normalize();
        move = fwd.multiplyScalar(iz).addScaledVector(right, ix).normalize();
        mag = Math.min(1, len);
        run = this.keys.has("shift") || (Math.hypot(this.joy.x, this.joy.y) > 0.96);
      } else if (st.agentMode) {
        const r = this.brain.think(dt, up, () => this.goals(), this.world.colliders);
        move = r.move;
        if (r.jump) this.jump();
      } else if (this.moveTarget) {
        if (this.chase) {
          if (this.chase.done) this.chase = null;
          else this.moveTarget.copy(this.chase.dir);
        }
        const d = arcDist(up, this.moveTarget);
        const stop = this.pending ? Math.max(0.6, this.pending.range - 0.35) : 0.35;
        if (d < stop || (this.chase === null && this.chaseEnded(d))) {
          const item = this.pending;
          this.moveTarget = null;
          this.pending = null;
          if (item && arcDist(up, item.dir()) < item.range) item.use(false);
        } else {
          move = tangentTo(up, this.moveTarget);
          run = d > 13;
          this.stuckT += dt;
          if (this.stuckT > 0.7) {
            if (arcDist(up, this.lastStuck) < 1.2) {
              this.jump();
              move.applyAxisAngle(up, (Math.random() < 0.5 ? 1 : -1) * 1.2);
              this.facing.copy(move);
            }
            this.lastStuck.copy(up);
            this.stuckT = 0;
          }
        }
      }
    }

    let speed = run ? 8.8 : 6;
    if (this.boost > 0) speed *= 1.7;
    if (this.swimming) speed *= 0.65;
    const target = move ? speed * mag : 0;
    this.vel += (target - this.vel) * (1 - Math.exp(-dt * 11));
    if (move) {
      if (this.facing.dot(move) < -0.9) this.facing.applyAxisAngle(up, 0.5);
      this.facing.lerp(move, 1 - Math.exp(-dt * 13)).normalize();
      this.act = null;
      this.idleT = 0;
    }

    if (this.vel > 0.06 && !frozen) {
      const m = (move ?? this.facing).clone().addScaledVector(up, -(move ?? this.facing).dot(up)).normalize();
      const a = (this.vel * dt) / R;
      const prev = up.clone();
      up.multiplyScalar(Math.cos(a)).addScaledVector(m, Math.sin(a)).normalize();
      this.collide(up);
      const q = new THREE.Quaternion().setFromUnitVectors(prev, up);
      this.facing.applyQuaternion(q);
      this.rig.heading.applyQuaternion(q);
      this.sunRef.applyQuaternion(q);
      this.facing.addScaledVector(up, -this.facing.dot(up)).normalize();
      this.sunRef.addScaledVector(up, -this.sunRef.dot(up)).normalize();
      // in agent/tap mode the camera lazily swings in behind Pip
      if ((st.agentMode || this.moveTarget) && this.t - this.rig.lastDrag > 2.5 && this.facing.dot(this.rig.heading) > -0.75) {
        this.rig.heading.lerp(this.facing, 1 - Math.exp(-dt * 0.9)).normalize();
      }
      this.stepDist += this.vel * dt;
      if (this.stepDist > 1.25 && this.jumpH <= 0) {
        this.stepDist = 0;
        const feet = this.pip.root.position.clone().addScaledVector(up, 0.12);
        if (this.swimming) {
          this.effects.burst(feet.addScaledVector(up, 0.3), 5, { color: "#d8fbff", speed: 2.2, size: 0.16, life: 0.6, gravity: 9 });
          if (Math.random() < 0.3) this.audio.splash();
        } else {
          this.audio.step_();
          this.effects.emit(feet, { tex: "puff", color: "#fff3d6", size: 0.22, grow: 0.4, life: 0.55, vel: up.clone().multiplyScalar(0.5) });
          if (this.boost > 0) this.effects.emit(this.head(), { tex: (["{ }", "</>", ";", "=>"] as const)[Math.floor(Math.random() * 4)], size: 0.5, life: 1, vel: up.clone().multiplyScalar(1.4), color: "#ffe680" });
        }
      }
    }

    // vertical motion
    if (this.jumpH > 0) {
      this.vy -= (this.lowGrav > 0 ? 6 : 22) * dt;
      this.jumpH += this.vy * dt;
      if (this.jumpH <= 0) {
        this.jumpH = 0;
        this.vy = 0;
        this.audio.land();
        this.effects.burst(this.pip.root.position.clone().addScaledVector(up, 0.15), 7, { tex: "puff", color: "#fff3d6", speed: 1.8, size: 0.25, life: 0.5 });
      }
    }
    const ground = this.world.groundHeight(up);
    const swimming = ground < WATER - 0.3;
    const floor = swimming ? WATER - 0.4 : ground;
    this.baseH += (floor - this.baseH) * (1 - Math.exp(-dt * 16));
    if (swimming !== this.swimming) {
      this.swimming = swimming;
      this.audio.splash();
      this.effects.burst(up.clone().multiplyScalar(R + WATER + 0.3), 18, { color: "#e4fdff", speed: 3.4, size: 0.2, life: 0.8, gravity: 10 });
    }
    const bob = swimming ? Math.sin(this.t * 3) * 0.06 : 0;
    this.pip.root.position.copy(up).multiplyScalar(R + this.baseH + this.jumpH + bob);
    this.pip.root.quaternion.copy(frameAt(up, this.facing).quat);

    // what is Pip up to?
    const still = this.vel < 0.4 && this.jumpH <= 0;
    this.idleT = still && !frozen && !st.agentMode ? this.idleT + dt : 0;
    if (this.act && this.t > this.act.until) this.act = null;
    let activity: Activity = "none";
    if (!this.playing) activity = "sleep";
    else if (this.act) activity = this.act.type;
    else if (st.agentMode) activity = this.brain.activity;
    else if (this.idleT > 40) activity = "sleep";
    else if (this.idleT > 10 && !this.swimming) activity = "code";
    if (this.swimming) activity = "none";
    this.pip.update(dt, this.t, { speed: this.vel, airborne: this.jumpH > 0.03, swimming: this.swimming, activity, boost: this.boost > 0 }, this.jumpH);

    if (activity === "sleep" && this.tick("z", dt, 0.9)) this.effects.emit(this.head().addScaledVector(up, -0.2), { tex: "z", color: "#cfe0ff", size: 0.34, grow: 0.3, life: 2.2, vel: up.clone().multiplyScalar(0.7).addScaledVector(this.facing, 0.25), drag: 0.2 });
    if (activity === "code" && this.tick("code", dt, 0.45)) {
      const glyphs = ["{ }", "</>", ";", "=>", "✓"] as const;
      const colors = ["#8dffca", "#ff9ad5", "#ffe066", "#7fd8ff"];
      this.effects.emit(this.pip.root.position.clone().addScaledVector(up, 1.1).addScaledVector(this.facing, 0.7), { tex: glyphs[Math.floor(Math.random() * 5)], color: colors[Math.floor(Math.random() * 4)], size: 0.36, life: 1.6, vel: up.clone().multiplyScalar(1.1).add(new THREE.Vector3().randomDirection().multiplyScalar(0.5)), drag: 0.5 });
    }

    if (this.markerT > 0) {
      this.markerT -= dt * 0.9;
      (this.marker.material as THREE.MeshBasicMaterial).opacity = Math.max(0, this.markerT);
      this.marker.scale.setScalar(1 + Math.sin(this.t * 9) * 0.12 + (1 - this.markerT) * 0.3);
    }
  }

  private chaseEnded(d: number) {
    return this.pending === null && d < 0.45;
  }

  private collide(p: THREE.Vector3) {
    for (const c of this.world.colliders) {
      if (p.dot(c.dir) < 0.975) continue;
      const min = (c.r + 0.4) / R;
      if (this.jumpH > 1.3 && c.r < 0.7) continue; // hop over small things
      const ang = p.angleTo(c.dir);
      if (ang >= min) continue;
      const away = tangentTo(c.dir, p);
      if (away.lengthSq() === 0) away.copy(this.facing);
      p.copy(c.dir).multiplyScalar(Math.cos(min)).addScaledVector(away, Math.sin(min)).normalize();
    }
  }

  private tick(key: string, dt: number, every: number) {
    this.fxT[key] = (this.fxT[key] ?? 0) - dt;
    if (this.fxT[key] > 0) return false;
    this.fxT[key] = every;
    return true;
  }

  private ambient(dt: number) {
    const e = this.world.emitters;
    const near = (p: THREE.Vector3) => p.distanceToSquared(this.pip.root.position) < 30 * 30;
    if (near(e.chimney) && this.tick("smoke", dt, 0.4)) this.effects.emit(e.chimney, { tex: "puff", color: "#fff1ee", size: 0.35, grow: 0.9, life: 3, vel: e.chimney.clone().normalize().multiplyScalar(0.8).add(new THREE.Vector3(0.2, 0, 0.1)), drag: 0.15 });
    if (near(e.steam) && this.tick("steam", dt, 0.35)) this.effects.emit(e.steam, { tex: "puff", color: "#ffffff", size: 0.12, grow: 0.25, life: 1.4, vel: e.steam.clone().normalize().multiplyScalar(0.55), drag: 0.2 });
    if (near(e.fire) && this.tick("embers", dt, 0.16)) this.effects.emit(e.fire, { color: "#ffb347", size: 0.09, life: 1.3, vel: e.fire.clone().normalize().multiplyScalar(1.4).add(new THREE.Vector3().randomDirection().multiplyScalar(0.5)), additive: true, boost: 2.4, drag: 0.4 });
    if (this.world.musicOn && near(e.notes) && this.tick("notes", dt, 0.8)) this.effects.emit(e.notes, { tex: "note", color: ["#ffd166", "#ff8fbd", "#8ff6ff"][Math.floor(Math.random() * 3)], size: 0.4, life: 2, vel: e.notes.clone().normalize().multiplyScalar(0.9).add(new THREE.Vector3().randomDirection().multiplyScalar(0.6)), drag: 0.4 });
    for (const f of this.world.floppies)
      if (!f.taken && arcDist(f.dir, this.dir) < 14 && this.tick(`f${f.id}`, dt, 0.25))
        this.effects.emit(f.group.position.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.55)), { tex: "spark", color: "#bfeaff", size: 0.16, life: 0.8, additive: true, boost: 1.8 });
  }

  private head() {
    return this.pip.headWorld(new THREE.Vector3());
  }

  private updatePrompt(hidden: boolean) {
    let best: Interactable | null = null;
    let score = 1;
    if (!hidden) {
      for (const it of this.items) {
        const s = arcDist(this.dir, it.dir()) / it.range;
        if (s < score) {
          score = s;
          best = it;
        }
      }
    }
    this.nearest = best;
    const cur = S.getState().prompt;
    const label = best?.label();
    const icon = best?.icon();
    if (cur?.label !== label || cur?.icon !== icon) S.setState({ prompt: best ? { icon: icon!, label: label! } : null });
  }

  private updateZone() {
    let best: (typeof ZONES)[number] | null = null;
    let bd = Infinity;
    for (const z of ZONES) {
      const d = arcDist(this.dir, SPOTS[z.id]);
      if (d < z.radius && d < bd) {
        bd = d;
        best = z;
      }
    }
    if ((best?.id ?? null) === this.zone) return;
    this.zone = best?.id ?? null;
    if (!best || S.getState().cinematic || S.getState().photoMode || this.rig.planet) return;
    const seen = this.zoneSeen[best.id];
    if (seen !== undefined && this.t - seen < 40) return;
    this.zoneSeen[best.id] = this.t;
    S.setState({ banner: { key: Math.floor(this.t * 1000), name: best.name, sub: best.sub, icon: best.icon } });
    const zones = S.getState().progress.zones;
    if (!zones.includes(best.id)) {
      S.updateProgress(() => ({ zones: [...zones, best.id] }));
      if (zones.length + 1 === ZONES.length) S.toast("🏆", "World Traveler", "You've seen every corner of the tiny planet.", 5000);
    }
  }

  private catchBug(bug: Bug) {
    const pos = bug.group.position.clone().addScaledVector(bug.dir, 0.5);
    const done = bug.catch();
    this.audio.fix();
    this.pip.spin();
    this.pip.face(done ? "star" : "surprised", 1.5);
    this.effects.burst(pos, 26, { tex: "spark", colors: [bug.def.color, "#fff1a0", "#ffffff"], speed: 4.5, size: 0.36, life: 0.9, additive: true, boost: 1.6 });
    if (this.chase === bug) {
      this.chase = null;
      this.moveTarget = null;
    }
    if (!done) {
      this.say("REGRESSION?! it's back…", 2.8);
      S.toast("🔁", "Regression!", "The bug came back. Classic.");
      S.logLine("✗ test failed: regression detected", "warn");
      return;
    }
    this.addButterfly(bug.def.color, pos, bug.home, 9);
    this.effects.emit(pos, { tex: "✓", color: "#9dffb8", size: 0.9, life: 1.3, vel: bug.dir.clone().multiplyScalar(1.6) });
    S.updateProgress((p) => ({ bugs: [...p.bugs, bug.def.id] }));
    S.commit(bug.def.commit);
    S.toast("🦋", `Fixed: ${bug.def.name}`, bug.def.fix);
    const n = S.getState().progress.bugs.length;
    trackEvent("bug_fixed", { count: n });
    this.say(n === 1 ? "bug → butterfly. neat!" : n === BUGS.length ? "ZERO BUGS. (for now)" : ["got it!", "squashed (gently)", "that one's a butterfly now", "ship it!"][n % 4], 2.4);
    if (n === BUGS.length) {
      this.after(1.5, () => {
        S.toast("🏆", "Zero Bugs", "For now. Enjoy this moment forever.", 6000);
        this.audio.fanfare();
        this.effects.confetti(this.head(), 160, 8);
      });
    }
    this.checkRocket();
  }

  private addButterfly(color: string, pos: THREE.Vector3, anchor: THREE.Vector3, follow: number) {
    const b = new Butterfly(color, pos, anchor, follow);
    this.butterflies.push(b);
    this.scene.add(b.group);
  }

  private collectMemory(id: number) {
    const f = this.world.floppies.find((x) => x.id === id)!;
    f.taken = true;
    f.group.visible = false;
    this.audio.collect();
    this.pip.face("love", 2);
    this.effects.burst(f.group.position.clone(), 30, { tex: "spark", colors: ["#9fdcff", "#ffffff", "#ffd1f0"], speed: 4, size: 0.34, life: 1.2, additive: true, boost: 1.6 });
    S.updateProgress((p) => ({ memories: [...p.memories, id] }));
    S.commit(`docs: recovered ${MEMORIES[id].title}`);
    const n = S.getState().progress.memories.length;
    trackEvent("memory_found", { count: n });
    if (S.getState().agentMode) {
      S.toast("💾", `Memory: ${MEMORIES[id].title}`, MEMORIES[id].text, 5200);
      this.say("oh… i remember this 🥲", 3);
    } else this.openModal({ type: "memory", id });
    if (n === MEMORIES.length) this.after(1, () => S.toast("🏆", "Nostalgia Overflow", "Every memory, safely recovered.", 6000));
    this.checkRocket();
  }

  // ------------------------------------------------------------------ speech & radar
  say(text: string, seconds = 3) {
    this.bubble.textContent = text;
    this.sayT = seconds;
  }

  private updateBubble(dt: number, hidden: boolean) {
    this.sayT = Math.max(0, this.sayT - dt);
    const b = this.bubble;
    if (this.sayT <= 0 || hidden || !this.playing) {
      b.style.opacity = "0";
      return;
    }
    const p = this.pip.headWorld(this.tmp).addScaledVector(this.dir, 0.25);
    const dist = p.distanceTo(this.rig.camera.position);
    p.project(this.rig.camera);
    const w = this.host.clientWidth, h = this.host.clientHeight;
    const x = THREE.MathUtils.clamp((p.x * 0.5 + 0.5) * w, 110, w - 110);
    const y = THREE.MathUtils.clamp((-p.y * 0.5 + 0.5) * h, 70, h - 40);
    b.style.opacity = p.z < 1 && dist < 60 ? "1" : "0";
    b.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }

  setRadar(canvas: HTMLCanvasElement | null) {
    this.radar = canvas;
  }

  private drawRadar() {
    const c = this.radar;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const s = c.width;
    const mid = s / 2;
    const k = s / 132;
    ctx.clearRect(0, 0, s, s);
    const g = ctx.createRadialGradient(mid, mid, 4, mid, mid, mid);
    g.addColorStop(0, "rgba(255,249,238,0.95)");
    g.addColorStop(1, "rgba(255,236,224,0.82)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(mid, mid, mid - 1, 0, PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(91,72,128,0.16)";
    ctx.lineWidth = k;
    for (const r of [0.33, 0.66]) {
      ctx.beginPath();
      ctx.arc(mid, mid, mid * r, 0, PI * 2);
      ctx.stroke();
    }
    const up = this.dir;
    const fwd = this.rig.heading.clone().addScaledVector(up, -this.rig.heading.dot(up)).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, up).normalize();
    const to = (d: THREE.Vector3): [number, number] => {
      const ang = up.angleTo(d);
      const tg = tangentTo(up, d);
      const r = Math.pow(ang / PI, 0.65) * (mid - 11 * k);
      return [mid + tg.dot(right) * r, mid - tg.dot(fwd) * r];
    };
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${13 * k}px sans-serif`;
    for (const z of ZONES) {
      if (z.id === "switch") continue;
      const [x, y] = to(SPOTS[z.id]);
      ctx.fillText(z.icon, x, y);
    }
    ctx.fillStyle = "#ff4f6d";
    for (const b of this.bugs) {
      if (b.done) continue;
      const [x, y] = to(b.dir);
      ctx.beginPath();
      ctx.arc(x, y, 3 * k, 0, PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#3f7cf0";
    for (const f of this.world.floppies) {
      if (f.taken) continue;
      const [x, y] = to(f.dir);
      ctx.fillRect(x - 2.6 * k, y - 2.6 * k, 5.2 * k, 5.2 * k);
    }
    if (this.rocketReady) {
      const [x, y] = to(SPOTS.launch);
      ctx.strokeStyle = "#ff7a3d";
      ctx.lineWidth = 2.5 * k;
      ctx.beginPath();
      ctx.arc(x, y, (9 + Math.sin(this.t * 6) * 3) * k, 0, PI * 2);
      ctx.stroke();
    }
    const a = Math.atan2(this.facing.dot(right), this.facing.dot(fwd));
    ctx.save();
    ctx.translate(mid, mid);
    ctx.rotate(a);
    ctx.fillStyle = "#3b2f4a";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2 * k;
    ctx.beginPath();
    ctx.moveTo(0, -9 * k);
    ctx.lineTo(6.5 * k, 7 * k);
    ctx.lineTo(0, 3.5 * k);
    ctx.lineTo(-6.5 * k, 7 * k);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  // ------------------------------------------------------------------ SHIP IT
  ship() {
    if (this.finale || S.fuelOf(S.getState().progress) < 100) return;
    if (S.getState().progress.shipped === 0) trackEvent("ship_launched");
    if (this.rig.planet) this.togglePlanetView();
    this.setAgent(false);
    S.setState({ cinematic: true, modal: null, prompt: null, photoMode: false, planetView: false, banner: null });
    this.finale = { t: 0, count: -1, fw: 0, confetti: false, photo: "" };
    this.facing.copy(tangentTo(this.dir, this.world.rocketHome.pos.clone().normalize()));
    this.sky.goTo(0.625); // blue hour: fireworks pop, the planet stays colourful
    this.say("deploying to production… 🤞", 3.2);
    S.logLine("$ git push origin main --with-joy", "cmd");
  }

  private launchShot() {
    const up = this.world.rocketHome.pos.clone().normalize();
    return { up, f: frameAt(up, SPOTS.pond) };
  }

  private randomFirework() {
    const { up, f } = this.launchShot();
    const p = up.clone().multiplyScalar(R + 9 + Math.random() * 10)
      .addScaledVector(f.right, (Math.random() - 0.5) * 36)
      .addScaledVector(f.fwd, (Math.random() - 0.6) * 24);
    this.effects.firework(p, ["#ff5fa8", "#ffd447", "#5ff5e0", "#8f7bff", "#ff8a4d", "#8dff8a"][Math.floor(Math.random() * 6)]);
  }

  private updateFinale(dt: number) {
    const F = this.finale!;
    F.t += dt;
    const rocket = this.world.rocket;
    const home = this.world.rocketHome;
    const { up, f } = this.launchShot();
    const count = Math.floor(F.t);
    if (count !== F.count && count <= 3) {
      F.count = count;
      S.setState({ countdown: ["3", "2", "1", "SHIP IT! 🚀"][count] });
      this.audio.countdown(count === 3);
      if (count === 3) this.audio.rumble();
    }
    if (F.t > 4.8 && S.getState().countdown) S.setState({ countdown: null });
    const lt = Math.max(0, F.t - 3);
    if (F.t > 2.2 && lt < 3.5) {
      for (let i = 0; i < 2; i++) {
        const spread = new THREE.Vector3().randomDirection();
        spread.addScaledVector(up, -spread.dot(up)).multiplyScalar(4 + Math.random() * 4);
        this.effects.emit(home.pos.clone().addScaledVector(up, 0.4), { tex: "puff", color: i ? "#fff1ea" : "#e8d8ef", size: 0.7, grow: 2.4, life: 2.6, vel: spread.addScaledVector(up, 0.8), drag: 1.4 });
      }
    }
    if (lt > 0) {
      rocket.flame.visible = true;
      rocket.flame.scale.set(1 + Math.random() * 0.2, 1 + Math.random() * 0.5, 1 + Math.random() * 0.2);
      const h = lt * lt * 1.15 + lt * 0.2;
      rocket.group.position.copy(home.pos).addScaledVector(up, h);
      if (lt < 1.8) rocket.group.position.add(new THREE.Vector3().randomDirection().multiplyScalar(0.05));
      this.effects.emit(rocket.group.position.clone().addScaledVector(up, -0.8), { tex: "puff", color: "#ffd9a8", size: 0.8, grow: 1.6, life: 1.5, vel: up.clone().multiplyScalar(-3).add(new THREE.Vector3().randomDirection()), drag: 1 });
      if (lt > 6) rocket.group.visible = false;
    }
    if (F.t < 7) {
      const rh = lt * lt * 1.15;
      const pos = home.pos.clone().addScaledVector(f.fwd, 17 + lt * 1.5).addScaledVector(f.right, 7).addScaledVector(up, 4.5 + rh * 0.45);
      const look = home.pos.clone().addScaledVector(up, 3 + rh * 0.85);
      this.rig.shot = { pos, look, up, speed: 2.4 };
    } else {
      const narrow = this.rig.camera.aspect < 1 ? 1.45 : 1;
      const pos = up.clone().multiplyScalar(R + 40).addScaledVector(f.fwd, 56).addScaledVector(f.right, 14).multiplyScalar(narrow);
      const look = up.clone().multiplyScalar(R * 0.62);
      this.rig.shot = { pos, look, up, speed: 1.05 };
    }
    if (F.t > 5.2) {
      F.fw -= dt;
      if (F.fw <= 0) {
        F.fw = 0.3;
        this.randomFirework();
        if (Math.random() < 0.55) this.audio.firework();
      }
    }
    if (F.t > 3.4 && !F.confetti) {
      F.confetti = true;
      this.effects.confetti(this.head(), 260, 9);
      this.pip.face("star", 9);
      this.pip.spin();
      this.after(1.4, () => this.say("WE SHIPPED IT!!! 🎉", 4));
      this.after(0.8, () => this.audio.fanfare());
    }
    if (F.t > 10.4 && !F.photo) F.photo = this.snapshot();
    if (F.t > 11.8) {
      const photo = F.photo;
      const firstShip = S.getState().progress.shipped === 0;
      const done = S.getState().progress;
      this.finale = null;
      this.afterShip = true;
      S.updateProgress((p) => ({ shipped: p.shipped + 1 }));
      S.commit("chore(release): SHIP IT 🚀 v1.0.0");
      S.setState({ countdown: null, modal: { type: "postcard", kind: "ship", image: photo } });
      if (firstShip) trackEvent("ship_completed", { bugs: done.bugs.length, memories: done.memories.length, ideas: done.ideas.length });
    }
  }

  private endFinale() {
    this.afterShip = false;
    this.rig.shot = null;
    const r = this.world.rocket;
    r.group.visible = true;
    r.flame.visible = false;
    r.group.position.copy(this.world.rocketHome.pos);
    r.group.quaternion.copy(this.world.rocketHome.quat);
    S.setState({ cinematic: false });
    S.toast("🚀", "v1.1 coming soon", "The rocket came home. The world is still yours to explore.", 5000);
  }

  resetWorld() {
    S.resetSave();
    window.location.reload();
  }
}
