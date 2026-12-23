import { BUGS, MEMORIES } from "../game/content";
import { formatTime, friend, fuelOf, useStore } from "../game/store";
import { trackEvent } from "../lib/analytics";

export default function TitleScreen({ onStart, ready }: { onStart: (auto: boolean) => void; ready: boolean }) {
  const progress = useStore((s) => s.progress);
  const returning = progress.playMs > 5000;
  const touch = window.matchMedia("(pointer: coarse)").matches;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-between overflow-y-auto px-5 pb-[max(1.4rem,3.5vh)] pt-[max(1.6rem,5vh)] text-center">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_38%_at_50%_22%,rgba(52,26,96,0.42),transparent_100%),linear-gradient(180deg,rgba(45,24,86,0.18)_0%,transparent_30%,transparent_62%,rgba(36,18,66,0.66)_100%)]" />

      <header className="relative animate-rise">
        <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/15 px-4 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.3em] text-white backdrop-blur-md sm:text-[11px]">
          ✦ a tiny nostalgic explorer ✦
        </div>
        <h1 className="font-display text-[clamp(3.4rem,11.5vw,8.6rem)] font-semibold italic leading-[0.92] text-[#fff8ec] [text-shadow:0_3px_0_rgba(255,122,104,0.55),0_10px_44px_rgba(40,10,80,0.6)]">
          hello, world<span className="-ml-1 animate-blink not-italic text-sun sm:-ml-3">_</span>
        </h1>
        <p className="mx-auto mt-4 max-w-[42rem] text-balance text-[15px] font-bold leading-relaxed text-white [text-shadow:0_2px_12px_rgba(30,10,60,0.85),0_0_3px_rgba(30,10,60,0.6)] sm:text-lg">
          Pip is a very small coding agent on a very small planet.
          <br className="hidden sm:block" /> Turn bugs into butterflies. Find lost memories. Plant ideas. Ship it.
        </p>
      </header>

      <footer className="pointer-events-auto relative flex flex-col items-center gap-3 animate-rise [animation-delay:0.25s]">
        {friend && (
          <div className="max-w-sm animate-pop rounded-2xl bg-cream/95 px-4 py-2.5 text-[13px] font-extrabold leading-snug text-ink shadow-xl">
            💌 A friend sent you their planet: {friend.bugs}/{BUGS.length} bugs debugged
            {friend.ms > 1000 && ` in ${formatTime(friend.ms)}`}
            {friend.ideas.length > 0 && `, and ${friend.ideas.length} idea${friend.ideas.length > 1 ? "s" : ""} to show you`}. Can you beat it?
          </div>
        )}
        {returning && (
          <div className="rounded-full bg-white/90 px-4 py-1.5 text-xs font-extrabold text-ink shadow-lg">
            🦋 your planet remembers you · {progress.bugs.length}/{BUGS.length} bugs · {progress.memories.length}/{MEMORIES.length} memories · {fuelOf(progress)}% fuel
          </div>
        )}
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <button
            disabled={!ready}
            onClick={() => onStart(false)}
            className="btn-juicy group rounded-full bg-gradient-to-b from-[#ff9a84] to-[#ff6457] px-9 py-4 text-lg font-black text-white shadow-[0_6px_0_#c9433f,0_18px_40px_rgba(80,20,60,0.45)] disabled:opacity-60"
          >
            {ready ? (returning ? "▶  Continue exploring" : "▶  Wake up Pip") : "✦ growing the planet…"}
          </button>
          <button disabled={!ready} onClick={() => onStart(true)} className="btn-juicy glass rounded-full px-7 py-3.5 text-base font-extrabold text-ink disabled:opacity-60">
            🤖 Watch him play
          </button>
        </div>
        <p className="text-[11px] font-bold tracking-wide text-white/85 [text-shadow:0_1px_8px_rgba(20,0,50,0.8)] sm:text-xs">
          {touch ? "🎧 best with sound · drag to look around · tap to walk" : "🎧 best with sound · drag to orbit · WASD or tap to walk"}
        </p>
        <p className="text-[11px] font-bold tracking-wide text-white/75 [text-shadow:0_1px_8px_rgba(20,0,50,0.8)]">
          made by{" "}
          <a
            href="https://x.com/shreepvl"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-white/40 underline-offset-2 transition hover:text-white hover:decoration-white"
          >
            @shreepvl
          </a>{" "}
          ·{" "}
          <a
            href="https://github.com/shreepalgoyal/pip-planet"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent("source_clicked", { from: "title" })}
            className="underline decoration-white/40 underline-offset-2 transition hover:text-white hover:decoration-white"
          >
            source on GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}
