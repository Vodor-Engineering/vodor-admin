// Browser errors go to PostHog error tracking, beside the shop's and the API's, and nothing else: no
// pageviews, clicks, heatmaps or recordings of staff. Only the live build has NEXT_PUBLIC_POSTHOG_KEY,
// so dev and e2e send nothing. Next runs this file in the browser before the app starts.
import posthog, { type Properties } from "posthog-js";

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

// List pages keep their search in the query (?q=01712…), so every URL goes without it.
const noQueries = (p?: Properties) => {
  for (const k in p) if (/url|referrer/.test(k) && typeof p[k] === "string") p[k] = p[k].replace(/\?.*$/, "");
};

if (key) {
  posthog.init(key, {
    // shortcut: straight to PostHog with no /ingest proxy, so an ad blocker in a staff browser drops
    // its errors; proxy it like the shop does if that starts to matter.
    api_host: "https://us.i.posthog.com",
    defaults: "2026-08-30",
    capture_exceptions: true,
    autocapture: false,
    capture_pageview: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_performance: false,
    disable_session_recording: true,
    disable_surveys: true,
    person_profiles: "identified_only",
    before_send: (e) => {
      if (e) [e.properties, e.$set, e.$set_once].forEach(noQueries);
      return e;
    },
  });
}
