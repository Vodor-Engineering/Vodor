// PostHog: visits, the checkout funnel, session recordings and browser errors. Only the live build has
// NEXT_PUBLIC_POSTHOG_KEY (set on Vercel), so dev, previews and e2e send nothing.
import posthog from "posthog-js";

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

export function startAnalytics() {
  if (!key) return;
  posthog.init(key, {
    api_host: "/ingest", // vercel.json passes it on to PostHog, so ad blockers don't drop it
    ui_host: "https://us.posthog.com",
    defaults: "2026-08-30",
    capture_exceptions: true,
    disable_capture_url_hashes: true, // the track page's #…&phone= must never leave the browser
  });
}

/** One of our own events. Never put the buyer's name, phone or address in props. */
export function track(event: string, props: Record<string, string | number>) {
  if (key) posthog.capture(event, props);
}
