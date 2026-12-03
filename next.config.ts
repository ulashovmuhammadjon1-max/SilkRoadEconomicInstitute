import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every public page is pre-rendered at build time from the files in /content.
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // Uploads (cover images up to 2 MB, research papers up to 4 MB) go through server actions.
    // Vercel's request body limit is 4.5 MB, so stay just under it.
    serverActions: { bodySizeLimit: "4.4mb" },
  },
  async rewrites() {
    // The Decap content editor (team, judges, site settings) lives in public/cms/index.html.
    // /admin is the private admin dashboard (app/admin).
    return [{ source: "/cms", destination: "/cms/index.html" }];
  },
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      { source: "/admin", headers: noindex },
      { source: "/admin/:path*", headers: noindex },
      { source: "/cms", headers: noindex },
      { source: "/cms/:path*", headers: noindex },
    ];
  },
};

export default nextConfig;
