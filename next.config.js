const createNextIntlPlugin = require('next-intl/plugin');

const withNextIntl = createNextIntlPlugin();

/** @type {import('next').NextConfig} */
const nextConfig = {
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        {
          key: 'X-Content-Type-Options',
          value: 'nosniff',
        },
        {
          key: 'X-Frame-Options',
          value: 'DENY',
        },
        {
          key: 'Referrer-Policy',
          value: 'strict-origin-when-cross-origin',
        },
      ],
    },
    {
      source: '/sw.js',
      headers: [
        {
          key: 'Content-Type',
          value: 'application/javascript; charset=utf-8',
        },
        {
          key: 'Cache-Control',
          value: 'no-cache, no-store, must-revalidate',
        },
        {
          key: 'Content-Security-Policy',
          value: "default-src 'self'; script-src 'self'",
        },
      ],
    },
  ],
  env: {
    DATA_URL: 'https://api2.mccreations.net',
    LOGGING_URL: 'https://api2.mccreations.net/bamboo/v1',
    // Public by design: KLIPY requires GIF requests to come from the browser (see app/api/gifs.ts)
    KLIPY_API_KEY: process.env.KLIPY_API_KEY,
  },
  images: {
    unoptimized: true,
    qualities: [50, 75],
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'static.wixstatic.com',
        port: '',
        pathname: '/media/**',
      },
      {
        protocol: 'https',
        hostname: "mccreations.s3.us-west-1.amazonaws.com"
      },
      {
        protocol: 'https',
        hostname: "lh3.googleusercontent.com"
      },
      {
        protocol: 'https',
        hostname: "avatars.githubusercontent.com"
      },
      {
        protocol: 'https',
        hostname: "cdn.discordapp.com"
      },
      {
        protocol: 'https',
        hostname: 'www.minecraftmaps.com'
      },
      {
        protocol: 'https',
        hostname: 'static.planetminecraft.com'
      },
      {
        protocol: 'https',
        hostname: 'cdn.modrinth.com'
      },
      {
        protocol: 'https',
        hostname: 'next.mccreations.net'
      },
      {
        protocol: 'https',
        hostname: 'mccreations.net'
      },
      {
        protocol: 'https',
        hostname: 'mccreations-s3.s3.us-east-va.io.cloud.ovh.us'
      },
      {
        protocol: 'https',
        hostname: 'www.youtube.com'
      },
    ],
    minimumCacheTTL: 9999999
  },
  reactStrictMode: false
}

module.exports = withNextIntl(nextConfig)

// Injected content via Sentry wizard below

const { withSentryConfig } = require("@sentry/nextjs/config");

module.exports = withSentryConfig(
  module.exports,
  {
    // For all available options, see:
    // https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/build/

    org: "mccreations",
    project: "mccreations-next",

    // Only print logs for uploading source maps in CI
    silent: !process.env.CI,

    // For all available options, see:
    // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

    // Upload a larger set of source maps for prettier stack traces (increases build time)
    widenClientFileUpload: false,

    // The ad-blocker tunnel is no longer set here: see `tunnel` in instrumentation-client.ts and
    // serveTunnelIntegration() in sentry.server.config.ts

    // Remove source maps from the deployed client bundles once they've been uploaded to Sentry
    sourcemaps: {
      deleteSourcemapsAfterUpload: true,
    },

    // Tree-shake Sentry's debug logging out of the bundles to reduce their size
    bundleSizeOptimizations: {
      excludeDebugStatements: true,
    },

    // Sample rates are runtime options: they live in instrumentation-client.ts and sentry.{server,edge}.config.ts
  }
);
