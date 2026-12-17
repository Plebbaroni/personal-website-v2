import type { NextConfig } from "next";
import { withPayload } from "@payloadcms/next/withPayload";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  poweredByHeader: false,
  experimental: { globalNotFound: true },
  productionBrowserSourceMaps: true, // so you can debug
};

export default withPayload(nextConfig, { devBundleServerPackages: false });
