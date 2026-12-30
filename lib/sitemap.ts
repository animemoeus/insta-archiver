import { SITE_URL } from "@/lib/api/client";
import type { Paginated } from "@/lib/api/types";
import { getPosts } from "@/lib/api/posts";
import { getStories } from "@/lib/api/stories";
import { getUsers } from "@/lib/api/users";

export const SITEMAP_IDS = [
  "pages",
  "users",
  "history",
  "posts",
  "stories",
] as const;

export type SitemapId = (typeof SITEMAP_IDS)[number];
type DynamicSitemapId = Exclude<SitemapId, "pages">;

export function isSitemapId(value: string): value is SitemapId {
  return (SITEMAP_IDS as readonly string[]).includes(value);
}

// Google caps a sitemap at 50,000 URLs, and the cursor API can't jump to page N,
// so a type past 50k needs a backend endpoint with page-number pagination before
// it can be chunked.
const MAX_PAGES = 500;
const COLD_START_BUDGET_MS = 25_000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const RETRY_BACKOFF_MS = 60_000;

const LONG_CACHE_CONTROL =
  "public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600";
const SHORT_CACHE_CONTROL = "public, max-age=60, s-maxage=60";
const NO_STORE_CACHE_CONTROL = "no-store";

const XML_HEADER =
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
const XML_FOOTER = "</urlset>\n";

interface SitemapEntry {
  url: string;
  lastModified?: string | Date;
  changeFrequency?: string;
  priority?: number;
}

interface CollectResult {
  xml: string;
  count: number;
  completed: boolean;
  failed: boolean;
  truncated: boolean;
}

interface CacheEntry {
  xml: string;
  count: number;
  complete: boolean;
  expiresAt: number;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function formatUrlEntry(entry: SitemapEntry): string {
  const parts = ["<url>", `<loc>${escapeXml(entry.url)}</loc>`];
  if (entry.lastModified !== undefined) {
    const lastmod =
      entry.lastModified instanceof Date
        ? entry.lastModified.toISOString()
        : entry.lastModified;
    parts.push(`<lastmod>${escapeXml(lastmod)}</lastmod>`);
  }
  if (entry.changeFrequency !== undefined) {
    parts.push(`<changefreq>${escapeXml(entry.changeFrequency)}</changefreq>`);
  }
  if (entry.priority !== undefined) {
    parts.push(`<priority>${entry.priority}</priority>`);
  }
  parts.push("</url>");
  return `${parts.join("\n")}\n`;
}

function buildStaticXml(entries: SitemapEntry[]): string {
  return `${XML_HEADER}${entries.map(formatUrlEntry).join("")}${XML_FOOTER}`;
}

const PAGES_XML = buildStaticXml([
  { url: SITE_URL, changeFrequency: "daily", priority: 1 },
  ...["users", "posts", "stories"].map((path) => ({
    url: `${SITE_URL}/${path}`,
    changeFrequency: "daily",
    priority: 0.8,
  })),
  ...["about", "privacy", "terms", "contact", "dmca"].map((path) => ({
    url: `${SITE_URL}/${path}`,
    changeFrequency: "monthly",
    priority: 0.5,
  })),
]);

async function collectXml<T>(
  label: string,
  fetchPage: (cursor: string | null) => Promise<Paginated<T>>,
  formatEntry: (item: T) => string,
  budgetMs?: number,
): Promise<CollectResult> {
  const chunks: string[] = [XML_HEADER];
  const deadline = budgetMs === undefined ? undefined : Date.now() + budgetMs;
  let cursor: string | null = null;
  let count = 0;
  let failed = false;
  let truncated = false;

  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      if (deadline !== undefined && page > 0 && Date.now() >= deadline) {
        console.warn(
          `[sitemap] ${label} reached ${budgetMs}ms budget after ${count} items`,
        );
        truncated = true;
        break;
      }

      const data = await fetchPage(cursor);
      for (const item of data.results) {
        chunks.push(formatEntry(item));
        count++;
      }
      if (!data.next) break;
      cursor = data.next;
    }
  } catch (error) {
    failed = true;
    console.error(`[sitemap] ${label} stopped after ${count} items`, error);
  }

  chunks.push(XML_FOOTER);
  return {
    xml: chunks.join(""),
    count,
    completed: !failed && !truncated,
    failed,
    truncated,
  };
}

const builders: Record<
  DynamicSitemapId,
  (budgetMs?: number) => Promise<CollectResult>
> = {
  users: (budgetMs) =>
    collectXml(
      "users",
      (c) => getUsers(c, undefined, undefined, 100),
      (user) =>
        formatUrlEntry({
          url: `${SITE_URL}/users/${user.uuid}`,
          lastModified: user.updated_at,
        }),
      budgetMs,
    ),
  history: (budgetMs) =>
    collectXml(
      "history",
      (c) => getUsers(c, undefined, undefined, 100),
      (user) =>
        formatUrlEntry({
          url: `${SITE_URL}/users/${user.uuid}/history`,
          lastModified: user.updated_at,
        }),
      budgetMs,
    ),
  posts: (budgetMs) =>
    collectXml(
      "posts",
      (c) => getPosts(c, undefined, undefined, 100),
      (post) =>
        formatUrlEntry({
          url: `${SITE_URL}/posts/${post.id}`,
          lastModified: post.updated_at,
        }),
      budgetMs,
    ),
  stories: (budgetMs) =>
    collectXml(
      "stories",
      (c) => getStories(c, undefined, undefined, 100),
      (story) =>
        formatUrlEntry({
          url: `${SITE_URL}/stories/${story.story_id}`,
          lastModified: story.created_at,
        }),
      budgetMs,
    ),
};

const cache = new Map<DynamicSitemapId, CacheEntry>();
const fgInFlight = new Map<DynamicSitemapId, Promise<CacheEntry>>();
const bgInFlight = new Map<DynamicSitemapId, Promise<void>>();

function getCacheControl(entry: CacheEntry): string {
  if (entry.count === 0) return NO_STORE_CACHE_CONTROL;
  return entry.complete ? LONG_CACHE_CONTROL : SHORT_CACHE_CONTROL;
}

function startBackgroundRefresh(id: DynamicSitemapId): void {
  if (bgInFlight.has(id)) return;

  const task = builders[id](undefined)
    .then((result) => {
      if (result.completed && result.count > 0) {
        cache.set(id, {
          xml: result.xml,
          count: result.count,
          complete: true,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
        return;
      }

      const existing = cache.get(id);
      if (existing && existing.count > 0) {
        cache.set(id, {
          ...existing,
          expiresAt: Date.now() + RETRY_BACKOFF_MS,
        });
      }
    })
    .catch((error) => {
      console.error(`[sitemap] background refresh failed for ${id}`, error);
      const existing = cache.get(id);
      if (existing && existing.count > 0) {
        cache.set(id, {
          ...existing,
          expiresAt: Date.now() + RETRY_BACKOFF_MS,
        });
      }
    })
    .finally(() => {
      bgInFlight.delete(id);
    });

  bgInFlight.set(id, task);
}

function runForegroundFetch(id: DynamicSitemapId): Promise<CacheEntry> {
  const existing = fgInFlight.get(id);
  if (existing) return existing;

  const task = builders[id](COLD_START_BUDGET_MS)
    .then((result) => {
      if (result.completed && result.count > 0) {
        const entry: CacheEntry = {
          xml: result.xml,
          count: result.count,
          complete: true,
          expiresAt: Date.now() + CACHE_TTL_MS,
        };
        cache.set(id, entry);
        return entry;
      }

      const entry: CacheEntry = {
        xml: result.xml,
        count: result.count,
        complete: false,
        expiresAt: Date.now() + RETRY_BACKOFF_MS,
      };
      cache.set(id, entry);

      if (result.truncated && result.count > 0) {
        startBackgroundRefresh(id);
      }

      return entry;
    })
    .finally(() => {
      fgInFlight.delete(id);
    });

  fgInFlight.set(id, task);
  return task;
}

export async function getSitemapXml(
  id: SitemapId,
): Promise<{ xml: string; cacheControl: string }> {
  if (id === "pages") {
    return { xml: PAGES_XML, cacheControl: LONG_CACHE_CONTROL };
  }

  const cached = cache.get(id);
  const now = Date.now();

  if (cached && now < cached.expiresAt) {
    return { xml: cached.xml, cacheControl: getCacheControl(cached) };
  }

  if (cached && cached.count > 0) {
    startBackgroundRefresh(id);
    return { xml: cached.xml, cacheControl: SHORT_CACHE_CONTROL };
  }

  const entry = await runForegroundFetch(id);
  return { xml: entry.xml, cacheControl: getCacheControl(entry) };
}
