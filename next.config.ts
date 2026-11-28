import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Dev only. On Windows, forwarded browser logs are written to .next/dev/logs, the
  // watcher picks the write up, the page reloads, logs again: an endless reload loop
  // that shows as constant flickering. Read browser logs in the browser's own console.
  logging: {
    browserToTerminal: false,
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
