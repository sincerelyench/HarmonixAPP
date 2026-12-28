import type { NextConfig } from "next";

// Must be set at BUILD time for static chunk URLs under /spa.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "/spa")
  .trim()
  .replace(/\/+$/, "");

const nextConfig: NextConfig = {
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
  // Keep this app's lockfile as workspace root (sibling of ha2 under projects/).
  turbopack: { root: __dirname },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
