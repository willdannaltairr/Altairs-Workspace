import { LRUCache } from "lru-cache";

/**
 * Cache metadata di memori. Render free punya RAM terbatas, jadi ukurannya
 * kecil dan TTL-nya pendek — tujuannya meredam permintaan berulang, bukan
 * menyimpan perpustakaan.
 */
type Entry = { value: unknown };

const store = new LRUCache<string, Entry>({
  max: 300,
  ttl: 1000 * 60 * 10,
});

export async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit !== undefined) return hit.value as T;

  const value = await load();
  store.set(key, { value });
  return value;
}

export function cacheStats() {
  return { size: store.size, max: store.max };
}
