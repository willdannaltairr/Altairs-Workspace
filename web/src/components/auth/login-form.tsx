"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { safeNextPath } from "@/lib/safe-redirect";

export function LoginForm() {
  const t = useTranslations("login");
  const router = useRouter();
  const params = useSearchParams();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !password) return;
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? t("errorGeneric"));
        // Kosongkan isian agar percobaan berikutnya tidak menempelkan teks baru
        // ke password lama, lalu kembalikan fokus ke kolom.
        setPassword("");
        inputRef.current?.focus();
        setBusy(false);
        return;
      }

      const target = safeNextPath(params.get("next"));
      router.replace(target);
      router.refresh();
    } catch {
      setError(t("errorNetwork"));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="login-form" noValidate>
      <label className="label" htmlFor="password">
        {t("passwordLabel")}
      </label>
      <input
        ref={inputRef}
        id="password"
        name="password"
        type="password"
        className="field"
        autoComplete="current-password"
        autoFocus
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        aria-describedby="login-error"
        aria-invalid={error ? true : undefined}
      />

      {/* Slot tetap supaya pesan error tidak menggeser tombol. */}
      <p id="login-error" className="login-error" role="alert" aria-live="polite">
        {error ?? "\u00A0"}
      </p>

      <button type="submit" className="btn btn-primary login-submit" disabled={busy || !password}>
        {busy ? t("checking") : t("submit")}
      </button>

      <style>{`
        .login-form {
          display: grid;
          gap: var(--space-3);
        }
        .login-submit {
          width: 100%;
        }
        .login-error {
          min-height: 1.25em;
          color: var(--danger);
          font-size: var(--text-sm);
          line-height: 1.25;
        }
        .login-error:empty {
          color: transparent;
        }
      `}</style>
    </form>
  );
}
