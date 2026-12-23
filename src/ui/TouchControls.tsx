import { useRef, useState } from "react";
import type { Game } from "../game/Game";
import { useStore } from "../game/store";

export default function TouchControls({ game }: { game: Game }) {
  const prompt = useStore((s) => s.prompt);
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const move = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    setKnob({ x, y });
    game.setJoystick(x, -y);
  };
  const stop = () => {
    setKnob({ x: 0, y: 0 });
    game.setJoystick(0, 0);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <div
        ref={base}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
        onPointerUp={stop}
        onPointerCancel={stop}
        className="pointer-events-auto absolute bottom-5 left-5 h-32 w-32 touch-none rounded-full border-2 border-white/60 bg-white/20 backdrop-blur-sm"
        aria-label="Movement joystick"
      >
        <div
          className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-cream shadow-xl"
          style={{ transform: `translate(calc(-50% + ${knob.x * 36}px), calc(-50% + ${knob.y * 36}px))` }}
        />
      </div>
      <div className="pointer-events-auto absolute bottom-6 right-5 flex items-end gap-3">
        <button onPointerDown={() => game.interact()} disabled={!prompt} className="btn-juicy glass mb-8 h-16 w-16 rounded-full text-2xl disabled:opacity-40" aria-label="Interact">
          {prompt?.icon ?? "✋"}
        </button>
        <button onPointerDown={() => game.jump()} className="btn-juicy h-18 w-18 rounded-full bg-gradient-to-b from-[#ff9a84] to-[#ff6457] text-2xl font-black text-white shadow-[0_5px_0_#c9433f]" aria-label="Jump">
          ⤒
        </button>
      </div>
    </div>
  );
}
