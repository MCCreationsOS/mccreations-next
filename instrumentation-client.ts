// This file configures the initialization of Sentry in the browser. It replaces sentry.client.config.ts,
// which isn't loaded when building with Turbopack.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://4d2d9f4e54ca449e640bf84f0d975a8c@o4507601214898176.ingest.us.sentry.io/4507601217519616",

  // Send events through our own server so ad-blockers don't drop them. The server side is
  // serveTunnelIntegration() in sentry.server.config.ts; /monitoring is excluded from proxy.ts.
  tunnel: { path: "/monitoring" },

  // Adjust this value in production, or use tracesSampler for greater control
  tracesSampleRate: 0.05,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,

  replaysOnErrorSampleRate: 0.05,

  // Only record replays for sessions that hit an error
  replaysSessionSampleRate: 0,

  integrations: [
    Sentry.replayIntegration({
      maskAllText: true,
      blockAllMedia: true,
    }),
  ],
});

// Traces client-side navigations
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
