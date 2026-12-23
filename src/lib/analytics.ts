import { inject, pageview, track } from "@vercel/analytics";

type Props = Record<string, string | number | boolean | null>;

let ready = false;

/** Load Vercel Web Analytics in production builds (local dev stays quiet). */
export function initAnalytics() {
  if (ready || !import.meta.env.PROD) return;
  ready = true;
  inject();
}

/**
 * Record a player interaction.
 * - `track()` sends a named custom event (shown in Vercel's Events panel on Pro).
 * - `pageview()` mirrors it as an /events/<name> path so interactions also show
 *   up under Pages in the free Hobby plan's Web Analytics dashboard.
 */
export function trackEvent(name: string, props?: Props) {
  if (!ready) return;
  try {
    if (props) track(name, props);
    else track(name);
    pageview({ path: `/events/${name}` });
  } catch {
    /* analytics must never interrupt play */
  }
}
