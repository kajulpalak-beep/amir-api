import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Force this repo to be treated as the project root so the standalone
  // output is always flat: .next/standalone/server.js (no nesting by parent dir).
  turbopack: { root: __dirname },
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
