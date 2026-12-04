import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Dev only: hides the Next.js badge in the corner. Compile and runtime errors still show.
  devIndicators: false,
  // Styling and makeup share one page; the old Beauty address leads to its makeup chapter.
  async redirects() {
    return [{ source: "/beauty", destination: "/the-style#makeup", permanent: false }, { source: "/cart", destination: "/checkout", permanent: false }];
  },
  // Dev only. On Windows, forwarded browser logs are written to .next/dev/logs, the
  // watcher picks the write up, the page reloads, logs again: an endless reload loop
  // that shows as constant flickering. Read browser logs in the browser's own console.
  logging: {
    browserToTerminal: false,
  },
  partialPrefetching: true,
  // The house database's driver is native code: loaded by Node as it is, never bundled.
  serverExternalPackages: ["@libsql/client", "libsql", "@prisma/adapter-libsql"],
  // Admin uploads (product photographs, banners) arrive through server actions.
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  // AVIF first, WebP after (CLAUDE.md §10). 90: the model stage keeps the weave of the silk sharp.
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 90],
  },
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
