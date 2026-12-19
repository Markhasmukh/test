import type { NextConfig } from "next";

/*
 * IMPORTANT: rewrites are resolved when the site is BUILT (`next build`).
 * BACKEND_API_URL must therefore be set at build time (e.g. as a Docker build
 * arg), not only when the server starts, or browser calls to /api/* will be
 * forwarded to the localhost fallback below.
 */
const backendUrl = process.env.BACKEND_API_URL ?? "http://127.0.0.1:3001";

if (!process.env.BACKEND_API_URL && process.env.NODE_ENV === "production") {
  console.warn(
    "[next.config] BACKEND_API_URL is not set at build time; /api/* will be forwarded to " +
      `${backendUrl}. Set it before running \`next build\` for production.`
  );
}

const nextConfig: NextConfig = {
  // Don't advertise the framework in every response.
  poweredByHeader: false,
  // Docker builds set NEXT_OUTPUT=standalone to get a small self-contained
  // server (run with `node .next/standalone/server.js`). Left off by default
  // so `next start` keeps working as before.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  images: {
    // Uploaded assets are already converted to verified AVIF on the backend and
    // served through the configured CDN domain, so Next.js image re-encoding is
    // disabled to avoid duplicate image processing.
    unoptimized: true,
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backendUrl}/api/:path*` }];
  },
};

export default nextConfig;
