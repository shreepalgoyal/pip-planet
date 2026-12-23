import { useMemo, useState } from "react";
import type { Game } from "../game/Game";
import { CONSTELLATIONS } from "../game/content";
import { mulberry32 } from "../game/noise";
import { getState, useStore } from "../game/store";
import { Shell } from "./Modals";

const firstMissing = () => CONSTELLATIONS.findIndex((c) => !getState().progress.stars.includes(c.id));

export default function Stargazing({ game }: { game: Game }) {
  const found = useStore((s) => s.progress.stars);
  const [index, setIndex] = useState(firstMissing);
  const [step, setStep] = useState(0);
  const stars = useMemo(() => {
    const r = mulberry32(99);
    return Array.from({ length: 90 }, () => ({ x: r() * 400, y: r() * 400, s: r() * 1.4 + 0.3, d: r() * 3 }));
  }, []);

  const c = index >= 0 ? CONSTELLATIONS[index] : null;
  const done = !!c && step >= c.points.length;
  const P = (i: number): [number, number] => [c!.points[i][0] * 340 + 30, c!.points[i][1] * 340 + 30];
  const unique = c ? c.points.length - 1 : 0;

  const click = (i: number) => {
    if (!c || done) return;
    const target = step === unique ? 0 : step;
    if (i !== target) return;
    game.playSfx("star");
    const next = step + 1;
    setStep(next);
    if (next >= c.points.length) game.completeStars(c.id);
  };

  return (
    <Shell label="Stargazing" onClose={() => game.closeModal()} className="bg-gradient-to-b from-[#0d1033] to-[#2a2260] p-4 text-white sm:p-5">
      <h2 className="pr-10 font-display text-2xl font-semibold italic">🔭 Stargazer Ridge</h2>
      <p className="text-xs font-bold text-white/65">
        {c ? (done ? "beautiful." : `Tap the glowing star to draw · ${found.length + 1} of ${CONSTELLATIONS.length}`) : "The sky is full of your drawings."}
      </p>
      <svg viewBox="0 0 400 400" className="mx-auto mt-3 block w-full max-w-[min(100%,52vh)] touch-manipulation rounded-2xl bg-[radial-gradient(circle_at_50%_40%,#28306e,#090b24)]">
        {stars.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#fff" opacity="0.7">
            <animate attributeName="opacity" values="0.2;0.9;0.2" dur={`${2 + s.d}s`} repeatCount="indefinite" />
          </circle>
        ))}
        {c &&
          c.points.slice(1, step).map((_, i) => {
            const [a, b] = P(i);
            const [x, y] = P(i + 1);
            return <line key={i} x1={a} y1={b} x2={x} y2={y} stroke="#9fdcff" strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />;
          })}
        {c &&
          c.points.slice(0, -1).map((_, i) => {
            const [x, y] = P(i);
            const isNext = !done && i === (step === unique ? 0 : step);
            const lit = i < step;
            return (
              <g key={`${c.id}-${i}`} onClick={() => click(i)} className="cursor-pointer">
                <circle cx={x} cy={y} r="19" fill="transparent" />
                {isNext && (
                  <circle cx={x} cy={y} r="11" fill="none" stroke="#ffe066" strokeWidth="2">
                    <animate attributeName="r" values="8;17;8" dur="1.3s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="1;0.2;1" dur="1.3s" repeatCount="indefinite" />
                  </circle>
                )}
                <circle cx={x} cy={y} r={lit || isNext ? 6 : 4} fill={lit ? "#9fdcff" : isNext ? "#ffe066" : "#e8e6ff"} />
                {!done && (
                  <text x={x + 10} y={y - 8} fill="#fff" opacity={isNext ? 1 : 0.45} fontSize="13" fontWeight="800">
                    {i + 1}
                  </text>
                )}
              </g>
            );
          })}
      </svg>
      {done && c && (
        <div className="mt-3 animate-pop text-center">
          <div className="font-display text-2xl italic text-[#ffe066]">{c.name}</div>
          <div className="text-sm font-bold text-white/80">{c.story}</div>
        </div>
      )}
      <div className="mt-4 flex justify-center gap-3">
        {done && firstMissing() >= 0 && (
          <button
            onClick={() => {
              setIndex(firstMissing());
              setStep(0);
            }}
            className="btn-juicy rounded-full bg-[#ffd447] px-5 py-2.5 text-sm font-black text-ink"
          >
            next constellation →
          </button>
        )}
        {(done || !c) && (
          <button onClick={() => game.closeModal()} className="btn-juicy rounded-full bg-white/15 px-5 py-2.5 text-sm font-black">
            look up at the sky ✨
          </button>
        )}
      </div>
    </Shell>
  );
}
