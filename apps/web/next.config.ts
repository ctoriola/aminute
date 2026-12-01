import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@aminute/shared"],
  // react-pdf has its own React reconciler; load it as a plain Node package, not through the server bundle.
  serverExternalPackages: ["@react-pdf/renderer"],
  cacheComponents: true,
  experimental: {
    // Vercel restored a stale Turbopack build cache that kept the old Tailwind stylesheet after
    // globals.css changed (the redesign shipped new pages with old styles). Always build CSS fresh.
    turbopackFileSystemCacheForBuild: false,
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
