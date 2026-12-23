import { useCallback, useEffect, useRef, useState } from "react";
import type { Game } from "../game/Game";
import { CATCHES } from "../game/content";
import { useStore } from "../game/store";
import { cn } from "../utils/cn";
import { Shell } from "./Modals";

type Phase = "ready" | "waiting" | "bite" | "reel" | "caught" | "missed";

export default function Fishing({ game }: { game: Game }) {
  const total = useStore((s) => s.progress.fish.length);
  const [phase, setPhase] = useState<Phase>("ready");
  const [caught, setCaught] = useState(0);
  const [view, setView] = useState({ fish: 0.5, hook: 0.3, progress: 0.35 });
  const holding = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  const cast = () => {
    setPhase("waiting");
    game.playSfx("splash");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setPhase("bite");
      game.playSfx("bite");
      timer.current = window.setTimeout(() => setPhase("missed"), 1300);
    }, 1100 + Math.random() * 2400);
  };
  const hook = useCallback(() => {
    window.clearTimeout(timer.current);
    holding.current = false;
    setView({ fish: 0.5, hook: 0.45, progress: 0.35 });
    setPhase("reel");
    game.playSfx("click");
  }, [game]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (phase !== "reel") return;
    let fish = 0.5, target = 0.7, hookPos = 0.45, vel = 0, progress = 0.35, retarget = 0, last = performance.now(), raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      retarget -= dt;
      if (retarget <= 0) {
        target = 0.1 + Math.random() * 0.8;
        retarget = 0.6 + Math.random() * 1.0;
      }
      fish += (target - fish) * Math.min(1, dt * 2.2);
      vel += (holding.current ? 2.4 : -2.1) * dt;
      vel *= Math.exp(-2.4 * dt);
      hookPos += vel * dt * 1.6;
      if (hookPos < 0.06 || hookPos > 0.94) {
        hookPos = Math.min(0.94, Math.max(0.06, hookPos));
        vel *= -0.25;
      }
      progress += Math.abs(fish - hookPos) < 0.15 ? dt * 0.34 : -dt * 0.14;
      if (progress >= 1) {
        const i = Math.floor(Math.random() * CATCHES.length);
        setCaught(i);
        setPhase("caught");
        game.landFish(i);
        return;
      }
      if (progress <= 0) {
        setPhase("missed");
        game.playSfx("lose");
        return;
      }
      setView({ fish, hook: hookPos, progress });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, game]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      if (e.repeat) return;
      if (phase === "bite") hook();
      holding.current = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") holding.current = false;
    };
    const release = () => (holding.current = false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("pointerup", release);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("pointerup", release);
    };
  }, [phase, hook]);

  return (
    <Shell label="Fishing" onClose={() => game.closeModal()} className="bg-gradient-to-b from-[#dff6ff] to-cream">
      <h2 className="font-display text-3xl font-semibold italic">🎣 Gone fishing</h2>
      <p className="text-xs font-extrabold text-ink/55">Caught so far: {total} · catch 3 for a trophy</p>

      <div className="relative mt-3 h-40 overflow-hidden rounded-2xl bg-gradient-to-b from-[#ffd3b0] via-[#7fd8e0] to-[#2a6fb8]">
        <div className="absolute inset-x-0 top-10 h-px bg-white/80" />
        <div className="absolute left-6 top-4 text-3xl">🤖</div>
        {phase !== "ready" && phase !== "caught" && phase !== "missed" && (
          <div className={cn("absolute left-1/2 top-7 text-2xl", phase === "waiting" ? "animate-floaty" : "animate-bounce")}>🔴</div>
        )}
        {phase === "bite" && <div className="absolute left-1/2 top-0 -translate-x-1/2 animate-pop text-5xl font-black text-coral drop-shadow">❗</div>}
        <div className="absolute bottom-3 left-8 animate-floaty text-2xl opacity-60">🐟</div>
        <div className="absolute bottom-10 right-10 animate-floaty text-xl opacity-50 [animation-delay:1.3s]">🐠</div>
        {phase === "caught" && (
          <div className="absolute inset-0 flex animate-pop flex-col items-center justify-center bg-white/75 px-4 text-center">
            <div className="text-5xl">{CATCHES[caught].icon}</div>
            <div className="font-display text-xl font-semibold italic">{CATCHES[caught].name}</div>
            <div className="text-xs font-bold text-ink/70">{CATCHES[caught].note}</div>
          </div>
        )}
        {phase === "missed" && <div className="absolute inset-0 flex items-center justify-center bg-ink/35 font-display text-2xl italic text-white">it got away…</div>}
      </div>

      {phase === "reel" && (
        <div className="mt-4">
          <div className="relative h-9 overflow-hidden rounded-full bg-[#2a6fb8]">
            <div className="absolute inset-y-0 rounded-full bg-teal/80 ring-2 ring-white" style={{ left: `${(view.hook - 0.15) * 100}%`, width: "30%" }} />
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-xl" style={{ left: `${view.fish * 100}%` }}>
              🐟
            </div>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-ink/10">
            <div className="h-full bg-gradient-to-r from-coral to-sun" style={{ width: `${view.progress * 100}%` }} />
          </div>
        </div>
      )}

      <div className="mt-4 flex justify-center">
        {(phase === "ready" || phase === "caught" || phase === "missed") && (
          <button autoFocus onClick={cast} className="btn-juicy rounded-full bg-gradient-to-b from-[#ff9a84] to-[#ff6457] px-8 py-3 text-base font-black text-white shadow-[0_4px_0_#c9433f]">
            {phase === "ready" ? "Cast your line" : "Cast again"}
          </button>
        )}
        {phase === "waiting" && <div className="py-3 text-sm font-black text-ink/55">shhh… waiting for a bite…</div>}
        {phase === "bite" && (
          <button onPointerDown={hook} className="btn-juicy animate-pulse rounded-full bg-sun px-10 py-3 text-lg font-black">
            HOOK IT!
          </button>
        )}
        {phase === "reel" && (
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              holding.current = true;
            }}
            className="w-full touch-none select-none rounded-full bg-ink py-4 text-base font-black text-cream active:scale-[0.98]"
          >
            HOLD to reel → (keep the fish in the green)
          </button>
        )}
      </div>
    </Shell>
  );
}
