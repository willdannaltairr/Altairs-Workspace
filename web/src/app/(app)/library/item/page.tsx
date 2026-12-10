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

  // Film/serial/anime dari TMDB diputar lewat embed multiembed mode IMDb
  // (terverifikasi memuat pemutar; mode tmdb bisa memetakan ke judul lain).
  const isTmdb = provider === "tmdb" && (kind === "movie" || kind === "tv" || kind === "anime");
  let embedUrl: string | null = null;
  if (isTmdb && info?.imdbId && selected) {
    if (kind === "movie") {
      embedUrl = `https://multiembed.mov/?video_id=${info.imdbId}`;
    } else {
      const [season, ep] = selected.id.split(":");
      if (season && ep) {
        embedUrl = `https://multiembed.mov/?video_id=${info.imdbId}&s=${season}&e=${ep}`;
      }
    }
  }

  return (
    <>
      <Link href="/library" className="note-back"><ArrowLeft size={15} aria-hidden="true" /> {t("backToLibrary")}</Link>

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
                      sandbox="allow-scripts allow-same-origin allow-presentation"
                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                    <style>{`.embed-frame { width: 100%; aspect-ratio: 16 / 9; border: 0; border-radius: var(--radius-card); background: #000; }`}</style>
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
