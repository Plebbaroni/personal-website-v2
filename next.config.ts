import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  experimental: { globalNotFound: true },
  productionBrowserSourceMaps: true, // so you can debug
};

export default nextConfig;
