import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Game } from "../game/Game";
import { IDEAS, LETTERS, MEMORIES } from "../game/content";
import { useStore } from "../game/store";
import { trackEvent } from "../lib/analytics";
import { cn } from "../utils/cn";
import Arcade from "./Arcade";
import Fishing from "./Fishing";
import Postcard from "./Postcard";
import Stargazing from "./Stargazing";

export function Shell({ children, onClose, className, label }: { children: ReactNode; onClose: () => void; className?: string; label: string }) {
  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-[#1c0f38]/45 p-3 backdrop-blur-[3px] sm:p-6"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label={label} className={cn("scroll-soft relative max-h-full w-full max-w-md animate-pop overflow-y-auto rounded-[28px] bg-cream p-5 shadow-[0_30px_80px_rgba(20,5,45,0.55)] sm:p-6", className)}>
        <button onClick={onClose} aria-label="Close" className="btn-juicy absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-ink/10 text-sm font-black text-ink">
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}

function Primary({ children, onClick, disabled, autoFocus }: { children: ReactNode; onClick: () => void; disabled?: boolean; autoFocus?: boolean }) {
  return (
    <button type="button" autoFocus={autoFocus} disabled={disabled} onClick={onClick} className="btn-juicy rounded-full bg-gradient-to-b from-[#ff9a84] to-[#ff6457] px-6 py-2.5 text-sm font-black text-white shadow-[0_4px_0_#c9433f] disabled:opacity-40">
      {children}
    </button>
  );
}

function Memory({ id, game }: { id: number; game: Game }) {
  const count = useStore((s) => s.progress.memories.length);
  const m = MEMORIES[id];
  return (
    <Shell label="Memory recovered" onClose={() => game.closeModal()} className="bg-gradient-to-b from-[#4f6cf0] to-[#3a46b8] p-4 text-white sm:p-5">
      <div className="flex items-center gap-2 pr-10 font-term text-lg text-white/85">
        💾 memory recovered · {count}/{MEMORIES.length}
      </div>
      <div className="mx-auto mt-3 h-6 w-2/3 rounded-t-lg bg-gradient-to-b from-[#eef0fa] to-[#c9cce0]">
        <div className="ml-auto mr-4 h-full w-5 bg-[#4a4a6a]" />
      </div>
      <div className="rounded-2xl bg-cream px-5 py-6 text-ink">
        <div className="font-term text-xl text-coral">A:\{m.title}</div>
        <p className="mt-3 whitespace-pre-line font-display text-[1.35rem] italic leading-snug">{m.text}</p>
      </div>
      <div className="mt-4 flex justify-center">
        <Primary autoFocus onClick={() => game.closeModal()}>
          keep it ♡
        </Primary>
      </div>
    </Shell>
  );
}

function Letter({ index, game }: { index: number; game: Game }) {
  const l = LETTERS[index];
  return (
    <Shell label="A letter" onClose={() => game.closeModal()} className="bg-[#fffaf0]">
      <div className="text-3xl">💌</div>
      <div className="mt-2 rounded-xl bg-[repeating-linear-gradient(transparent,transparent_35px,rgba(90,120,220,0.18)_36px)] pb-1">
        <p className="font-hand text-[1.75rem] leading-[36px]">Dear Pip,</p>
        <p className="font-hand text-[1.75rem] leading-[36px]">{l.text}</p>
        <p className="text-right font-hand text-[1.6rem] leading-[36px]">— {l.from}</p>
      </div>
      <div className="mt-5 flex justify-center">
        <Primary autoFocus onClick={() => game.closeModal()}>
          fold it carefully
        </Primary>
      </div>
    </Shell>
  );
}

function Idea({ plot, game }: { plot: number; game: Game }) {
  const [text, setText] = useState("");
  const [suggestions] = useState(() => [...IDEAS].sort(() => Math.random() - 0.5).slice(0, 4));
  const plant = (value: string) => {
    game.plantIdea(plot, value);
    game.closeModal();
  };
  return (
    <Shell label="Plant an idea" onClose={() => game.closeModal()}>
      <div className="text-4xl">🌱</div>
      <h2 className="mt-1 font-display text-3xl font-semibold italic">Plant an idea</h2>
      <p className="mt-1 text-sm font-semibold text-ink/65">What doesn't exist yet, but should? It will grow into a tree on Pip's planet (and show up on your ship card).</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) plant(text);
        }}
      >
        <input
          autoFocus
          value={text}
          maxLength={60}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && game.closeModal()}
          placeholder="an app that…"
          className="mt-4 w-full rounded-2xl border-2 border-ink/10 bg-white px-4 py-3 text-base font-bold outline-none focus:border-teal"
        />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button type="button" key={s} onClick={() => setText(s)} className="btn-juicy rounded-full bg-teal/15 px-3 py-1.5 text-xs font-extrabold text-[#137c70]">
              {s}
            </button>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={() => plant("")} className="btn-juicy rounded-full px-4 py-2.5 text-sm font-black text-ink/60">
            🎲 surprise me
          </button>
          <Primary disabled={!text.trim()} onClick={() => plant(text)}>
            plant it 🌱
          </Primary>
        </div>
      </form>
    </Shell>
  );
}

const DUCK: { pip: string; choices: string[] }[] = [
  { pip: "Okay, duck. My code doesn't work.", choices: ["Explain what it should do", "Just stare at it together"] },
  { pip: "So… it loads the butterflies, then loops over every one and… hm.", choices: ["Keep going", "Read it line by line"] },
  { pip: "Wait. If I changed the file… did I ever actually SAVE it?", choices: ["Of course I saved it", "…let me check"] },
  { pip: "It wasn't saved. It was never saved. 🫠", choices: ["Thank you, duck."] },
];

function Duck({ game }: { game: Game }) {
  const [step, setStep] = useState(0);
  const [chat, setChat] = useState<{ me: boolean; text: string }[]>([{ me: true, text: DUCK[0].pip }]);
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    scroller.current?.scrollTo({ top: 9999, behavior: "smooth" });
  }, [chat]);

  const choose = (choice: string) => {
    if (step === DUCK.length - 1) {
      game.finishDuck();
      game.closeModal();
      return;
    }
    setBusy(true);
    setChat((c) => [...c, { me: true, text: choice }]);
    timers.current.push(
      window.setTimeout(() => {
        game.playSfx("quack");
        setChat((c) => [...c, { me: false, text: step === 1 ? "quack?" : "quack." }]);
      }, 450),
      window.setTimeout(() => {
        setChat((c) => [...c, { me: true, text: DUCK[step + 1].pip }]);
        setStep(step + 1);
        setBusy(false);
      }, 1200),
    );
  };

  return (
    <Shell label="Rubber duck debugging" onClose={() => game.closeModal()} className="bg-[#fff6d6]">
      <div className="flex items-center gap-3">
        <div className="animate-wiggle text-5xl">🦆</div>
        <div>
          <h2 className="font-display text-2xl font-semibold italic">Professor Quackers</h2>
          <p className="text-xs font-bold text-ink/55">Senior Debugging Consultant · 0 interruptions since 2003</p>
        </div>
      </div>
      <div ref={scroller} className="scroll-soft mt-4 flex h-56 flex-col gap-2 overflow-y-auto pr-1">
        {chat.map((m, i) => (
          <div key={i} className={cn("max-w-[85%] animate-pop rounded-2xl px-3.5 py-2 text-sm font-bold", m.me ? "self-end rounded-br-sm bg-ink text-cream" : "self-start rounded-bl-sm bg-sun text-ink")}>
            {m.text}
          </div>
        ))}
      </div>
      <div className="mt-3 flex min-h-11 flex-wrap justify-center gap-2">
        {!busy &&
          DUCK[step].choices.map((c) => (
            <Primary key={c} onClick={() => choose(c)}>
              {c}
            </Primary>
          ))}
      </div>
    </Shell>
  );
}

const CONTROLS: [string, string][] = [
  ["WASD / arrows", "walk (hold Shift to run)"],
  ["Tap / click", "walk there · tap Pip to say hi"],
  ["Drag · scroll", "orbit the camera · zoom"],
  ["Space", "jump"],
  ["E", "interact"],
  ["G", "agent mode: Pip plays himself"],
  ["V", "planet view"],
  ["P", "photo mode"],
  ["T · M", "time of day · mute"],
];

const TOUCH_CONTROLS: [string, string][] = [
  ["Joystick", "walk (push it all the way to run)"],
  ["Drag", "orbit the camera"],
  ["Pinch", "zoom in and out"],
  ["Tap ground / object", "walk there · interact"],
  ["Tap Pip", "say hi"],
  ["Jump button", "jump"],
  ["Toolbar", "agent mode · time · planet view · photo mode · sound"],
  ["Photo mode", "drag to compose · pick a filter · tap the shutter"],
];

const REPO_URL = "https://github.com/shreepalgoyal/pip-planet";

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

function Help({ game }: { game: Game }) {
  const [confirm, setConfirm] = useState(false);
  const controls = window.matchMedia("(pointer: coarse)").matches ? TOUCH_CONTROLS : CONTROLS;
  return (
    <Shell label="Help" onClose={() => game.closeModal()} className="max-w-lg">
      <h2 className="font-display text-3xl font-semibold italic">hello, world</h2>
      <p className="mt-2 text-sm font-semibold leading-relaxed text-ink/70">
        Pip woke up on a tiny planet with a few problems: ten bugs are loose, his memories fell off some floppy disks, and the idea garden is empty. Every good thing you do fuels the
        rocket. At 100%, head to the Launch Pad and <b>ship it</b>.
      </p>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
        {controls.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="font-term text-[17px] leading-tight text-coral">{k}</dt>
            <dd className="font-bold text-ink/75">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => (confirm ? game.resetWorld() : setConfirm(true))} className="text-xs font-extrabold text-ink/45 underline">
            {confirm ? "really reset? click again" : "reset my planet"}
          </button>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View source on GitHub"
            title="View source on GitHub"
            onClick={() => trackEvent("source_clicked", { from: "help" })}
            className="btn-juicy flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink/10 text-ink/65 transition hover:bg-ink/15 hover:text-ink"
          >
            <GitHubIcon className="h-[18px] w-[18px]" />
          </a>
        </div>
        <Primary autoFocus onClick={() => game.closeModal()}>
          let's explore
        </Primary>
      </div>
    </Shell>
  );
}

function GitLog({ game }: { game: Game }) {
  const commits = useStore((s) => s.progress.commits);
  return (
    <Shell label="git log" onClose={() => game.closeModal()} className="max-w-lg bg-[#171033] text-white">
      <h2 className="font-term text-2xl text-[#ffe37a]">$ git log --oneline</h2>
      <div className="scroll-soft mt-3 max-h-[55vh] overflow-y-auto font-term text-lg leading-tight">
        {commits.length === 0 && <p className="text-white/60">No commits yet. Go make some history.</p>}
        {[...commits].reverse().map((c, i) => (
          <div key={c.hash + i} className="flex gap-2 py-0.5">
            <span className="shrink-0 text-[#ffab8f]">{c.hash}</span>
            <span className="text-[#cfd6ff]">{c.msg}</span>
          </div>
        ))}
      </div>
    </Shell>
  );
}

export default function Modals({ game }: { game: Game }) {
  const modal = useStore((s) => s.modal);
  if (!modal) return null;
  switch (modal.type) {
    case "memory":
      return <Memory id={modal.id} game={game} />;
    case "letter":
      return <Letter index={modal.index} game={game} />;
    case "idea":
      return <Idea plot={modal.plot} game={game} />;
    case "duck":
      return <Duck game={game} />;
    case "help":
      return <Help game={game} />;
    case "log":
      return <GitLog game={game} />;
    case "fishing":
      return <Fishing game={game} />;
    case "arcade":
      return <Arcade game={game} />;
    case "stars":
      return <Stargazing game={game} />;
    case "postcard":
      return <Postcard game={game} image={modal.image} kind={modal.kind} />;
  }
}
