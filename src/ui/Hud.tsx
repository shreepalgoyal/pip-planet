import { useEffect, useRef, useState } from "react";
import type { Game } from "../game/Game";
import { BUGS, MEMORIES } from "../game/content";
import { FILTERS } from "../game/post";
import { fuelOf, useStore, type Progress } from "../game/store";
import { cn } from "../utils/cn";

const joys = (p: Progress): [string, boolean][] => [
  ["🎣 Catch 3 fish", p.fish.length >= 3],
  ["🕹️ Win Commit Catcher", p.arcadeWon],
  ["🔭 Draw 3 constellations", p.stars.length >= 3],
  ["🦆 Debug with the duck", p.duck],
  ["🐈 Pet the cat", p.pets > 0],
  ["☕ Have a coffee", p.coffees > 0],
  ["🔥 Rest by the campfire", !!p.flags.campfire],
  ["🌬️ Run the windmill build", !!p.flags.windmill],
  ["📬 Read your mail", !!p.flags.mailbox],
  ["📼 Change the tape", !!p.flags.boombox],
  ["🌙 Enable dark mode", !!p.flags.darkmode],
  ["🔴 ???", !!p.flags.redbutton],
];

function Row({ icon, label, n, total }: { icon: string; label: string; n: number; total: number }) {
  const done = n >= total;
  return (
    <div className="flex items-center gap-2 text-[13px] font-bold">
      <span className="w-5 text-center">{icon}</span>
      <span className={cn("flex-1", done && "text-ink/45 line-through")}>{label}</span>
      <span className={cn("rounded-full px-2 text-[11px] font-black tabular-nums", done ? "bg-teal text-white" : "bg-ink/8")}>{done ? "✓" : `${n}/${total}`}</span>
    </div>
  );
}

function QuestCard() {
  const p = useStore((s) => s.progress);
  const [open, setOpen] = useState(() => window.innerWidth > 800 && window.innerHeight > 620);
  const [more, setMore] = useState(false);
  const fuel = fuelOf(p);
  const list = joys(p);
  const found = list.filter(([, d]) => d).length;

  return (
    <div className="glass pointer-events-auto w-[min(17rem,calc(100vw-10.5rem))] rounded-3xl p-3 sm:p-3.5">
      <button className="flex w-full items-center gap-2 text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={cn("text-xl", fuel >= 100 && "animate-wiggle")}>🚀</span>
        <span className="flex-1">
          <span className="flex items-baseline justify-between text-[11px] font-black uppercase tracking-wider text-ink/70">
            <span>{fuel >= 100 ? "Ready to ship!" : "Rocket fuel"}</span>
            <span className="tabular-nums">{fuel}%</span>
          </span>
          <span className="mt-1 block h-2.5 overflow-hidden rounded-full bg-ink/10">
            <span className="block h-full rounded-full bg-gradient-to-r from-coral via-sun to-teal transition-[width] duration-700" style={{ width: `${Math.max(3, fuel)}%` }} />
          </span>
        </span>
        <span className={cn("text-ink/50 transition-transform", open && "rotate-180")}>▾</span>
      </button>
      {open && (
        <div className="mt-3 space-y-1.5 border-t border-ink/10 pt-3">
          <Row icon="🐛" label="Debug the world" n={p.bugs.length} total={BUGS.length} />
          <Row icon="💾" label="Lost memories" n={p.memories.length} total={MEMORIES.length} />
          <Row icon="🌱" label="Plant ideas" n={p.ideas.length} total={5} />
          <button className="w-full text-left" onClick={() => setMore((v) => !v)}>
            <Row icon="✨" label={`Little joys ${more ? "▴" : "▾"}`} n={found} total={list.length} />
          </button>
          {more && (
            <ul className="scroll-soft max-h-[28vh] space-y-0.5 overflow-y-auto pl-7 text-[12px] font-bold">
              {list.map(([label, done]) => (
                <li key={label} className={done ? "text-teal" : "text-ink/60"}>
                  {done ? "✓ " : "○ "}
                  {label}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Tool({ icon, label, hint, active, onClick }: { icon: string; label?: string; hint: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      title={hint}
      aria-label={hint}
      aria-pressed={active}
      onClick={(e) => {
        onClick();
        e.currentTarget.blur();
      }}
      className={cn("btn-juicy glass pointer-events-auto flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-2.5 text-lg sm:h-11 sm:min-w-11", active && "!bg-ink !text-cream")}
    >
      <span>{icon}</span>
      {label && <span className="hidden pr-1 text-[13px] font-black lg:inline">{label}</span>}
    </button>
  );
}

function Toolbar({ game }: { game: Game }) {
  const agent = useStore((s) => s.agentMode);
  const muted = useStore((s) => s.muted);
  const planet = useStore((s) => s.planetView);
  const phase = useStore((s) => s.phase);
  return (
    <div className="flex max-w-[9.25rem] flex-wrap justify-end gap-1.5 sm:max-w-none sm:gap-2">
      <Tool icon="🤖" label={agent ? "Agent: on" : "Agent mode"} hint="Agent mode — Pip plays himself (G)" active={agent} onClick={() => game.setAgent(!agent)} />
      <Tool icon={phase === "night" ? "🌙" : phase === "day" ? "☀️" : phase === "dawn" ? "🌅" : "🌇"} hint="Change time of day (T)" onClick={() => game.cycleTime()} />
      <Tool icon="🪐" hint="Planet view — orbit the whole world (V)" active={planet} onClick={() => game.togglePlanetView()} />
      <Tool icon="📷" hint="Photo mode (P)" onClick={() => game.setPhotoMode(true)} />
      <Tool icon={muted ? "🔇" : "🔊"} hint="Sound (M)" onClick={() => game.toggleMute()} />
      <Tool icon="❓" hint="Help (H)" onClick={() => game.openModal({ type: "help" })} />
    </div>
  );
}

function Banner() {
  const banner = useStore((s) => s.banner);
  if (!banner) return null;
  return (
    <div key={banner.key} className="pointer-events-none absolute inset-x-0 top-[29%] flex animate-banner flex-col items-center px-4 text-center sm:top-[11%]">
      <div className="text-3xl drop-shadow-lg">{banner.icon}</div>
      <div className="font-display text-[clamp(1.9rem,5vw,3.4rem)] font-semibold italic leading-tight text-white [text-shadow:0_3px_24px_rgba(40,10,80,0.75),0_1px_2px_rgba(40,10,80,0.6)]">{banner.name}</div>
      <div className="mt-1 flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.3em] text-white/95 [text-shadow:0_1px_10px_rgba(30,0,60,0.9)] sm:text-xs">
        <span className="h-px w-8 bg-white/70" />
        {banner.sub}
        <span className="h-px w-8 bg-white/70" />
      </div>
    </div>
  );
}

function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div className="pointer-events-none flex w-[min(19rem,74vw)] flex-col items-end gap-2 max-sm:fixed max-sm:left-2.5 max-sm:top-[6.6rem] max-sm:w-[calc(100vw-7.6rem)] max-sm:items-start" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="glass flex w-full animate-toast items-start gap-2.5 rounded-2xl px-3 py-2">
          <span className="text-2xl leading-none">{t.icon}</span>
          <span className="min-w-0">
            <span className="block text-[13px] font-black leading-tight">{t.title}</span>
            {t.body && <span className="mt-0.5 line-clamp-3 block text-[11.5px] font-semibold leading-snug text-ink/70">{t.body}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

const KIND = { cmd: "text-[#ffe37a]", info: "text-[#cfd6ff]", ok: "text-[#8dffb8]", warn: "text-[#ffab8f]", pip: "text-[#ff9ad5]" };

function Terminal({ game }: { game: Game }) {
  const log = useStore((s) => s.log);
  const agent = useStore((s) => s.agentMode);
  return (
    <button
      onClick={() => game.openModal({ type: "log" })}
      className={cn("pointer-events-auto w-[min(23rem,80vw)] overflow-hidden rounded-2xl border border-white/15 bg-[#160f30]/80 text-left shadow-2xl backdrop-blur-md", !agent && "hidden md:block")}
      title="Open git log"
    >
      <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff6b6b]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#ffd166]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#5ee08a]" />
        <span className="ml-1 font-term text-sm text-white/55">pip@tiny-world: ~</span>
        {agent && <span className="ml-auto rounded-full bg-[#5ee08a]/20 px-2 font-term text-sm text-[#8dffb8]">● agent running</span>}
      </div>
      <div className="flex h-[4.6rem] flex-col justify-end overflow-hidden px-3 py-1.5 font-term text-[15px] leading-[1.15] sm:h-[6.4rem] sm:text-base">
        {log.slice(-6).map((l) => (
          <div key={l.id} className={cn("shrink-0 truncate", KIND[l.kind])}>
            {l.text}
          </div>
        ))}
        <div className="shrink-0 text-white/60">
          $ <span className="inline-block h-3 w-2 animate-blink bg-white/70" />
        </div>
      </div>
    </button>
  );
}

function Radar({ game }: { game: Game }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    game.setRadar(ref.current);
    return () => game.setRadar(null);
  }, [game]);
  return <canvas ref={ref} width={264} height={264} className="h-[84px] w-[84px] rounded-full border-[3px] border-white/80 shadow-[0_8px_28px_rgba(40,18,74,0.35)] sm:h-[132px] sm:w-[132px]" title="Radar: red = bugs, blue = memories" />;
}

function Prompt({ game, touch }: { game: Game; touch: boolean }) {
  const prompt = useStore((s) => s.prompt);
  if (!prompt) return null;
  return (
    <button
      key={prompt.label}
      onClick={(e) => {
        game.interact();
        e.currentTarget.blur();
      }}
      className="btn-juicy glass pointer-events-auto flex animate-pop items-center gap-2.5 whitespace-nowrap rounded-full py-2 pl-2 pr-5 text-[15px] font-black"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-b from-[#ff9a84] to-[#ff6457] text-lg shadow">{prompt.icon}</span>
      {prompt.label}
      {!touch && <kbd className="ml-1 rounded-md border border-ink/20 bg-white px-1.5 text-[11px] font-black text-ink/60 shadow-[0_2px_0_rgba(47,37,69,0.2)]">E</kbd>}
    </button>
  );
}

function PhotoMode({ game }: { game: Game }) {
  const filter = useStore((s) => s.filter);
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {["left-4 top-4 border-l-4 border-t-4", "right-4 top-4 border-r-4 border-t-4", "bottom-4 left-4 border-b-4 border-l-4", "bottom-4 right-4 border-b-4 border-r-4"].map((c) => (
        <span key={c} className={cn("absolute h-9 w-9 rounded-sm border-white/85", c)} />
      ))}
      <div className="absolute inset-x-0 top-6 text-center font-term text-xl tracking-widest text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.6)]">
        <span className="animate-blink text-[#ff5d6c]">●</span> PHOTO MODE · drag to compose
      </div>
      <div className="absolute inset-x-0 bottom-7 flex flex-col items-center gap-3 px-6">
        <div className="pointer-events-auto flex max-w-full flex-wrap justify-center gap-1.5">
          {FILTERS.map((f, i) => (
            <button key={f} onClick={() => game.setFilter(i)} className={cn("btn-juicy glass rounded-full px-3 py-1.5 text-xs font-black", filter === i && "!bg-ink !text-cream")}>
              {f}
            </button>
          ))}
        </div>
        <div className="pointer-events-auto flex items-center gap-5">
          <button onClick={() => game.setPhotoMode(false)} className="btn-juicy glass h-11 rounded-full px-5 text-sm font-black">
            ✕ Exit
          </button>
          <button onClick={() => game.takePhoto()} aria-label="Take photo" className="btn-juicy flex h-18 w-18 items-center justify-center rounded-full border-4 border-white bg-white/25 shadow-2xl">
            <span className="h-13 w-13 rounded-full bg-white" />
          </button>
          <span className="w-[5.2rem]" />
        </div>
      </div>
    </div>
  );
}

export default function Hud({ game, touch }: { game: Game; touch: boolean }) {
  const photo = useStore((s) => s.photoMode);
  const cinematic = useStore((s) => s.cinematic);
  const countdown = useStore((s) => s.countdown);
  const planet = useStore((s) => s.planetView);
  const agent = useStore((s) => s.agentMode);

  if (cinematic) {
    return (
      <div className="pointer-events-none absolute inset-0 z-20">
        <div className="absolute inset-x-0 top-0 h-[7vh] bg-black" />
        <div className="absolute inset-x-0 bottom-0 h-[7vh] bg-black" />
        {countdown && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div key={countdown} className="animate-count text-center font-display text-[clamp(4rem,16vw,11rem)] font-bold italic text-white [text-shadow:0_6px_0_#ff6457,0_12px_50px_rgba(30,0,60,0.8)]">
              {countdown}
            </div>
          </div>
        )}
      </div>
    );
  }
  if (photo) return <PhotoMode game={game} />;

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <div className="absolute left-2.5 top-2.5 sm:left-4 sm:top-4">
        <QuestCard />
      </div>
      <div className="absolute right-2.5 top-2.5 flex flex-col items-end gap-2 sm:right-4 sm:top-4">
        <Toolbar game={game} />
        {touch && <Radar game={game} />}
        <Toasts />
      </div>
      <Banner />
      <div className={cn("absolute left-2.5 sm:left-4", touch ? "bottom-[9.6rem]" : "bottom-4")}>{(!touch || agent) && <Terminal game={game} />}</div>
      {!touch && (
        <div className="absolute bottom-4 right-4">
          <Radar game={game} />
        </div>
      )}
      <div className={cn("absolute inset-x-0 flex flex-col items-center gap-2 px-3", touch ? "bottom-[10rem]" : "bottom-[9.5rem] xl:bottom-6")}>
        {planet && <div className="glass rounded-full px-4 py-1.5 text-xs font-black">🪐 drag to spin · scroll to zoom · tap to send Pip · V to return</div>}
        <Prompt game={game} touch={touch} />
      </div>
    </div>
  );
}
