import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Container Apps image (see Dockerfile).
  output: "standalone",
  // Hide the dev badge so screen recordings of the demo stay clean.
  devIndicators: false,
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
