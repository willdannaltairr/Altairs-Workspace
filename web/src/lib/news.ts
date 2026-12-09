export type NewsItem = { title: string; link: string; published: string | null; source: string; category: string };

export const NEWS_CATEGORIES = [
  { id: "world", label: "World", feed: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { id: "tech", label: "Tech", feed: "https://www.theverge.com/rss/index.xml" },
  { id: "finance", label: "Finance", feed: "https://feeds.bbci.co.uk/news/business/rss.xml" },
  { id: "sport", label: "Sport", feed: "https://feeds.bbci.co.uk/sport/rss.xml" },
  { id: "hacker", label: "Hacker News", feed: "https://news.ycombinator.com/rss" },
  { id: "ai", label: "AI", feed: "https://feeds.bbci.co.uk/news/technology/rss.xml" },
] as const;

const cache = new Map<string, { at: number; items: NewsItem[] }>();
const TTL_MS = 15 * 60_000;

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .trim();
}

function cdata(text: string): string {
  const match = text.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return match ? match[1] : text;
}

export async function fetchNews(category: (typeof NEWS_CATEGORIES)[number]): Promise<{ items: NewsItem[]; error: string | null }> {
  const hit = cache.get(category.id);
  if (hit && Date.now() - hit.at < TTL_MS) return { items: hit.items, error: null };
  try {
    const response = await fetch(category.feed, {
      headers: { "User-Agent": "Altairs-Workspace/0.1 (private)" },
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
    if (!response.ok) return { items: [], error: `Feed ${category.label} menjawab ${response.status}` };
    const xml = await response.text();
    const items: NewsItem[] = [];
    for (const block of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const body = block[1];
      const title = decodeEntities(cdata(body.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ""));
      const link = decodeEntities(cdata(body.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? ""));
      const published = decodeEntities(cdata(body.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? ""));
      if (title && link) items.push({ title, link, published: published || null, source: category.label, category: category.id });
      if (items.length >= 12) break;
    }
    cache.set(category.id, { at: Date.now(), items });
    return { items, error: null };
  } catch (error) {
    return { items: [], error: error instanceof Error ? error.message : "Feed tidak terjangkau" };
  }
}

export async function fetchAllNews(): Promise<{ items: NewsItem[]; errors: string[] }> {
  const results = await Promise.all(NEWS_CATEGORIES.map(fetchNews));
  return {
    items: results.flatMap((r) => r.items),
    errors: results.map((r) => r.error).filter((e): e is string => Boolean(e)),
  };
}
