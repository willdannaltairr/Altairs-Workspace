import Link from "next/link";
import { ArrowLeft, Play } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getMediaInfo, getMediaSources, getMangaPages, getShelf, type MediaKind } from "@/lib/media";
import { Panel, EmptyLine } from "@/components/dashboard/widgets";
import { VideoPlayer } from "@/components/media/video-player";
import { MangaReader } from "@/components/media/manga-reader";
import { TrackForm } from "@/components/media/track-form";

export const dynamic = "force-dynamic";
// Detail TMDB untuk serial bisa memuat banyak season; beri waktu lebih.
export const maxDuration = 30;

const KINDS = ["anime", "manga", "movie", "tv"] as const;

export default async function LibraryItemPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; id?: string; provider?: string; type?: string; ep?: string }>;
}) {
  const t = await getTranslations("media");
  const params = await searchParams;
  const kind: MediaKind = (KINDS as readonly string[]).includes(params.kind ?? "") ? (params.kind as MediaKind) : "anime";
  const id = params.id ?? "";
  const provider = params.provider ?? "";
  const type = params.type === "tv" ? "tv" : params.type === "movie" ? "movie" : undefined;

  const infoRes = id ? await getMediaInfo(kind, id, provider || undefined, type) : null;
  const info = infoRes?.configured ? infoRes.data : null;
  const selected = info?.episodes.find((e) => e.id === params.ep) ?? info?.episodes[0] ?? null;

  const sourcesRes =
    info && selected && kind !== "manga" && provider !== "tmdb"
      ? await getMediaSources(kind, selected.id, {
          provider: provider || undefined,
          mediaId: kind === "anime" ? undefined : id,
        })
      : null;
  const pagesRes =
    info && selected && kind === "manga"
      ? await getMangaPages(selected.id, provider || undefined)
      : null;

  const shelfRes = await getShelf();
  const shelfItem =
    shelfRes.state === "ready"
      ? shelfRes.data.find((s) => s.providerId === id && s.type === kind)
      : undefined;

  const track = {
    type: kind,
    provider: provider || kind,
    providerId: id,
    title: info?.title ?? id,
    image: info?.image ?? null,
    unit: selected?.number ?? null,
  };

  // Film/serial/anime dari TMDB diputar lewat embed vidlink mode TMDB.
  // Multiembed ditinggalkan: klik play-nya menjalankan Cloudflare Turnstile
  // di iframe pihak ketiga bersarang sehingga token tidak pernah terbit dan
  // pemutar menggantung di "loading server..." selamanya. 2Embed mode IMDb
  // disiapkan sebagai tautan cadangan bila server utama gagal memuat.
  const isTmdb = provider === "tmdb" && (kind === "movie" || kind === "tv" || kind === "anime");
  let embedUrl: string | null = null;
  let fallbackUrl: string | null = null;
  if (isTmdb && /^\d+$/.test(id) && selected) {
    const [season, ep] = selected.id.split(":");
    if (kind === "movie") {
      embedUrl = `https://vidlink.pro/movie/${id}`;
      if (info?.imdbId) fallbackUrl = `https://www.2embed.cc/embed/movie?imdb=${info.imdbId}`;
    } else if (season && ep) {
      embedUrl = `https://vidlink.pro/tv/${id}/${season}/${ep}`;
      if (info?.imdbId) fallbackUrl = `https://www.2embed.cc/embed/tv?imdb=${info.imdbId}&s=${season}&e=${ep}`;
    }
  }

  return (
    <>
      <Link href={kind === "movie" ? "/library/movies" : kind === "tv" ? "/library/tv" : kind === "anime" ? "/library/anime" : kind === "manga" ? "/library/manga" : "/library"} className="note-back"><ArrowLeft size={15} aria-hidden="true" /> {t("backToLibrary")}</Link>

      {!infoRes ? (
        <Panel title={t("detailTitle")}><EmptyLine>{t("invalidMsg")}</EmptyLine></Panel>
      ) : !infoRes.configured ? (
        <Panel title={t("detailTitle")}><p className="muted item-notice" role="status">{infoRes.error}</p></Panel>
      ) : info ? (
        <>
          <header className="item-head">
            {info.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={info.image} alt="" className="item-cover" />
            ) : null}
            <div className="item-head-main">
              <p className="eyebrow">{kind} · {provider || kind}</p>
              <h1 className="item-title">{info.title}</h1>
              {info.description ? <p className="muted item-desc">{info.description}</p> : null}
              <TrackForm type={kind} provider={provider || kind} providerId={id} title={info.title} image={info.image} unit={selected?.number ?? null} />
            </div>
            <style>{`
              .item-head { display: flex; gap: var(--space-5, 20px); flex-wrap: wrap; align-items: flex-start; }
              .item-cover { width: 150px; aspect-ratio: 2 / 3; object-fit: cover; border-radius: var(--radius-card); border: 1px solid var(--border); }
              .item-head-main { flex: 1; min-width: 240px; display: grid; gap: var(--space-3); align-content: start; }
              .item-title { font-size: clamp(1.5rem, 3vw, 2.25rem); }
              .item-desc { font-size: var(--text-sm); max-width: 68ch; }
            `}</style>
          </header>

          {kind === "manga" ? (
            <Panel title={selected ? `${t("chapter")} ${selected.number ?? ""} — ${selected.title}` : t("chapters")}>
              {selected && pagesRes?.configured ? (
                <MangaReader pages={pagesRes.data} track={track} />
              ) : selected ? (
                <p className="muted item-notice" role="status">{pagesRes && !pagesRes.configured ? pagesRes.error : t("noPages")}</p>
              ) : (
                <EmptyLine>{t("noChapters")}</EmptyLine>
              )}
            </Panel>
          ) : (
            <Panel title={selected ? `${t("nowPlaying")} — ${selected.title}` : t("episodes")}>
              {isTmdb ? (
                selected && embedUrl ? (
                  <>
                    <iframe
                      className="embed-frame"
                      src={embedUrl}
                      title={selected.title}
                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                    {fallbackUrl ? (
                      <p className="muted embed-fallback">
                        2Embed: <a href={fallbackUrl} target="_blank" rel="noreferrer">2Embed</a>
                      </p>
                    ) : null}
                    <style>{`.embed-frame { width: 100%; aspect-ratio: 16 / 9; border: 0; border-radius: var(--radius-card); background: #000; } .embed-fallback { margin-top: var(--space-2); font-size: var(--text-sm); } .embed-fallback a { color: var(--accent); }`}</style>
                  </>
                ) : (
                  <p className="muted item-notice" role="status">{t("noSources")}</p>
                )
              ) : selected && sourcesRes?.configured ? (
                <VideoPlayer
                  sources={sourcesRes.data.sources}
                  subtitles={sourcesRes.data.subtitles.map((s) => ({
                    url: typeof s.url === "string" ? s.url : "",
                    lang: typeof s.lang === "string" ? s.lang : "id",
                    label: typeof s.lang === "string" ? s.lang : "Subtitle",
                  })).filter((s) => s.url)}
                  track={track}
                  startPercent={shelfItem?.percent ?? null}
                />
              ) : selected ? (
                <p className="muted item-notice" role="status">{sourcesRes && !sourcesRes.configured ? sourcesRes.error : t("noSources")}</p>
              ) : (
                <EmptyLine>{t("noEpisodes")}</EmptyLine>
              )}
            </Panel>
          )}

          <Panel title={kind === "manga" ? t("chapters") : t("episodes")}>
            {info.episodes.length === 0 ? (
              <EmptyLine>{kind === "manga" ? t("noChapters") : t("noEpisodes")}</EmptyLine>
            ) : (
              <ul className="ep-grid">
                {info.episodes.map((ep) => {
                  const href = `/library/item?kind=${kind}&id=${encodeURIComponent(id)}&provider=${encodeURIComponent(provider)}${type ? `&type=${type}` : ""}&ep=${encodeURIComponent(ep.id)}`;
                  const active = selected?.id === ep.id;
                  return (
                    <li key={ep.id}>
                      <Link href={href} className={`ep-item${active ? " ep-active" : ""}`}>
                        <Play size={12} aria-hidden="true" />
                        <span>{ep.number ?? ""} {ep.title}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            <style>{`
              .ep-grid { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); }
              .ep-item {
                display: flex; align-items: center; gap: var(--space-2);
                min-height: 38px; padding: 0 var(--space-3);
                border: 1px solid var(--border); border-radius: var(--radius-control);
                background: var(--surface); color: var(--fg); font-size: var(--text-xs); text-decoration: none;
                overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
              }
              .ep-item:hover { border-color: var(--accent); }
              .ep-active { border-color: var(--accent); color: var(--accent); }
            `}</style>
          </Panel>
        </>
      ) : null}

      <style>{`
        .note-back { display: inline-flex; align-items: center; gap: 6px; font-size: var(--text-sm); color: var(--muted); text-decoration: none; }
        .note-back:hover { color: var(--fg); }
        .item-notice { font-size: var(--text-sm); }
      `}</style>
    </>
  );
}
