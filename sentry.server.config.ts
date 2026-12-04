// This file configures the initialization of Sentry on the server.
// The config you add here will be used whenever the server handles a request.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://4d2d9f4e54ca449e640bf84f0d975a8c@o4507601214898176.ingest.us.sentry.io/4507601217519616",

  // Adjust this value in production, or use tracesSampler for greater control
  tracesSampleRate: 0.05,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,

  // Answers the browser's tunnel requests (see instrumentation-client.ts) and forwards them to Sentry
  integrations: [Sentry.serveTunnelIntegration({ path: "/monitoring" })],

  // Uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: process.env.NODE_ENV === 'development',
  
});
