import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  devIndicators: false,
  experimental: { cpus: 2 },
  serverExternalPackages: ["playwright-core"],
};

export default nextConfig;
