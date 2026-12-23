import { useSyncExternalStore } from "react";
import { IDEAS } from "./content";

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

const clampInt = (v: unknown, max: number) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));

// Share links stay short in a post: "#p=<bugs>.<memories>.<ms>.<ideas>".
// Numbers are base36. A built-in idea is its index as one letter (a–j); a custom
// idea is "x" + base64url of its text. Older JSON links still parse.
function toBase64Url(text: string) {
  let bin = "";
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string) {
  try {
    const b64 = token.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

function encodeIdea(text: string) {
  const i = IDEAS.indexOf(text);
  if (i >= 0 && i < 26) return String.fromCharCode(97 + i);
  return "x" + toBase64Url(text);
}

function decodeIdea(token: string): string | null {
  if (token.length === 1) {
    const i = token.charCodeAt(0) - 97;
    return i >= 0 && i < IDEAS.length ? IDEAS[i] : null;
  }
  if (token.startsWith("x")) {
    const text = fromBase64Url(token.slice(1))
      ?.replace(/[\u0000-\u001f\u007f]/g, " ")
      .trim()
      .slice(0, 60);
    return text || null;
  }
  return null;
}

function parseFriend(): Friend | null {
  try {
    const m = window.location.hash.match(/#p=([^&]+)/);
    if (!m) return null;
    let raw = m[1];
    try {
      raw = decodeURIComponent(raw);
    } catch {
      /* already plain */
    }
    if (raw.trimStart().startsWith("{")) {
      const d = JSON.parse(raw) as { i?: unknown; b?: unknown; m?: unknown; t?: unknown };
      const ideas = Array.isArray(d.i) ? d.i.filter((x): x is string => typeof x === "string").slice(0, 5).map((x) => x.slice(0, 60)) : [];
      return { ideas, bugs: clampInt(d.b, 10), memories: clampInt(d.m, 8), ms: clampInt(d.t, 1e9) };
    }
    const [b, memories, t, ...tokens] = raw.split(".");
    if (memories === undefined || t === undefined) return null;
    const ideas = tokens.slice(0, 5).map(decodeIdea).filter((x): x is string => x !== null);
    return { ideas, bugs: clampInt(parseInt(b, 36), 10), memories: clampInt(parseInt(memories, 36), 8), ms: clampInt(parseInt(t, 36), 1e9) };
  } catch {
    return null;
  }
}

export const friend = parseFriend();

export function shareHash(p: Progress) {
  const nums = [p.bugs.length.toString(36), p.memories.length.toString(36), Math.max(0, Math.round(p.playMs)).toString(36)];
  const ideas = p.ideas.slice(0, 5).map((x) => encodeIdea(x.text.slice(0, 60)));
  return `#p=${nums.concat(ideas).join(".")}`;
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
