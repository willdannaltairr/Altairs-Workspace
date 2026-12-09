"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Gift } from "lucide-react";
import { claimRewardAction } from "@/lib/daily-actions";
import type { RewardRow } from "@/lib/daily-types";

export function RewardPanel({ rewards, level }: { rewards: RewardRow[]; level: number | null }) {
  const t = useTranslations("daily");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [messageOk, setMessageOk] = useState(false);

  function claim(id: string) {
    startTransition(async () => {
      const result = await claimRewardAction(id);
      if (result.status === "ok") {
        setMessage(t("claimOk"));
        setMessageOk(true);
        router.refresh();
      } else {
        setMessage(result.code === "db" ? t("dbErrorMsg") : (result.reason ?? t("invalidMsg")));
        setMessageOk(false);
      }
    });
  }

  if (rewards.length === 0) return <p className="muted daily-empty">{t("emptyList")}</p>;

  return (
    <div className="reward-panel">
      <ul className="daily-rows">
        {rewards.map((reward) => (
          <li key={reward.id} className="daily-row">
            <Gift size={16} aria-hidden="true" className="reward-icon" />
            <span className="daily-row-main">
              <span className="daily-row-title">{reward.name}</span>
              <span className="muted daily-row-sub">
                {reward.description ? `${reward.description} · ` : ""}
                {t("unlockLevelLabel", { level: reward.unlockLevel })}
              </span>
            </span>
            {reward.claimedToday ? (
              <span className="daily-badge">{t("claimedBadge")}</span>
            ) : (
              <button
                type="button"
                className="btn btn-ghost reward-btn"
                disabled={pending || (level !== null && level < reward.unlockLevel)}
                onClick={() => claim(reward.id)}
              >
                {t("claimBtn")}
              </button>
            )}
          </li>
        ))}
      </ul>
      {message ? (
        <p className={messageOk ? "reward-ok" : "daily-error"} role="alert">{message}</p>
      ) : null}

      <style>{`
        .reward-panel { display: grid; gap: var(--space-3); }
        .daily-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .daily-row {
          display: flex; align-items: center; gap: var(--space-3);
          padding: var(--space-2) 0;
          border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
          font-size: var(--text-sm);
        }
        .daily-row:last-child { border-bottom: none; }
        .daily-row-main { display: grid; flex: 1; min-width: 0; }
        .daily-row-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .daily-row-sub { font-size: var(--text-xs); }
        .daily-badge { font-size: var(--text-xs); color: var(--muted); white-space: nowrap; }
        .reward-icon { color: var(--accent); flex: 0 0 auto; }
        .reward-btn { min-height: 38px; font-size: var(--text-xs); }
        .daily-empty { font-size: var(--text-sm); }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
        .reward-ok { font-size: var(--text-sm); color: var(--success); }
      `}</style>
    </div>
  );
}
