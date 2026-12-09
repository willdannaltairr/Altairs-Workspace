import { db } from "./db";
import { decryptSecret, isEncryptionConfigured } from "./crypto";
import type { DailyResult } from "./daily-types";

import type { IntegrationStat, IntegrationStatus, Provider } from "./integration-types";

export { PROVIDERS } from "./integration-types";
export type { IntegrationStat, IntegrationStatus, Provider } from "./integration-types";

export async function getIntegrationStatus(): Promise<DailyResult<IntegrationStatus>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ provider: Provider; username: string | null; token_enc: string | null }>>`
      select provider, username, token_enc from integration_tokens
    `;
    const status: IntegrationStatus = {
      github: { username: null, hasToken: false },
      chess: { username: null, hasToken: false },
      lichess: { username: null, hasToken: false },
      duolingo: { username: null, hasToken: false },
    };
    for (const row of rows) {
      status[row.provider] = { username: row.username, hasToken: Boolean(row.token_enc) };
    }
    return { state: "ready", data: status };
  } catch (error) {
    return { state: "error", message: error instanceof Error ? error.message : String(error) };
  }
}

async function getToken(provider: Provider): Promise<{ username: string | null; token: string | null }> {
  const client = db();
  if (!client) return { username: null, token: null };
  try {
    const rows = await client<Array<{ username: string | null; token_enc: string | null }>>`
      select username, token_enc from integration_tokens where provider = ${provider}
    `;
    const row = rows[0];
    if (!row) return { username: null, token: null };
    let token: string | null = null;
    if (row.token_enc && isEncryptionConfigured()) {
      try {
        token = decryptSecret(row.token_enc);
      } catch {
        token = null;
      }
    }
    return { username: row.username, token };
  } catch {
    return { username: null, token: null };
  }
}

async function fetchJson(url: string, headers: Record<string, string> = {}): Promise<{ data: Record<string, unknown> | null; error: string | null }> {
  try {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(12_000), cache: "no-store" });
    if (!response.ok) return { data: null, error: `HTTP ${response.status}` };
    return { data: (await response.json()) as Record<string, unknown>, error: null };
  } catch (error) {
    return { data: null, error: error instanceof Error ? error.message : "Tidak terjangkau" };
  }
}

export async function fetchIntegrations(): Promise<IntegrationStat[]> {
  const results: IntegrationStat[] = [];

  // GitHub: profil + aktivitas publik 30 hari terakhir (REST publik).
  const gh = await getToken("github");
  if (gh.username) {
    const headers: Record<string, string> = { "User-Agent": "altairs-workspace", Accept: "application/vnd.github+json" };
    if (gh.token) headers.Authorization = `Bearer ${gh.token}`;
    const profile = await fetchJson(`https://api.github.com/users/${encodeURIComponent(gh.username)}`, headers);
    if (profile.data) {
      const events = await fetch(`https://api.github.com/users/${encodeURIComponent(gh.username)}/events/public?per_page=100`, {
        headers,
        signal: AbortSignal.timeout(12_000),
        cache: "no-store",
      }).catch(() => null);
      const eventCount = events?.ok ? ((await events.json()) as unknown[]).length : 0;
      const repos = typeof profile.data.public_repos === "number" ? profile.data.public_repos : "—";
      results.push({
        provider: "github",
        ok: true,
        headline: `${eventCount} aktivitas publik terkini · ${repos} repo publik`,
        detail: typeof profile.data.login === "string" ? `@${profile.data.login}` : gh.username,
      });
    } else {
      results.push({ provider: "github", ok: false, headline: "Tidak terjangkau", detail: profile.error ?? "" });
    }
  }

  const chess = await getToken("chess");
  if (chess.username) {
    const stats = await fetchJson(`https://api.chess.com/pub/player/${encodeURIComponent(chess.username)}/stats`, { "User-Agent": "altairs-workspace/0.1" });
    if (stats.data) {
      const fmt = (key: string) => {
        const v = stats.data?.[key] as { rating?: number } | undefined;
        return v?.rating != null ? `${key} ${v.rating}` : null;
      };
      const parts = [fmt("chess_blitz"), fmt("chess_rapid"), fmt("chess_bullet")].filter(Boolean);
      results.push({ provider: "chess", ok: true, headline: parts.join(" · ") || "Profil ditemukan", detail: chess.username });
    } else {
      results.push({ provider: "chess", ok: false, headline: "Tidak terjangkau", detail: stats.error ?? "" });
    }
  }

  const lichess = await getToken("lichess");
  if (lichess.username) {
    const user = await fetchJson(`https://lichess.org/api/user/${encodeURIComponent(lichess.username)}`);
    if (user.data) {
      const perfs = user.data.perfs as Record<string, { rating?: number; games?: number }> | undefined;
      const blitz = perfs?.blitz?.rating;
      const rapid = perfs?.rapid?.rating;
      results.push({
        provider: "lichess",
        ok: true,
        headline: [blitz ? `blitz ${blitz}` : null, rapid ? `rapid ${rapid}` : null].filter(Boolean).join(" · ") || "Profil ditemukan",
        detail: lichess.username,
      });
    } else {
      results.push({ provider: "lichess", ok: false, headline: "Tidak terjangkau", detail: user.error ?? "" });
    }
  }

  const duo = await getToken("duolingo");
  if (duo.username) {
    // Endpoint streak tidak resmi Duolingo; best-effort dan gagal dengan jujur.
    const data = await fetchJson(`https://www.duolingo.com/api/1/users/show?username=${encodeURIComponent(duo.username)}`);
    const streak =
      data.data && typeof data.data.site_streak === "number"
        ? data.data.site_streak
        : data.data && typeof data.data.streak === "number"
          ? data.data.streak
          : null;
    if (streak != null) {
      results.push({ provider: "duolingo", ok: true, headline: `${streak} hari streak`, detail: duo.username });
    } else {
      results.push({ provider: "duolingo", ok: false, headline: "Streak tidak terbaca", detail: data.error ?? "Endpoint Duolingo tidak menjawab format ini." });
    }
  }

  return results;
}
