// Agent Mode: Pip plans, walks, debugs — and narrates his reasoning like a good little agent.
import * as THREE from "three";
import { tangentTo, type Blocker } from "./creatures";
import type { Activity } from "./agent";
import { arcDist } from "./planet";
import { logLine } from "./store";

export interface Goal {
  id: string;
  plan: string;
  dir: () => THREE.Vector3;
  range: number;
  weight: number;
  alive: () => boolean;
  act: () => { wait: number; activity?: Activity };
}

export class Brain {
  goal: Goal | null = null;
  activity: Activity = "none";
  private wait = 0;
  private checkT = 0;
  private detourT = 0;
  private detour = new THREE.Vector3();
  private last = new THREE.Vector3();
  private stuck = 0;
  private skip = new Map<string, number>();
  private clock = 0;

  reset() {
    this.goal = null;
    this.wait = 0;
    this.activity = "none";
    this.stuck = 0;
    this.detourT = 0;
  }

  think(dt: number, pos: THREE.Vector3, goals: () => Goal[], blockers: Blocker[]): { move: THREE.Vector3 | null; jump: boolean } {
    this.clock += dt;
    if (this.wait > 0) {
      this.wait -= dt;
      return { move: null, jump: false };
    }
    this.activity = "none";
    if (!this.goal || !this.goal.alive()) {
      const list = goals().filter((g) => (this.skip.get(g.id) ?? 0) < this.clock);
      let best: Goal | null = null;
      let score = Infinity;
      for (const g of list) {
        const s = (arcDist(pos, g.dir()) + 6) * g.weight * (0.9 + Math.random() * 0.2);
        if (s < score) {
          score = s;
          best = g;
        }
      }
      this.goal = best;
      this.stuck = 0;
      this.checkT = 0;
      this.last.copy(pos);
      if (best) logLine(`plan: ${best.plan}`, "info");
      if (!best) return { move: null, jump: false };
    }
    const g = this.goal!;
    const target = g.dir();
    const dist = arcDist(pos, target);
    if (dist < g.range) {
      const r = g.act();
      this.wait = r.wait;
      this.activity = r.activity ?? "none";
      this.skip.set(g.id, this.clock + 25);
      this.goal = null;
      return { move: null, jump: false };
    }

    const move = tangentTo(pos, target);
    let jump = false;
    this.checkT += dt;
    if (this.checkT > 1.3) {
      if (arcDist(pos, this.last) < 1.6) {
        this.stuck++;
        this.detourT = 0.8 + Math.random() * 0.6;
        const side = new THREE.Vector3().crossVectors(pos, move).normalize();
        this.detour.copy(side).multiplyScalar(Math.random() < 0.5 ? -1 : 1).addScaledVector(move, 0.25).normalize();
        jump = true;
      }
      this.last.copy(pos);
      this.checkT = 0;
      if (this.stuck > 6) {
        logLine(`blocked. parking "${g.plan}" for later`, "warn");
        this.skip.set(g.id, this.clock + 40);
        this.goal = null;
        return { move: null, jump: true };
      }
    }
    if (this.detourT > 0) {
      this.detourT -= dt;
      this.detour.addScaledVector(pos, -this.detour.dot(pos)).normalize();
      return { move: this.detour.clone(), jump };
    }
    const steer = move.clone();
    const side = new THREE.Vector3();
    const toC = new THREE.Vector3();
    for (const c of blockers) {
      if (c.dir.dot(pos) < 0.98) continue;
      const d = arcDist(pos, c.dir);
      if (d > c.r + 2 || arcDist(c.dir, target) < c.r + 0.4) continue;
      tangentTo(pos, c.dir, toC);
      if (toC.dot(move) < 0.3) continue;
      side.crossVectors(pos, toC);
      const sign = side.dot(move) >= 0 ? 1 : -1;
      steer.addScaledVector(side, sign * THREE.MathUtils.clamp(1 - (d - c.r - 0.4) / 1.6, 0, 1) * 1.7);
    }
    return { move: steer.normalize(), jump };
  }
}
