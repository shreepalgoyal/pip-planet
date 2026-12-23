import { useEffect, useRef, useState } from "react";
import { Game } from "./game/Game";
import { useStore } from "./game/store";
import Hud from "./ui/Hud";
import Modals from "./ui/Modals";
import TitleScreen from "./ui/TitleScreen";
import TouchControls from "./ui/TouchControls";

const FONTS = ["900 40px 'Nunito Variable'", "24px 'VT323'", "700 36px 'Caveat'", "italic 600 40px 'Fraunces Variable'"];

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [failed, setFailed] = useState(false);
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const screen = useStore((s) => s.screen);
  const modal = useStore((s) => s.modal);
  const cinematic = useStore((s) => s.cinematic);
  const photo = useStore((s) => s.photoMode);

  useEffect(() => {
    let instance: Game | null = null;
    let cancelled = false;
    // fonts first, so signs and screens painted into textures look right
    const timer = window.setTimeout(async () => {
      await Promise.race([Promise.all(FONTS.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
      if (cancelled) return;
      try {
        instance = new Game(host.current!, bubble.current!);
        setGame(instance);
      } catch (err) {
        console.error(err);
        setFailed(true);
      }
    }, 80);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      instance?.dispose();
      setGame(null);
    };
  }, []);

  return (
    <main className="fixed inset-0 overflow-hidden bg-[linear-gradient(180deg,#4b3f8f,#c77a9c_55%,#ffb38a)]">
      <div ref={host} className={`absolute inset-0 transition-opacity duration-1000 ${game ? "opacity-100" : "opacity-0"}`} aria-label="Pip's tiny planet, a 3D world" />

      <div ref={bubble} className="pointer-events-none absolute left-0 top-0 z-10 w-max max-w-[220px] rounded-2xl bg-cream px-3.5 py-2 text-center text-[13px] font-black leading-snug text-ink opacity-0 shadow-[0_8px_24px_rgba(40,18,74,0.3)] transition-opacity duration-200 after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:border-8 after:border-transparent after:border-t-cream" />

      {screen === "title" && !failed && <TitleScreen ready={!!game} onStart={(auto) => game?.begin(auto)} />}
      {screen === "playing" && game && (
        <>
          <Hud game={game} touch={touch} />
          {touch && !modal && !cinematic && !photo && <TouchControls game={game} />}
          <Modals game={game} />
        </>
      )}
      {failed && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
          <div className="glass max-w-sm rounded-3xl p-6">
            <div className="text-4xl">🛰️</div>
            <p className="mt-2 font-black">Pip's planet needs WebGL to exist. Try a recent browser with hardware acceleration on.</p>
          </div>
        </div>
      )}
    </main>
  );
}
