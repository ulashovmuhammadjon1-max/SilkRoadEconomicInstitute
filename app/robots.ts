import type { MetadataRoute } from "next";
import { absoluteUrl, site } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/cms", "/api/", "/account", "/notifications", "/saved", "/forum/submit", "/forum/my", "/signin", "/signup", "/dashboard", "/newsletter"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: site.url,
  };
}
