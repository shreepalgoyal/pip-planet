import { inject, pageview, track } from "@vercel/analytics";

type Props = Record<string, string | number | boolean | null>;
type Queued = [name: string, props?: Props];

let ready = false;
let started = false;
const queue: Queued[] = [];

function send(name: string, props?: Props) {
  try {
    if (props) track(name, props);
    else track(name);
    pageview({ path: `/events/${name}` });
  } catch {
    /* analytics must never interrupt play */
  }
}

/** Load Vercel Web Analytics in production builds (local dev stays quiet). */
export function initAnalytics() {
  if (ready || !import.meta.env.PROD) return;
  ready = true;
  inject();

  // Wait until the page has loaded and the analytics script has taken over, so
  // its automatic first pageview (with referrer) goes out before our events.
  const flush = () => {
    if (started) return;
    started = true;
    queue.splice(0).forEach(([name, props]) => send(name, props));
  };
  const waitForScript = (tries = 0) => {
    const loaded = !!(window as unknown as { vai?: boolean }).vai;
    if (loaded || tries >= 40) flush();
    else window.setTimeout(() => waitForScript(tries + 1), 50);
  };
  const onLoad = () => waitForScript();
  if (document.readyState === "complete") window.setTimeout(onLoad, 0);
  else window.addEventListener("load", onLoad, { once: true });
}

/**
 * Record a player interaction.
 * - `track()` sends a named custom event (shown in Vercel's Events panel on Pro).
 * - `pageview()` mirrors it as an /events/<name> path so interactions also show
 *   up under Pages in the free Hobby plan's Web Analytics dashboard.
 */
export function trackEvent(name: string, props?: Props) {
  if (!ready) return;
  if (!started) {
    queue.push([name, props]);
    return;
  }
  send(name, props);
}
