"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { trackMediaAction } from "@/lib/media-actions";

export function TrackForm({
  type,
  provider,
  providerId,
  title,
  image,
  unit,
}: {
  type: string;
  provider: string;
  providerId: string;
  title: string;
  image: string | null;
  unit: number | null;
}) {
  const t = useTranslations("media");
  const daily = useTranslations("daily");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("type", type);
    form.set("provider", provider);
    form.set("providerId", providerId);
    form.set("title", title);
    if (image) form.set("image", image);
    if (unit != null) form.set("unit", String(unit));
    startTransition(async () => {
      const result = await trackMediaAction(form);
      if (result.status === "error") {
        setMessage(result.code === "db" ? t("dbErrorMsg") : daily("invalidMsg"));
        return;
      }
      setMessage(t("trackedOk"));
      router.refresh();
    });
  }

  return (
    <form className="track-form" onSubmit={submit}>
      <label className="track-field">
        <span>{t("status")}</span>
        <select name="status" className="field track-select" defaultValue="in_progress">
          <option value="planned">{t("statusPlanned")}</option>
          <option value="in_progress">{t("statusProgress")}</option>
          <option value="completed">{t("statusCompleted")}</option>
          <option value="paused">{t("statusPaused")}</option>
          <option value="dropped">{t("statusDropped")}</option>
        </select>
      </label>
      <label className="track-field">
        <span>{t("rating")}</span>
        <input name="rating" type="number" min={1} max={10} className="field track-rating" placeholder="—" />
      </label>
      <button type="submit" className="btn btn-primary track-btn" disabled={pending}>
        {t("trackSave")}
      </button>
      {message ? <span className="track-message" role="status">{message}</span> : null}
      <style>{`
        .track-form { display: flex; flex-wrap: wrap; align-items: end; gap: var(--space-3); }
        .track-field { display: grid; gap: var(--space-1); font-size: var(--text-xs); color: var(--muted); }
        .track-select { min-height: 40px; }
        .track-rating { width: 84px; min-height: 40px; }
        .track-btn { min-height: 40px; font-size: var(--text-xs); }
        .track-message { font-size: var(--text-xs); color: var(--muted); }
      `}</style>
    </form>
  );
}
