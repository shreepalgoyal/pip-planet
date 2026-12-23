import { useEffect, useState } from "react";
import type { Game } from "../game/Game";
import { BUGS, MEMORIES } from "../game/content";
import { formatTime, getState, shareHash, useStore, type Progress } from "../game/store";
import { trackEvent } from "../lib/analytics";
import { Shell } from "./Modals";

function shareText(p: Progress, kind: "photo" | "ship") {
  if (kind === "ship")
    return `I just shipped a whole tiny planet 🌍🚀\n\n🦋 ${p.bugs.length}/${BUGS.length} bugs → butterflies\n💾 ${p.memories.length}/${MEMORIES.length} memories recovered\n🌱 ${p.ideas.length}/5 ideas planted\n⏱️ ${formatTime(p.playMs)}\n\nhello, world 👇`;
  return `greetings from my tiny planet 🌍✨\n\n${p.bugs.length ? `🦋 ${p.bugs.length} bugs turned into butterflies so far\n\n` : ""}hello, world 👇`;
}

const pageUrl = (p: Progress) => (location.protocol.startsWith("http") ? location.href.split("#")[0] + shareHash(p) : "");

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = src;
  });
}

async function compose(src: string, kind: "photo" | "ship", p: Progress): Promise<string> {
  await Promise.all(
    ["italic 600 60px 'Fraunces Variable'", "700 60px 'Caveat'", "800 30px 'Nunito Variable'", "30px 'VT323'"].map((f) => document.fonts.load(f)),
  ).catch(() => {});
  const img = await loadImage(src);
  const W = 1200, M = 48;
  const aspect = Math.min(1.45, Math.max(0.82, img.width / img.height));
  const PW = W - M * 2;
  const PH = Math.round(PW / aspect);
  const bottom = kind === "ship" ? 440 : 250;
  const H = M + PH + bottom;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fbf3e3";
  x.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = Math.random() < 0.5 ? "rgba(120,90,60,0.05)" : "rgba(255,255,255,0.35)";
    x.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
  // cover-crop the screenshot
  const scale = Math.max(PW / img.width, PH / img.height);
  const sw = PW / scale, sh = PH / scale;
  x.save();
  x.beginPath();
  x.roundRect(M, M, PW, PH, 18);
  x.clip();
  x.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, M, M, PW, PH);
  x.restore();
  x.strokeStyle = "rgba(47,37,69,0.18)";
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(M, M, PW, PH, 18);
  x.stroke();

  // postage stamp
  x.save();
  x.translate(W - M - 110, M + 112);
  x.rotate(0.09);
  x.shadowColor = "rgba(30,10,50,0.35)";
  x.shadowBlur = 16;
  x.shadowOffsetY = 6;
  x.fillStyle = "#fffaf0";
  x.fillRect(-72, -88, 144, 176);
  x.shadowColor = "transparent";
  x.fillStyle = "#fbf3e3";
  for (let i = -72; i <= 72; i += 18) for (const yy of [-88, 88]) { x.beginPath(); x.arc(i, yy, 6, 0, 7); x.fill(); }
  for (let j = -88; j <= 88; j += 17.6) for (const xx of [-72, 72]) { x.beginPath(); x.arc(xx, j, 6, 0, 7); x.fill(); }
  const g = x.createLinearGradient(0, -72, 0, 50);
  g.addColorStop(0, "#6d6fc4");
  g.addColorStop(1, "#ff9e7a");
  x.fillStyle = g;
  x.fillRect(-56, -72, 112, 118);
  x.fillStyle = "#7fd87a";
  x.beginPath();
  x.arc(0, 34, 38, 0, 7);
  x.fill();
  x.textAlign = "center";
  x.font = "44px sans-serif";
  x.fillText(kind === "ship" ? "🚀" : "🤖", 0, -6);
  x.fillStyle = "#3b2f4a";
  x.font = "900 13px 'Nunito Variable', sans-serif";
  x.fillText("TINY PLANET · 1¢", 0, 68);
  x.restore();

  let y = M + PH;
  x.textAlign = "left";
  x.fillStyle = "#2f2545";
  if (kind === "ship") {
    x.font = "700 78px 'Caveat', cursive";
    x.fillText("I shipped a tiny world! 🚀", M + 6, y + 88);
    x.font = "800 30px 'Nunito Variable', sans-serif";
    x.fillText(`🦋 ${p.bugs.length}/${BUGS.length} bugs   💾 ${p.memories.length}/${MEMORIES.length} memories   🌱 ${p.ideas.length}/5 ideas   ⏱ ${formatTime(p.playMs)}`, M + 6, y + 142);
    x.fillStyle = "#1a1236";
    x.beginPath();
    x.roundRect(M, y + 168, PW, 190, 18);
    x.fill();
    x.font = "30px 'VT323', monospace";
    x.fillStyle = "#ffe37a";
    x.fillText("$ git log --oneline", M + 24, y + 204);
    p.commits.slice(-5).reverse().forEach((cm, i) => {
      x.fillStyle = "#ffab8f";
      x.fillText(cm.hash, M + 24, y + 236 + i * 27);
      x.fillStyle = "#cfd6ff";
      x.fillText(cm.msg.slice(0, 68), M + 152, y + 236 + i * 27);
    });
    y += 168 + 190;
  } else {
    x.font = "700 78px 'Caveat', cursive";
    x.fillText("greetings from my tiny world ♡", M + 6, y + 96);
    y += 120;
    x.font = "800 28px 'Nunito Variable', sans-serif";
    x.fillStyle = "rgba(47,37,69,0.7)";
    x.fillText(`🦋 ${p.bugs.length}/${BUGS.length}   💾 ${p.memories.length}/${MEMORIES.length}   🌱 ${p.ideas.length}/5`, M + 6, y + 36);
  }
  x.textAlign = "right";
  x.fillStyle = "#ff6457";
  x.font = "italic 600 54px 'Fraunces Variable', serif";
  x.fillText("hello, world_", W - M - 4, H - 34);
  x.textAlign = "left";
  x.fillStyle = "rgba(47,37,69,0.55)";
  x.font = "800 22px 'Nunito Variable', sans-serif";
  const idea = p.ideas.length ? `my idea: “${p.ideas[p.ideas.length - 1].text.slice(0, 46)}”` : new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  x.fillText(idea, M + 6, H - 36);
  return c.toDataURL("image/png");
}

export default function Postcard({ game, image, kind }: { game: Game; image: string; kind: "photo" | "ship" }) {
  const progress = useStore((s) => s.progress);
  const [card, setCard] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    let live = true;
    compose(image, kind, getState().progress).then((url) => live && setCard(url));
    return () => {
      live = false;
    };
  }, [image, kind]);

  const text = shareText(progress, kind);
  const url = pageUrl(progress);
  const intent = `https://x.com/intent/post?text=${encodeURIComponent(text)}${url ? `&url=${encodeURIComponent(url)}` : ""}`;
  const name = kind === "ship" ? "i-shipped-a-tiny-world.png" : "tiny-planet-postcard.png";

  const caption = url ? `${text}\n${url}` : text;
  const copy = async () => {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(caption);
        ok = true;
      }
    } catch {
      /* clipboard blocked or insecure context — fall back below */
    }
    if (!ok) {
      const ta = document.createElement("textarea");
      ta.value = caption;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      ta.remove();
    }
    setCopied(ok);
    trackEvent("copy_caption", { kind, ok });
  };

  const download = () => {
    if (!card) return;
    const a = document.createElement("a");
    a.href = card;
    a.download = name;
    a.click();
  };
  const toFile = async () => new File([await (await fetch(card!)).blob()], name, { type: "image/png" });

  useEffect(() => {
    if (!card) return;
    try {
      const probe = new File([new Blob()], name, { type: "image/png" });
      setCanShare(!!navigator.canShare?.({ files: [probe] }));
    } catch {
      setCanShare(false);
    }
  }, [card, name]);

  return (
    <Shell label="Postcard" onClose={() => game.closeModal()} className="max-w-xl">
      <h2 className="pr-10 font-display text-2xl font-semibold italic sm:text-3xl">{kind === "ship" ? "You shipped it. 🎉" : "A postcard from your planet"}</h2>
      <p className="text-xs font-bold text-ink/55">
        {kind === "ship" ? "The rocket carried every butterfly-bug and idea you grew. Show someone!" : "Save the image, then attach it to your post."}
        {url && progress.ideas.length > 0 && " Your link carries your ideas to a friend's planet. 💌"}
      </p>
      <div className="mt-3 flex justify-center">
        {card ? (
          <img src={card} alt="Your tiny planet postcard" className="max-h-[52dvh] w-auto max-w-full animate-pop rounded-lg shadow-[0_14px_40px_rgba(40,18,74,0.3)]" />
        ) : (
          <div className="flex h-56 items-center text-sm font-black text-ink/50">printing your postcard…</div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button disabled={!card} onClick={() => { trackEvent("postcard_download", { kind }); download(); }} className="btn-juicy rounded-full bg-gradient-to-b from-[#ff9a84] to-[#ff6457] px-5 py-2.5 text-sm font-black text-white shadow-[0_4px_0_#c9433f] disabled:opacity-40">
          ⬇ Save image
        </button>
        <a href={intent} target="_blank" rel="noopener noreferrer" onClick={() => { trackEvent("post_on_x", { kind }); download(); }} className="btn-juicy rounded-full bg-[#14121c] px-5 py-2.5 text-sm font-black text-white shadow-[0_4px_0_#000]">
          Post on 𝕏
        </a>
        {canShare && (
          <button
            onClick={async () => {
              trackEvent("native_share", { kind });
              try {
                await navigator.share({ files: [await toFile()], text: url ? `${text}\n${url}` : text });
              } catch {
                /* share sheet dismissed */
              }
            }}
            className="btn-juicy rounded-full bg-teal px-5 py-2.5 text-sm font-black text-white shadow-[0_4px_0_#1d8a7e]"
          >
            Share…
          </button>
        )}
        <button onClick={() => void copy()} className="btn-juicy rounded-full bg-ink/10 px-4 py-2.5 text-sm font-black">
          {copied ? "✓ copied" : "Copy caption"}
        </button>
      </div>
      {kind === "ship" && (
        <div className="mt-3 text-center">
          <button onClick={() => game.closeModal()} className="text-sm font-black text-ink/55 underline">
            keep exploring
          </button>
        </div>
      )}
    </Shell>
  );
}
