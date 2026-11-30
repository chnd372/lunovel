import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: "https://fxxk-it.pages.dev/sitemap.xml",
    host: "https://fxxk-it.pages.dev",
  };
}
