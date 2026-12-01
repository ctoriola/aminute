import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@aminute/shared"],
  // react-pdf has its own React reconciler; load it as a plain Node package, not through the server bundle.
  serverExternalPackages: ["@react-pdf/renderer"],
  cacheComponents: true,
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
