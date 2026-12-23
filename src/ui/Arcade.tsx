import { useEffect, useRef, useState } from "react";
import type { Game } from "../game/Game";
import { useStore } from "../game/store";
import { Shell } from "./Modals";

const W = 240;
const H = 300;
const GOAL = 15;

type Item = { x: number; y: number; v: number; kind: "commit" | "bug" | "coffee" };

export default function Arcade({ game }: { game: Game }) {
  const best = useStore((s) => s.progress.arcadeBest);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState(0);
  const [over, setOver] = useState<number | null>(null);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    let x = W / 2, score = 0, lives = 3, time = 30, spawn = 0, last = performance.now(), raf = 0, shake = 0, t = 0;
    let items: Item[] = [];
    const keys = { l: false, r: false };
    let pointerX: number | null = null;
    const playing = run > 0;

    const key = (down: boolean) => (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") {
        keys.l = down;
        pointerX = null;
        e.preventDefault();
      }
      if (k === "arrowright" || k === "d") {
        keys.r = down;
        pointerX = null;
        e.preventDefault();
      }
    };
    const kd = key(true), ku = key(false);
    const point = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      pointerX = ((e.clientX - r.left) / r.width) * W;
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    c.addEventListener("pointermove", point);
    c.addEventListener("pointerdown", point);

    const px = (color: string, ax: number, ay: number, w: number, h: number) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(ax), Math.round(ay), w, h);
    };
    const drawItem = (it: Item) => {
      const ix = Math.round(it.x), iy = Math.round(it.y);
      if (it.kind === "commit") {
        px("#3ee07a", ix - 6, iy - 8, 12, 16);
        px("#3ee07a", ix - 8, iy - 6, 16, 12);
        px("#0d3b22", ix - 4, iy, 3, 3);
        px("#0d3b22", ix - 1, iy + 2, 3, 3);
        px("#0d3b22", ix + 2, iy - 2, 3, 3);
        px("#0d3b22", ix + 4, iy - 4, 2, 2);
      } else if (it.kind === "bug") {
        px("#ff5d73", ix - 6, iy - 6, 12, 13);
        px("#2b1230", ix - 4, iy - 10, 8, 5);
        px("#fff", ix - 3, iy - 9, 2, 2);
        px("#fff", ix + 1, iy - 9, 2, 2);
        px("#2b1230", ix - 1, iy - 5, 2, 12);
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) px("#ff5d73", ix + s * 8 - 1, iy - 4 + k * 5 + (Math.floor(t * 8 + k) % 2), 3, 2);
      } else {
        px("#fff3dc", ix - 6, iy - 4, 11, 11);
        px("#fff3dc", ix + 5, iy - 2, 4, 6);
        px("#8a5a3c", ix - 5, iy - 4, 9, 3);
        px("#c9c1e8", ix - 3, iy - 10 + (Math.floor(t * 5) % 2), 2, 4);
        px("#c9c1e8", ix + 1, iy - 11 - (Math.floor(t * 5) % 2), 2, 4);
      }
    };

    const frame = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      t += dt;
      if (playing) {
        time -= dt;
        spawn -= dt;
        const dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
        if (dir) x += dir * 190 * dt;
        else if (pointerX !== null) x += Math.max(-260 * dt, Math.min(260 * dt, pointerX - x));
        x = Math.max(16, Math.min(W - 16, x));
        if (spawn <= 0) {
          spawn = 0.42 + Math.random() * 0.25;
          const r = Math.random();
          items.push({ x: 18 + Math.random() * (W - 36), y: -12, v: 80 + Math.random() * 55 + (30 - time) * 2.2, kind: r < 0.6 ? "commit" : r < 0.92 ? "bug" : "coffee" });
        }
        items = items.filter((it) => {
          it.y += it.v * dt;
          if (it.y > H - 40 && it.y < H - 10 && Math.abs(it.x - x) < 21) {
            if (it.kind === "bug") {
              lives--;
              shake = 0.3;
              game.playSfx("lose");
            } else {
              score += it.kind === "coffee" ? 2 : 1;
              game.playSfx("click");
            }
            return false;
          }
          return it.y < H + 16;
        });
      }
      shake = Math.max(0, shake - dt);
      ctx.save();
      px("#140f2e", 0, 0, W, H);
      if (shake > 0) ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
      for (let i = 0; i < 40; i++) px(i % 7 ? "#4c438f" : "#b8b0ff", (i * 53) % W, (i * 37 + t * (12 + (i % 4) * 9)) % H, 2, 2);
      items.forEach(drawItem);
      const by = H - 30;
      px("#fff0d8", x - 15, by - 8, 30, 22);
      px("#1d1840", x - 11, by - 4, 22, 13);
      px("#8ffbff", x - 7, by - 1, 4, 6);
      px("#8ffbff", x + 3, by - 1, 4, 6);
      px("#ff7a68", x - 19, by - 3, 4, 12);
      px("#ff7a68", x + 15, by - 3, 4, 12);
      px("#3f3566", x - 1, by - 14, 2, 6);
      px("#8ffbff", x - 2, by - 17, 4, 4);
      px("#ff7a68", x - 10, by + 14, 7, 4);
      px("#ff7a68", x + 3, by + 14, 7, 4);
      px("#2c2560", 0, H - 7, W, 7);
      ctx.restore();
      ctx.font = "20px 'VT323', monospace";
      ctx.fillStyle = "#ffe066";
      ctx.textAlign = "left";
      ctx.fillText(`✓ ${score}/${GOAL}`, 8, 20);
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.fillText(`${Math.max(0, Math.ceil(time))}s`, W / 2, 20);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ff5d73";
      ctx.fillText("♥".repeat(Math.max(0, lives)), W - 8, 20);
      if (!playing) {
        ctx.textAlign = "center";
        ctx.fillStyle = "#7ff6ff";
        ctx.font = "34px 'VT323', monospace";
        ctx.fillText("COMMIT CATCHER", W / 2, 108);
        ctx.font = "20px 'VT323', monospace";
        ctx.fillStyle = "#3ee07a";
        ctx.fillText(`catch ${GOAL} green commits`, W / 2, 146);
        ctx.fillStyle = "#ff5d73";
        ctx.fillText("dodge the bugs", W / 2, 168);
        ctx.fillStyle = "#ffe066";
        if (Math.floor(t * 2) % 2) ctx.fillText("▶ INSERT COIN", W / 2, 206);
      }
      if (playing && (lives <= 0 || time <= 0)) {
        game.finishArcade(score);
        setOver(score);
        setRun(0);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      c.removeEventListener("pointermove", point);
      c.removeEventListener("pointerdown", point);
    };
  }, [run, game]);

  return (
    <Shell label="Arcade" onClose={() => game.closeModal()} className="max-w-sm bg-gradient-to-b from-[#6b4bc0] to-[#3b2a70] p-4 text-white sm:p-4">
      <div className="pr-10 font-term text-2xl text-[#ffe066]">★ ARCADE · best {best}</div>
      <div className="relative mx-auto mt-2 overflow-hidden rounded-2xl border-[6px] border-[#1b1238] shadow-[inset_0_0_30px_rgba(0,0,0,0.8)]" style={{ width: "min(100%, 44vh)" }}>
        <canvas ref={canvas} width={W} height={H} className="block w-full touch-none [image-rendering:pixelated]" />
        <div className="scanlines pointer-events-none absolute inset-0" />
        {over !== null && run === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#140f2e]/90 text-center font-term">
            <div className="text-4xl text-[#7ff6ff]">{over >= GOAL ? "YOU WIN!" : "GAME OVER"}</div>
            <div className="text-2xl text-[#ffe066]">score {over}</div>
            {over < GOAL && <div className="text-lg text-white/70">need {GOAL}. you've got this.</div>}
          </div>
        )}
      </div>
      <div className="mt-3 flex justify-center gap-3">
        <button
          autoFocus
          onClick={(e) => {
            e.currentTarget.blur();
            setOver(null);
            setRun((r) => r + 1 || 1);
          }}
          disabled={run > 0}
          className="btn-juicy rounded-full bg-[#ffd447] px-8 py-2.5 font-term text-2xl text-ink shadow-[0_4px_0_#b8941f] disabled:opacity-50"
        >
          {run > 0 ? "playing…" : over === null ? "START" : "RETRY"}
        </button>
      </div>
      <p className="mt-2 text-center text-[11px] font-bold text-white/70">← → / A D, or slide your finger</p>
    </Shell>
  );
}
