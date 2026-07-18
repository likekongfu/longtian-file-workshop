import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  async rewrites() {
    const target = process.env.API_PROXY_TARGET || "http://127.0.0.1:8000";
    return [{ source: "/api/auth/:path*", destination: `${target}/auth/:path*` }];
  },
};
export default nextConfig;
