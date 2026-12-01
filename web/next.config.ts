import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// One .env at the repo root serves web, Prisma and the engine.
try {
  process.loadEnvFile("../.env");
} catch {}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default createNextIntlPlugin()(nextConfig);
