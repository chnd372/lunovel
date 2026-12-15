import type { Chapter } from "./types";
import moipMeta from "@/data/chapters/moip-meta.json";
import survivingmartialartssaintMeta from "@/data/chapters/surviving-martial-arts-saint-meta.json";
import wmwMeta from "@/data/chapters/warlock-meta.json";
import mlsMeta from "@/data/chapters/my-longevity-simulation-meta.json";
import ibcMeta from "@/data/chapters/infinite-bloodcore-meta.json";
import renegadeImmortalMeta from "@/data/chapters/renegade-immortal-meta.json";
import shadowSlaveMeta from "@/data/chapters/shadow-slave-meta.json";
import iAmNotTheGodOfDramaMeta from "@/data/chapters/i-am-not-the-god-of-drama-meta.json";
import topTierProvidenceMeta from "@/data/chapters/top-tier-providence-meta.json";
import strugglingToSurviveMeta from "@/data/chapters/struggling-to-survive-meta.json";
import theAzureMountainMeta from "@/data/chapters/the-azure-mountain-meta.json";
import wlhciMeta from "@/data/chapters/who-let-him-cultivate-immortality-meta.json";
import sainthoodMeta from "@/data/chapters/when-i-achieved-sainthood-meta.json";
import etMeta from "@/data/chapters/eternal-tale-meta.json";
import jofdeMeta from "@/data/chapters/journey-of-the-fate-destroying-emperor-meta.json";
import icsqMeta from "@/data/chapters/i-can-see-through-everything-meta.json";
import nmtciMeta from "@/data/chapters/no-money-to-cultivate-immortality-meta.json";
import qfiMeta from "@/data/chapters/the-quest-for-immortality-meta.json";
import tswrtdMeta from "@/data/chapters/the-saint-who-refused-to-die-meta.json";

interface ChapterMetaEntry {
  chunk_idx: number;
  local_idx: number;
  title: string;
  word_count: number;
}

interface NovelMeta {
  novel_id: string;
  total_chapters: number;
  chunks: number;
  chunk_size: number;
  chapter_map: Record<string, ChapterMetaEntry>;
}

const META: Record<string, NovelMeta> = {
  moip: moipMeta as NovelMeta,
  "warlock-of-magus-world": wmwMeta as NovelMeta,
  "my-longevity-simulation": mlsMeta as NovelMeta,
  "infinite-bloodcore": ibcMeta as NovelMeta,
  "surviving-martial-arts-saint": survivingmartialartssaintMeta as NovelMeta,
  "renegade-immortal": renegadeImmortalMeta as NovelMeta,
  "shadow-slave": shadowSlaveMeta as NovelMeta,
  "i-am-not-the-god-of-drama": iAmNotTheGodOfDramaMeta as NovelMeta,
  "top-tier-providence": topTierProvidenceMeta as NovelMeta,
  "struggling-to-survive": strugglingToSurviveMeta as NovelMeta,
  "the-azure-mountain": theAzureMountainMeta as NovelMeta,
  "who-let-him-cultivate-immortality": wlhciMeta as NovelMeta,
  "when-i-achieved-sainthood": sainthoodMeta as NovelMeta,
  "eternal-tale": etMeta as NovelMeta,
  "journey-of-the-fate-destroying-emperor": jofdeMeta as NovelMeta,
  "i-can-see-through-everything": icsqMeta as NovelMeta,
  "no-money-to-cultivate-immortality": nmtciMeta as NovelMeta,
  "the-quest-for-immortality": qfiMeta as NovelMeta,
  "the-saint-who-refused-to-die": tswrtdMeta as NovelMeta,
};

/**
 * Absolute base URL for chunk fetches, server-side only.
 *
 * A relative URL is preferred and is what runs in practice: the browser
 * resolves /data/... against the page origin, and Next's patched server fetch
 * resolves it against the incoming request. Node's raw fetch would reject a
 * relative URL at build time (static generation of /sitemap.xml), so this
 * supplies an origin for that case via NEXT_PUBLIC_SITE_URL / VERCEL_URL.
 *
 * NOT next/headers: lib/chunks.ts is also imported by components/Reader.tsx,
 * a Client Component, and next/headers is server-only — importing it fails the
 * Turbopack build outright.
 */
function serverBase(): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.VERCEL_URL ?? "";
  if (!env) return "";
  return env.startsWith("http") ? env : `https://${env}`;
}

// ponytail: 6-entry in-process cache — a 200-chapter chunk is ~1.5 MB and a
// reader session touches prev/current/next. Upgrade path: KV when configured.
const CHUNK_CACHE = new Map<string, Chapter[]>();
const CHUNK_CACHE_MAX = 6;

async function loadChunk(novelId: string, chunkIdx: number): Promise<Chapter[]> {
  const pad = String(chunkIdx).padStart(2, "0");
  const path = `/data/chapters/${novelId}-content-${pad}.json`;

  const cached = CHUNK_CACHE.get(path);
  if (cached) return cached;

  // fetch() rather than import(): a template-literal import defeats tree-shaking
  // and pulls every chunk into the server bundle (~225 MB). The bytes are already
  // served statically because `npm run build` runs `cp -r data public/data`.
  const base = typeof window === "undefined" ? serverBase() : "";
  const res = await fetch(`${base}${path}`, { cache: "force-cache" });
  if (!res.ok) throw new Error(`Chunk ${path} unavailable (HTTP ${res.status})`);
  const chunk = (await res.json()) as Chapter[];

  if (CHUNK_CACHE.size >= CHUNK_CACHE_MAX) {
    const oldest = CHUNK_CACHE.keys().next();
    if (!oldest.done) CHUNK_CACHE.delete(oldest.value);
  }
  CHUNK_CACHE.set(path, chunk);
  return chunk;
}

function findMeta(novelId: string): NovelMeta | null {
  return META[novelId] ?? null;
}

/** All registered novel ids/slugs, plus the meta that owns each. */
export function allNovelMetas(): { key: string; meta: NovelMeta }[] {
  return Object.entries(META).map(([key, meta]) => ({ key, meta }));
}

/**
 * Every chapter route across every chunked novel, straight from the statically
 * imported META map.
 *
 * Why not read the chunk files: sitemap.ts used fs.readdir/readFile over
 * data/chapters, and Turbopack traces a dynamic filesystem access as "the whole
 * project" — 227 MB of chunk JSON landed inside each serverless function and the
 * Hobby plan rejected the deploy (exceeded_serverless_functions_per_deployment).
 * META is already imported here for the reader, so this costs nothing extra.
 * ponytail: titles/dates from the map only. Add chunk fields if the sitemap
 * ever needs real per-chapter published_at.
 */
export function allChunkedChapters(): {
  novelId: string;
  number: number;
  published_at: string;
}[] {
  const now = new Date().toISOString();
  const out: { novelId: string; number: number; published_at: string }[] = [];
  for (const [novelId, meta] of Object.entries(META)) {
    const keys = Object.keys(meta.chapter_map).sort(
      (a, b) => parseFloat(a) - parseFloat(b),
    );
    for (const k of keys) {
      const n = Number(k);
      if (!Number.isFinite(n)) continue;
      out.push({ novelId, number: n, published_at: now });
    }
  }
  return out;
}

export async function getChunkedChapter(
  novelId: string,
  chapterNumber: number,
): Promise<Chapter | null> {
  const meta = findMeta(novelId);
  if (!meta) return null;

  const normKey = (n: number) => (n % 1 === 0 ? String(Math.floor(n)) : String(n));
  const key = normKey(chapterNumber);
  const entry = meta.chapter_map[key] ?? meta.chapter_map[String(chapterNumber)];
  if (!entry) return null;

  const chunk = await loadChunk(novelId, entry.chunk_idx);
  return chunk[entry.local_idx] ?? null;
}

export async function getChunkedChapterList(
  novelId: string,
): Promise<Chapter[] | null> {
  const meta = findMeta(novelId);
  if (!meta) return null;

  const keys = Object.keys(meta.chapter_map).sort(
    (a, b) => parseFloat(a) - parseFloat(b),
  );

  // Lightweight list: number + title + word_count + published_at, no content.
  // Returns empty content; chapter page uses getChunkedChapter() for full text.
  // ponytail: stable per-chapter dates derived from chapter number; replace with
  // real upload timestamps once chapter-level metadata exists in the source.
  const total = keys.length;
  return keys.map((k, idx) => {
    const number = parseFloat(k);
    // Distribute across (total) days ending at "today" UTC midnight so the last
    // chapter is ~1 day old and the first is ~total days old. Only chapters
    // within the last 3 days will get the UP badge.
    const daysAgo = Math.max(1, total - idx);
    const published_at = new Date(Date.UTC(
      new Date().getUTCFullYear(),
      new Date().getUTCMonth(),
      new Date().getUTCDate() - daysAgo,
    )).toISOString();
    return {
      id: `${novelId}-ch${k.replace(".", "_")}`,
      novel_id: novelId,
      number,
      title: meta.chapter_map[k].title,
      content: "",
      word_count: meta.chapter_map[k].word_count,
      published_at,
    };
  });
}
