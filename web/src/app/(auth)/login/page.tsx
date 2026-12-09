import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { quoteForToday } from "@/lib/login-quote";
import { getTranslations } from "next-intl/server";

export const metadata: Metadata = { title: "Masuk" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const t = await getTranslations("login");
  // Tanggal dihitung di server utility; halaman ini dirender per permintaan.
  const quote = quoteForToday();

  return (
    <main className="login-shell">
      <section className="login-aside" aria-hidden="true">
        <p className="eyebrow">Altair&apos;s Workspace</p>
        <blockquote className="login-quote">
          <p>“{quote.text}”</p>
          <cite>— {quote.author}</cite>
        </blockquote>
        <p className="login-aside-note">{t("asideNote")}</p>
      </section>

      <section className="login-panel">
        <div className="login-card rise">
          <header>
            <p className="eyebrow">{t("eyebrow")}</p>
            <h1 className="login-title">Altair&apos;s Workspace</h1>
            <p className="muted login-subtitle">{t("subtitle")}</p>
          </header>
          <Suspense fallback={<div className="login-skeleton" aria-hidden="true" />}>
            <LoginForm />
          </Suspense>
          <footer className="login-foot">
            <span className="muted">{t("foot")}</span>
          </footer>
        </div>
      </section>

      <style>{`
        .login-shell {
          min-height: 100dvh;
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          max-width: 100%;
          overflow-x: hidden;
        }
        .login-aside {
          display: none;
        }
        .login-panel {
          display: grid;
          place-items: center;
          padding: var(--space-6);
          min-height: 100dvh;
        }
        .login-card {
          width: 100%;
          min-width: 0;
          max-width: 420px;
          display: grid;
          gap: var(--space-6);
        }
        .login-card .field { min-width: 0; max-width: 100%; box-sizing: border-box; }
        .login-title {
          font-size: var(--text-2xl);
          margin-top: var(--space-2);
          margin-bottom: var(--space-2);
        }
        .login-subtitle {
          font-size: var(--text-sm);
          max-width: 34ch;
        }
        .login-foot {
          border-top: 1px solid var(--border);
          padding-top: var(--space-3);
          font-size: var(--text-xs);
        }
        .login-skeleton {
          height: 128px;
          border-radius: var(--radius-control);
          background: var(--surface-2);
        }
        .login-quote {
          font-family: var(--font-display);
          font-size: clamp(1.6rem, 2.4vw, 2.4rem);
          line-height: 1.3;
          max-width: 26ch;
        }
        .login-quote cite {
          display: block;
          margin-top: var(--space-4);
          font-family: var(--font-body);
          font-style: normal;
          font-size: var(--text-sm);
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .login-aside-note {
          color: var(--muted);
          font-size: var(--text-sm);
          max-width: 30ch;
        }
        @media (min-width: 960px) {
          .login-shell {
            grid-template-columns: 1.15fr 0.85fr;
          }
          .login-aside {
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            padding: var(--space-8);
            border-right: 1px solid var(--border);
            background:
              radial-gradient(120% 90% at 15% 10%, color-mix(in srgb, var(--accent) 10%, transparent), transparent 60%),
              var(--surface);
            min-height: 100dvh;
          }
          .login-panel {
            min-height: 100dvh;
          }
        }
      `}</style>
    </main>
  );
}
