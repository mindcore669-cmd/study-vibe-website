import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: "/api/dash-proxy/:b64/:rest*",
        destination: "/api/dash-proxy?b64=:b64&rest=:rest*",
      },
    ];
  },
};

export default nextConfig;
