import type { MetadataRoute } from "next";
import { allChunkedChapters } from "@/lib/chunks";
import novelsData from "@/data/novels.json";

const SITE = "https://fxxk-it.pages.dev";

// Generated at build time (default Next.js behavior for sitemap).
//
// NO fs access at all. Both data sources are static imports:
//   - novels.json  -> tiny (31 KB), already imported the same way in lib/data.ts
//   - chapter routes -> allChunkedChapters(), which walks the META map already
//     imported by the reader
//
// Why: this file used to fs.readdir/readFile over data/chapters/. Turbopack
// traces a dynamic filesystem access as "the whole project", so 227 MB of chunk
// JSON landed inside every serverless function and Vercel's Hobby plan rejected
// the deploy with `exceeded_serverless_functions_per_deployment`. Narrowing the
// path is not enough — a `rel` parameter is still dynamic to Turbopack. Static
// imports end the trace entirely.

type Novel = {
  id: string;
  slug: string;
  updated_at: string;
  alt_titles?: string[];
  author?: string;
  artist?: string;
  description?: string;
  genres?: string[];
  status?: string;
  type?: string;
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date().toISOString();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${SITE}/search`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/profile`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
  ];

  const novels = novelsData as Novel[];

  // Chapters reference the novel by `novel_id` (e.g. "moip"),
  // pages live under `/novel/<slug>`. Register both keys.
  const registeredIds = new Set<string>();
  const idToSlug = new Map<string, string>();
  for (const n of novels) {
    registeredIds.add(n.id);
    registeredIds.add(n.slug);
    idToSlug.set(n.id, n.slug);
    idToSlug.set(n.slug, n.slug);
  }

  const novelRoutes: MetadataRoute.Sitemap = novels.map((n) => ({
    url: `${SITE}/novel/${n.slug}`,
    lastModified: n.updated_at || now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const chapterRoutes: MetadataRoute.Sitemap = allChunkedChapters()
    .filter((c) => registeredIds.has(c.novelId))
    .map((c) => ({
      url: `${SITE}/read/${idToSlug.get(c.novelId) ?? c.novelId}/${c.number}`,
      lastModified: c.published_at || now,
      changeFrequency: "monthly",
      priority: 0.5,
    }));

  return [...staticRoutes, ...novelRoutes, ...chapterRoutes];
}
