"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, Drama, ExternalLink } from "lucide-react";
import {
  setActivePersonalityAction,
  createPersonalityAction,
  createNicheAction,
  createHobbyAction,
  toggleProtocolAction,
  saveReviewAction,
  createShowcaseAction,
  createSocialAction,
  createPortfolioAction,
} from "@/lib/life-actions";
import { DOMAINS } from "@/lib/daily-types";
import type { HobbyRow, NicheRow, PersonalityRow, ProtocolRow, ReviewRow, ShowcaseRow } from "@/lib/life";

function useRun() {
  const d = useTranslations("daily");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function run(promise: Promise<{ status: string; code?: string }>, after?: () => void) {
    startTransition(async () => {
      const result = await promise;
      if (result.status === "error") {
        setError(result.code === "db" ? d("dbErrorMsg") : d("invalidMsg"));
        return;
      }
      setError(null);
      after?.();
      router.refresh();
    });
  }
  return { pending, error, run, d };
}

export function BecomingPanel({
  personalities,
  activeId,
  niches,
  hobbies,
}: {
  personalities: PersonalityRow[];
  activeId: string | null;
  niches: NicheRow[];
  hobbies: HobbyRow[];
}) {
  const t = useTranslations("life");
  const { pending, error, run, d } = useRun();

  return (
    <div className="becoming-wrap">
      <section aria-label={t("personalities")}>
        <h2 className="sec-title"><Drama size={17} aria-hidden="true" /> {t("personalities")}</h2>
        {personalities.length === 0 ? (
          <p className="muted empty">{d("emptyList")}</p>
        ) : (
          <div className="person-grid">
            {personalities.map((p) => {
              const isActive = p.id === activeId;
              return (
                <article key={p.id} className={`person-card${isActive ? " person-active" : ""}`}>
                  <h3 className="person-name">{p.name}</h3>
                  {p.archetype ? <p className="muted person-sub">{p.archetype}</p> : null}
                  {p.whenToUse ? <p className="person-when">{p.whenToUse}</p> : null}
                  {p.principles.length > 0 ? (
                    <ul className="person-principles">
                      {p.principles.map((item) => (<li key={item}>{item}</li>))}
                    </ul>
                  ) : null}
                  <button type="button" className="btn btn-ghost inline-btn" disabled={pending} onClick={() => run(setActivePersonalityAction(p.id))} aria-pressed={isActive}>
                    {isActive ? `★ ${t("activePersonality")}` : t("activatePersonality")}
                  </button>
                </article>
              );
            })}
          </div>
        )}
        <form className="create-box" onSubmit={(e) => { e.preventDefault(); run(createPersonalityAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
          <h3 className="create-title">{t("newPersonality")}</h3>
          <input name="name" className="field" placeholder={t("personalityName")} aria-label={t("personalityName")} required maxLength={200} />
          <input name="archetype" className="field" placeholder={t("archetype")} aria-label={t("archetype")} maxLength={500} />
          <input name="whenToUse" className="field" placeholder={t("whenToUse")} aria-label={t("whenToUse")} maxLength={1000} />
          <div className="principle-inputs">
            {[0, 1, 2].map((i) => (
              <input key={i} name="principle" className="field" placeholder={t("principle")} aria-label={t("principle")} maxLength={300} />
            ))}
          </div>
          <button type="submit" className="btn btn-primary inline-btn" disabled={pending}>{d("create")}</button>
        </form>
      </section>

      <div className="becoming-cols">
        <section aria-label={t("niches")}>
          <h2 className="sec-title">{t("niches")}</h2>
          {niches.length === 0 ? <p className="muted empty">{d("emptyList")}</p> : (
            <ul className="simple-list">
              {niches.map((n) => (
                <li key={n.id}><strong>{n.name}</strong> <span className="muted">· {n.status}</span>{n.description ? <span className="simple-sub">{n.description}</span> : null}{n.why ? <span className="simple-sub muted">{n.why}</span> : null}</li>
              ))}
            </ul>
          )}
          <form className="create-box" onSubmit={(e) => { e.preventDefault(); run(createNicheAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
            <input name="name" className="field" placeholder={t("nicheName")} aria-label={t("nicheName")} required maxLength={300} />
            <input name="description" className="field" placeholder={t("description")} aria-label={t("description")} maxLength={2000} />
            <input name="why" className="field" placeholder={t("why")} aria-label={t("why")} maxLength={2000} />
            <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}>{d("create")}</button>
          </form>
        </section>

        <section aria-label={t("hobbies")}>
          <h2 className="sec-title">{t("hobbies")}</h2>
          {hobbies.length === 0 ? <p className="muted empty">{d("emptyList")}</p> : (
            <ul className="simple-list">
              {hobbies.map((h) => (
                <li key={h.id}><strong>{h.name}</strong>{h.category ? <span className="muted"> · {h.category}</span> : null}{h.cadence ? <span className="muted"> · {h.cadence}</span> : null}{h.notes ? <span className="simple-sub">{h.notes}</span> : null}</li>
              ))}
            </ul>
          )}
          <form className="create-box" onSubmit={(e) => { e.preventDefault(); run(createHobbyAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
            <input name="name" className="field" placeholder={t("hobbyName")} aria-label={t("hobbyName")} required maxLength={300} />
            <div className="create-row-2">
              <input name="category" className="field" placeholder={t("category")} aria-label={t("category")} maxLength={200} />
              <input name="cadence" className="field" placeholder="Cadence" aria-label="Cadence" maxLength={200} />
            </div>
            <input name="notes" className="field" placeholder={t("note")} aria-label={t("note")} maxLength={2000} />
            <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}>{d("create")}</button>
          </form>
        </section>
      </div>

      {error ? <p className="daily-error" role="alert">{error}</p> : null}

      <style>{sharedStyles}</style>
    </div>
  );
}

export function ReviewsPanel({ reviews, today }: { reviews: ReviewRow[]; today: string }) {
  const t = useTranslations("life");
  const { pending, error, run, d } = useRun();
  const weekAgo = new Date(`${today}T00:00:00Z`);
  weekAgo.setUTCDate(weekAgo.getUTCDate() - 6);
  const weekStart = weekAgo.toISOString().slice(0, 10);

  return (
    <div className="becoming-wrap">
      <form className="create-box" onSubmit={(e) => { e.preventDefault(); run(saveReviewAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
        <h3 className="create-title">{t("newReview")}</h3>
        <div className="create-row-3">
          <label className="fin-field"><span>{t("reviewKind")}</span>
            <select name="kind" className="field" defaultValue="weekly">
              <option value="weekly">weekly</option>
              <option value="monthly">monthly</option>
              <option value="quarterly">quarterly</option>
            </select>
          </label>
          <label className="fin-field"><span>{t("periodStart")}</span><input name="periodStart" type="date" className="field" defaultValue={weekStart} required /></label>
          <label className="fin-field"><span>{t("periodEnd")}</span><input name="periodEnd" type="date" className="field" defaultValue={today} required /></label>
        </div>
        <textarea name="summary" className="field create-textarea" placeholder={t("summary")} aria-label={t("summary")} rows={2} maxLength={4000} />
        <div className="create-row-3">
          <input name="wins" className="field" placeholder={t("wins")} aria-label={t("wins")} maxLength={4000} />
          <input name="lessons" className="field" placeholder={t("lessons")} aria-label={t("lessons")} maxLength={4000} />
          <input name="adjustments" className="field" placeholder={t("adjustments")} aria-label={t("adjustments")} maxLength={4000} />
        </div>
        <fieldset className="score-fieldset">
          <legend className="label">{t("scoresHint")}</legend>
          <div className="score-grid-life">
            {DOMAINS.map((domain) => (
              <label key={domain} className="fin-field"><span>{domain}</span><input name={`score-${domain}`} type="number" min={1} max={10} className="field" /></label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="btn btn-primary inline-btn" disabled={pending}>{d("save")}</button>
      </form>

      {reviews.length === 0 ? (
        <p className="muted empty">{d("emptyList")}</p>
      ) : (
        <ul className="review-list">
          {reviews.map((r) => (
            <li key={r.id} className="review-card">
              <strong>{r.kind} · {r.periodStart} – {r.periodEnd}</strong>
              {r.summary ? <p>{r.summary}</p> : null}
              {r.wins ? <p className="muted">{t("wins")}: {r.wins}</p> : null}
              {r.lessons ? <p className="muted">{t("lessons")}: {r.lessons}</p> : null}
              {r.adjustments ? <p className="muted">{t("adjustments")}: {r.adjustments}</p> : null}
              <p className="muted review-scores">{DOMAINS.filter((dom) => r.scores[dom] != null).map((dom) => `${dom} ${r.scores[dom]}`).join(" · ")}</p>
            </li>
          ))}
        </ul>
      )}

      {error ? <p className="daily-error" role="alert">{error}</p> : null}
      <style>{sharedStyles}</style>
    </div>
  );
}

export function ProtocolsPanel({ protocols }: { protocols: ProtocolRow[] }) {
  const t = useTranslations("life");
  const { pending, error, run, d } = useRun();

  return (
    <div className="becoming-wrap">
      {protocols.length === 0 ? (
        <p className="muted empty">{d("emptyList")}</p>
      ) : (
        <ul className="protocol-list">
          {protocols.map((p) => (
            <li key={p.id} className="protocol-row">
              <button
                type="button"
                className={`habit-check${p.doneToday ? " habit-check-done" : ""}`}
                disabled={pending}
                onClick={() => run(toggleProtocolAction(p.id))}
                aria-pressed={p.doneToday}
                aria-label={p.name}
              >
                {p.doneToday ? <Check size={15} aria-hidden="true" /> : ""}
              </button>
              <span className="protocol-main">
                <span className="protocol-name">{p.name} <span className="muted">· {p.category}</span></span>
                {p.summary ? <span className="muted protocol-sub">{p.summary}</span> : null}
                {p.cue ? <span className="muted protocol-sub">{t("cue")}: {p.cue}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
      {error ? <p className="daily-error" role="alert">{error}</p> : null}
      <style>{sharedStyles}</style>
    </div>
  );
}

export function ShowcasePanel({ data }: { data: ShowcaseRow }) {
  const t = useTranslations("life");
  const { pending, error, run, d } = useRun();

  return (
    <div className="becoming-wrap">
      <section aria-label={t("sites")}>
        <h2 className="sec-title">{t("sites")}</h2>
        {data.sites.length === 0 ? <p className="muted empty">{d("emptyList")}</p> : (
          <div className="person-grid">
            {data.sites.map((s) => (
              <article key={s.id} className="person-card">
                <h3 className="person-name">{s.title} {s.featured ? "★" : ""}</h3>
                <p className="muted person-sub">{s.status}{s.tech.length ? ` · ${s.tech.join(", ")}` : ""}</p>
                {s.description ? <p className="person-when">{s.description}</p> : null}
                <a className="showcase-link" href={s.url} target="_blank" rel="noreferrer">{s.url} <ExternalLink size={12} aria-hidden="true" /></a>
              </article>
            ))}
          </div>
        )}
        <form className="create-box" onSubmit={(e) => { e.preventDefault(); run(createShowcaseAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
          <input name="title" className="field" placeholder={t("siteTitle")} aria-label={t("siteTitle")} required maxLength={300} />
          <input name="url" type="url" className="field" placeholder="https://…" aria-label="URL" required maxLength={500} />
          <div className="create-row-2">
            <input name="description" className="field" placeholder={t("description")} aria-label={t("description")} maxLength={2000} />
            <input name="tech" className="field" placeholder={t("tech")} aria-label={t("tech")} maxLength={500} />
          </div>
          <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}>{d("create")}</button>
        </form>
      </section>

      <div className="becoming-cols">
        <section aria-label={t("socials")}>
          <h2 className="sec-title">{t("socials")}</h2>
          {data.socials.length === 0 ? <p className="muted empty">{d("emptyList")}</p> : (
            <ul className="simple-list">
              {data.socials.map((s) => (
                <li key={s.id}><a className="showcase-link" href={s.url} target="_blank" rel="noreferrer">{s.platform}{s.handle ? ` · ${s.handle}` : ""} <ExternalLink size={12} aria-hidden="true" /></a></li>
              ))}
            </ul>
          )}
          <form className="create-box" onSubmit={(e) => { e.preventDefault(); run(createSocialAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
            <input name="platform" className="field" placeholder={t("platform")} aria-label={t("platform")} required maxLength={100} />
            <input name="handle" className="field" placeholder={t("handle")} aria-label={t("handle")} maxLength={200} />
            <input name="url" type="url" className="field" placeholder="https://…" aria-label="URL" required maxLength={500} />
            <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}>{d("create")}</button>
          </form>
        </section>

        <section aria-label={t("portfolio")}>
          <h2 className="sec-title">{t("portfolio")}</h2>
          {data.portfolio.length === 0 ? <p className="muted empty">{d("emptyList")}</p> : (
            <ul className="simple-list">
              {data.portfolio.map((p) => (
                <li key={p.id}><strong>{p.title}</strong>{p.tags.length ? <span className="muted"> · {p.tags.join(", ")}</span> : null}{p.summary ? <span className="simple-sub">{p.summary}</span> : null}{p.url ? <a className="showcase-link simple-sub" href={p.url} target="_blank" rel="noreferrer">{p.url} <ExternalLink size={12} aria-hidden="true" /></a> : null}</li>
              ))}
            </ul>
          )}
          <form className="create-box" onSubmit={(e) => { e.preventDefault(); run(createPortfolioAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
            <input name="title" className="field" placeholder={t("portfolioTitle")} aria-label={t("portfolioTitle")} required maxLength={300} />
            <input name="summary" className="field" placeholder={t("summary")} aria-label={t("summary")} maxLength={2000} />
            <div className="create-row-2">
              <input name="url" type="url" className="field" placeholder="https://…" aria-label="URL" maxLength={500} />
              <input name="tags" className="field" placeholder={t("tech")} aria-label={t("tech")} maxLength={500} />
            </div>
            <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}>{d("create")}</button>
          </form>
        </section>
      </div>

      {error ? <p className="daily-error" role="alert">{error}</p> : null}
      <style>{sharedStyles}</style>
    </div>
  );
}

const sharedStyles = `
  .becoming-wrap { display: grid; gap: var(--space-6); }
  .sec-title { font-size: 1.125rem; margin-bottom: var(--space-3); }
  .empty { font-size: var(--text-sm); }
  .person-grid { display: grid; gap: var(--space-4); margin-bottom: var(--space-4); }
  .person-card { display: grid; gap: var(--space-2); padding: var(--space-5, 20px); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); align-content: start; }
  .person-active { border-color: var(--accent); }
  .person-name { font-size: 1.125rem; }
  .person-sub { font-size: var(--text-xs); }
  .person-when { font-size: var(--text-sm); margin: 0; }
  .person-principles { margin: 0; padding-left: var(--space-5, 20px); font-size: var(--text-sm); display: grid; gap: 2px; }
  .becoming-cols { display: grid; gap: var(--space-6); }
  .simple-list { list-style: none; margin: 0 0 var(--space-4); padding: 0; display: grid; gap: var(--space-2); font-size: var(--text-sm); }
  .simple-list li { display: grid; gap: 1px; padding-bottom: var(--space-2); border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent); }
  .simple-sub { display: block; font-size: var(--text-xs); }
  .create-box { display: grid; gap: var(--space-2); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); max-width: 680px; }
  .create-title { font-size: 1rem; }
  .create-textarea { padding: var(--space-3); resize: vertical; }
  .create-row-2 { display: grid; gap: var(--space-2); }
  .create-row-3 { display: grid; gap: var(--space-2); }
  .principle-inputs { display: grid; gap: var(--space-2); }
  .fin-field { display: grid; gap: var(--space-1); font-size: var(--text-xs); color: var(--muted); min-width: 0; }
  .inline-btn { justify-self: start; min-height: 38px; font-size: var(--text-xs); }
  .daily-error { font-size: var(--text-sm); color: var(--danger); }
  .score-fieldset { border: 1px solid var(--border); border-radius: var(--radius-control); padding: var(--space-3); margin: 0; }
  .score-grid-life { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); }
  .review-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); }
  .review-card { display: grid; gap: 2px; padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); font-size: var(--text-sm); }
  .review-card p { margin: 0; }
  .review-scores { font-size: var(--text-xs); }
  .protocol-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .protocol-row { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2) 0; border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent); font-size: var(--text-sm); }
  .protocol-row:last-child { border-bottom: none; }
  .protocol-main { display: grid; flex: 1; min-width: 0; }
  .protocol-sub { font-size: var(--text-xs); }
  .habit-check {
    display: grid; place-items: center; width: 34px; height: 34px; flex: 0 0 34px;
    border-radius: 9px; border: 1px solid var(--border); background: var(--surface);
    color: var(--bg); cursor: pointer;
  }
  .habit-check-done { background: var(--success); border-color: var(--success); }
  .showcase-link { color: var(--accent); font-size: var(--text-sm); text-decoration: none; }
  .showcase-link:hover { text-decoration: underline; }
  @media (min-width: 640px) {
    .create-row-2 { grid-template-columns: 1fr 1fr; }
    .create-row-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .score-grid-life { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  }
  @media (min-width: 900px) {
    .person-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .becoming-cols { grid-template-columns: 1fr 1fr; }
  }
`;
