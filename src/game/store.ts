import { useSyncExternalStore } from "react";

export interface Commit {
  hash: string;
  msg: string;
}

export interface Progress {
  bugs: number[];
  memories: number[];
  ideas: { plot: number; text: string }[];
  fish: string[];
  arcadeBest: number;
  arcadeWon: boolean;
  stars: number[];
  duck: boolean;
  pets: number;
  coffees: number;
  flags: Record<string, boolean>;
  zones: string[];
  commits: Commit[];
  shipped: number;
  playMs: number;
}

export const emptyProgress = (): Progress => ({
  bugs: [],
  memories: [],
  ideas: [],
  fish: [],
  arcadeBest: 0,
  arcadeWon: false,
  stars: [],
  duck: false,
  pets: 0,
  coffees: 0,
  flags: {},
  zones: [],
  commits: [],
  shipped: 0,
  playMs: 0,
});

export type Modal =
  | { type: "memory"; id: number }
  | { type: "letter"; index: number }
  | { type: "idea"; plot: number }
  | { type: "duck" }
  | { type: "fishing" }
  | { type: "arcade" }
  | { type: "stars" }
  | { type: "help" }
  | { type: "log" }
  | { type: "postcard"; image: string; kind: "photo" | "ship" };

export interface Toast {
  id: number;
  icon: string;
  title: string;
  body?: string;
}

export interface LogLine {
  id: number;
  text: string;
  kind: "cmd" | "info" | "ok" | "warn" | "pip";
}

export interface State {
  screen: "title" | "playing";
  progress: Progress;
  modal: Modal | null;
  prompt: { icon: string; label: string } | null;
  toasts: Toast[];
  log: LogLine[];
  agentMode: boolean;
  muted: boolean;
  banner: { key: number; name: string; sub: string; icon: string } | null;
  planetView: boolean;
  photoMode: boolean;
  filter: number;
  countdown: string | null;
  cinematic: boolean;
  phase: "dawn" | "day" | "golden" | "night";
}

const KEY = "hello-world-pip-v1";

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...emptyProgress(), ...JSON.parse(raw) };
  } catch {
    /* storage may be unavailable */
  }
  return emptyProgress();
}

let state: State = {
  screen: "title",
  progress: load(),
  modal: null,
  prompt: null,
  toasts: [],
  log: [],
  agentMode: false,
  muted: false,
  banner: null,
  planetView: false,
  photoMode: false,
  filter: 0,
  countdown: null,
  cinematic: false,
  phase: "golden",
};

/** A friend's planet, carried in the share link (#p=…). */
export interface Friend {
  ideas: string[];
  bugs: number;
  memories: number;
  ms: number;
}

function parseFriend(): Friend | null {
  try {
    const m = window.location.hash.match(/#p=([^&]+)/);
    if (!m) return null;
    const d = JSON.parse(decodeURIComponent(m[1])) as { i?: unknown; b?: unknown; m?: unknown; t?: unknown };
    const num = (v: unknown, max: number) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
    const ideas = Array.isArray(d.i) ? d.i.filter((x): x is string => typeof x === "string").slice(0, 5).map((x) => x.slice(0, 60)) : [];
    return { ideas, bugs: num(d.b, 10), memories: num(d.m, 8), ms: num(d.t, 1e9) };
  } catch {
    return null;
  }
}

export const friend = parseFriend();

export function shareHash(p: Progress) {
  return `#p=${encodeURIComponent(JSON.stringify({ i: p.ideas.map((x) => x.text), b: p.bugs.length, m: p.memories.length, t: Math.round(p.playMs) }))}`;
}

const listeners = new Set<() => void>();
let saveTimer: number | undefined;

export function getState() {
  return state;
}

export function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  if (patch.progress) {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveNow, 300);
  }
  listeners.forEach((l) => l());
}

let wiping = false;

export function saveNow() {
  if (wiping) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(state.progress));
  } catch {
    /* ignore */
  }
}

export function resetSave() {
  wiping = true;
  window.clearTimeout(saveTimer);
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function updateProgress(fn: (p: Progress) => Partial<Progress>) {
  setState({ progress: { ...state.progress, ...fn(state.progress) } });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state));
}

let uid = 1;

export function toast(icon: string, title: string, body?: string, ms = 3600) {
  const id = uid++;
  setState({ toasts: [...state.toasts.slice(-2), { id, icon, title, body }] });
  window.setTimeout(() => setState({ toasts: state.toasts.filter((t) => t.id !== id) }), ms);
}

export function logLine(text: string, kind: LogLine["kind"] = "info") {
  setState({ log: [...state.log.slice(-40), { id: uid++, text, kind }] });
}

export function commit(msg: string) {
  const hash = Math.floor(Math.random() * 0xfffffff)
    .toString(16)
    .padStart(7, "0");
  updateProgress((p) => ({ commits: [...p.commits.slice(-60), { hash, msg }] }));
  logLine(`[main ${hash}] ${msg}`, "ok");
}

export const FUEL_FLAGS: Record<string, number> = {
  darkmode: 2,
  campfire: 3,
  windmill: 3,
  mailbox: 2,
  boombox: 2,
  redbutton: 2,
};

export function fuelOf(p: Progress): number {
  let f =
    p.bugs.length * 4 +
    p.memories.length * 4 +
    p.ideas.length * 3 +
    Math.min(p.fish.length, 3) * 3 +
    (p.arcadeWon ? 8 : 0) +
    p.stars.length * 3 +
    (p.duck ? 5 : 0) +
    (p.pets > 0 ? 3 : 0) +
    (p.coffees > 0 ? 2 : 0);
  for (const key in FUEL_FLAGS) if (p.flags[key]) f += FUEL_FLAGS[key];
  return Math.min(100, f);
}

export function formatTime(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
}
