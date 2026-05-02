import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Increase API route timeout to 300s — needed for HeyGen video polling (1-2 min)
  serverExternalPackages: ["cheerio"],
  experimental: {
    serverActions: {
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;
