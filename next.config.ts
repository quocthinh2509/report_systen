import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // better-sqlite3 is a native module — prevent Next.js from bundling it
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
