import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't advertise the framework in every response.
  poweredByHeader: false,
  // Docker builds set NEXT_OUTPUT=standalone to get a small self-contained
  // server (run with `node .next/standalone/server.js`). Left off by default
  // so `next start` keeps working as before.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
};

export default nextConfig;
