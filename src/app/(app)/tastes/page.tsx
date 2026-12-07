"use client";

import { Check, Moon, Palette, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { TASTE_PRESETS } from "@/lib/taste/presets";

export default function TastesPage() {
  const { taste, setTaste, mode, setMode } = useTheme();

  return (
    <>
      <header className="taste-header">
        <div>
          <p className="eyebrow">My Taste</p>
          <h1 className="taste-title">Tampilan, sesuai selera</h1>
          <p className="muted taste-sub">
            Satu aplikasi, beberapa dunia. Taste menukar warna, tipografi, bentuk, dan tekstur —
            data dan fitur tetap sama.
          </p>
        </div>

        <div className="mode-switch" role="group" aria-label="Mode warna">
          <button
            type="button"
            className={`mode-btn${mode === "dark" ? " mode-btn-active" : ""}`}
            onClick={() => setMode("dark")}
            aria-pressed={mode === "dark"}
          >
            <Moon size={15} aria-hidden="true" /> Gelap
          </button>
          <button
            type="button"
            className={`mode-btn${mode === "light" ? " mode-btn-active" : ""}`}
            onClick={() => setMode("light")}
            aria-pressed={mode === "light"}
          >
            <Sun size={15} aria-hidden="true" /> Terang
          </button>
        </div>
      </header>

      <section className="taste-grid">
        {TASTE_PRESETS.map((preset) => {
          const active = taste === preset.slug;
          return (
            <article
              key={preset.slug}
              className={`taste-card${active ? " taste-card-active" : ""}`}
              style={{
                background: preset.preview.bg,
                color: preset.preview.fg,
                borderColor: active ? preset.preview.accent : undefined,
              }}
            >
              <div
                className="taste-art"
                style={{
                  background: `radial-gradient(120% 120% at 20% 0%, ${preset.preview.accent}33, transparent 55%), linear-gradient(135deg, ${preset.preview.surface}, ${preset.preview.bg})`,
                }}
                aria-hidden="true"
              >
                <span className="taste-art-bar" style={{ background: preset.preview.accent }} />
                <span className="taste-art-bar" style={{ background: preset.preview.accent2, width: "38%" }} />
                <span className="taste-art-line" style={{ background: preset.preview.fg, opacity: 0.5 }} />
                <span className="taste-art-line" style={{ background: preset.preview.fg, opacity: 0.28, width: "62%" }} />
              </div>

              <div className="taste-body">
                <div className="taste-meta">
                  <h2 className="taste-name" style={{ color: preset.preview.fg }}>
                    {preset.name}
                  </h2>
                  <span className="taste-era" style={{ color: preset.preview.accent }}>
                    {preset.era}
                  </span>
                </div>
                <p className="taste-note">{preset.note}</p>

                <div className="taste-foot">
                  <div className="swatches" aria-hidden="true">
                    {[preset.preview.bg, preset.preview.surface, preset.preview.accent, preset.preview.accent2].map(
                      (color) => (
                        <span key={color} style={{ background: color }} />
                      ),
                    )}
                  </div>
                  <button
                    type="button"
                    className="taste-apply"
                    style={{
                      background: active ? "transparent" : preset.preview.accent,
                      color: active ? preset.preview.accent : preset.preview.bg,
                      borderColor: preset.preview.accent,
                    }}
                    onClick={() => setTaste(preset.slug)}
                    disabled={active}
                  >
                    {active ? (
                      <>
                        <Check size={14} aria-hidden="true" /> Aktif
                      </>
                    ) : (
                      "Pakai"
                    )}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="taste-next">
        <Palette size={18} aria-hidden="true" />
        <div>
          <h2 className="taste-next-title">Taste milikmu sendiri</h2>
          <p className="muted">
            Pengaturan untuk membuat taste baru sudah disiapkan di database (tabel{" "}
            <code>tastes</code>): palet, pasangan font, radius, tekstur, dan scene 3D. Antarmuka
            pembuatnya masuk di fase 2 bersama pengaturan profil.
          </p>
        </div>
      </section>

      <style>{`
        .taste-header {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          justify-content: space-between;
          gap: var(--space-4);
        }
        .taste-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
        .taste-sub { font-size: var(--text-sm); max-width: 56ch; margin-top: var(--space-2); }
        .mode-switch {
          display: flex;
          gap: 2px;
          padding: 3px;
          border: 1px solid var(--border);
          border-radius: 999px;
          background: var(--surface);
        }
        .mode-btn {
          display: inline-flex;
          align-items: center;
          gap: var(--space-2);
          min-height: 34px;
          padding: 0 var(--space-3);
          border: none;
          border-radius: 999px;
          background: transparent;
          color: var(--muted);
          font-size: var(--text-xs);
          cursor: pointer;
        }
        .mode-btn-active { background: var(--surface-2); color: var(--fg); }
        .taste-grid { display: grid; gap: var(--space-6); }
        .taste-card {
          display: grid;
          grid-template-rows: 150px auto;
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
          overflow: hidden;
        }
        .taste-card-active { border-width: 2px; }
        .taste-art { display: grid; align-content: center; gap: 10px; padding: var(--space-6); }
        .taste-art-bar { display: block; height: 10px; width: 64%; border-radius: 3px; }
        .taste-art-line { display: block; height: 5px; width: 84%; border-radius: 2px; }
        .taste-body { display: grid; gap: var(--space-3); padding: var(--space-4); background: var(--surface); color: var(--fg); }
        .taste-meta { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-3); }
        .taste-name { font-size: 1.125rem; }
        .taste-era { font-size: 0.625rem; letter-spacing: 0.14em; text-transform: uppercase; }
        .taste-note { font-size: var(--text-sm); color: var(--muted); }
        .taste-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
        .swatches { display: flex; }
        .swatches span { width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--surface); margin-left: -5px; }
        .swatches span:first-child { margin-left: 0; }
        .taste-apply {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          min-height: 34px;
          padding: 0 var(--space-3);
          border: 1px solid;
          border-radius: 999px;
          font-size: var(--text-xs);
          font-weight: 600;
          cursor: pointer;
        }
        .taste-apply:disabled { cursor: default; }
        .taste-next {
          display: flex;
          gap: var(--space-3);
          align-items: flex-start;
          padding: var(--space-5, 20px) var(--space-6);
          border: 1px dashed var(--border);
          border-radius: var(--radius-card);
          font-size: var(--text-sm);
        }
        .taste-next svg { color: var(--accent); flex: 0 0 auto; margin-top: 2px; }
        .taste-next-title { font-size: 1rem; margin-bottom: var(--space-1); }
        .taste-next code {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.8125em;
          background: var(--surface-2);
          padding: 1px 5px;
          border-radius: 4px;
        }
        @media (min-width: 640px) {
          .taste-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (min-width: 1200px) {
          .taste-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
      `}</style>
    </>
  );
}
