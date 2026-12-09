import Link from "next/link";
import { AlertTriangle, CircleCheck, ExternalLink } from "lucide-react";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

type EnvItem = { key: string; label: string; required: boolean; hint: string };

const GROUPS: Array<{ title: string; items: EnvItem[] }> = [
  {
    title: "Database",
    items: [
      {
        key: "DATABASE_URL",
        label: "Connection string",
        required: true,
        hint: "Supabase → Connect → Session pooler (port 5432, wajib ?sslmode=require)",
      },
    ],
  },
  {
    title: "Keamanan",
    items: [
      { key: "AUTH_SECRET", label: "Auth secret", required: true, hint: "Dibuat oleh npm run setup" },
      { key: "APP_PASSWORD_HASH", label: "Hash password", required: true, hint: "Dibuat oleh npm run setup" },
      {
        key: "SETTINGS_ENCRYPTION_KEY",
        label: "Kunci enkripsi",
        required: false,
        hint: "Dipakai fase 5 untuk mengenkripsi key AI di database",
      },
    ],
  },
  {
    title: "Media & gambar",
    items: [
      { key: "B2_KEY_ID", label: "B2 key ID", required: false, hint: "Application key Backblaze" },
      { key: "B2_APPLICATION_KEY", label: "B2 application key", required: false, hint: "Hanya tampil sekali saat dibuat" },
      { key: "B2_BUCKET_NAME", label: "Bucket B2", required: false, hint: "Bucket private" },
      { key: "B2_REGION", label: "Region B2", required: false, hint: "mis. us-east-005" },
      { key: "B2_ENDPOINT", label: "Endpoint B2", required: false, hint: "https://s3.<region>.backblazeb2.com" },
      { key: "MEDIA_API_URL", label: "media-api URL", required: false, hint: "Service Consumet di Render" },
      { key: "MEDIA_API_TOKEN", label: "media-api token", required: false, hint: "Shared secret" },
    ],
  },
  {
    title: "Notifikasi",
    items: [
      { key: "VAPID_PUBLIC_KEY", label: "VAPID public", required: false, hint: "npm run secrets -- --vapid" },
      { key: "VAPID_PRIVATE_KEY", label: "VAPID private", required: false, hint: "Jangan dibagikan" },
      { key: "CRON_SECRET", label: "Cron secret", required: false, hint: "Dipakai /api/keepalive; /api/cron/dispatch menyusul di fase 7" },
    ],
  },
];

export default function SettingsPage() {
  const status = GROUPS.map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, set: Boolean(process.env[item.key]) })),
  }));

  const requiredMissing = status
    .flatMap((group) => group.items)
    .filter((item) => item.required && !item.set);

  return (
    <>
      <header className="settings-head">
        <div>
          <p className="eyebrow">Settings</p>
          <h1 className="settings-title">Pengaturan</h1>
          <p className="muted settings-sub">
            Status konfigurasi server. Nilai rahasia tidak pernah ditampilkan — hanya ada atau tidak ada.
          </p>
        </div>
        <Link href="/api/health/db" className="btn btn-ghost" target="_blank">
          Cek database <ExternalLink size={14} aria-hidden="true" />
        </Link>
      </header>

      {requiredMissing.length > 0 ? (
        <div className="notice notice-warn">
          <AlertTriangle size={17} aria-hidden="true" />
          <div>
            <p className="notice-title">{requiredMissing.length} kunci wajib belum diisi</p>
            <p className="muted notice-body">
              Jalankan <code>npm run setup</code> di folder project, lalu isi <code>DATABASE_URL</code>{" "}
              dari dialog Connect Supabase. Petunjuk lengkap ada di <code>docs/panduan-dev.md</code>.
            </p>
          </div>
        </div>
      ) : (
        <div className="notice notice-ok">
          <CircleCheck size={17} aria-hidden="true" />
          <div>
            <p className="notice-title">Konfigurasi wajib lengkap</p>
            <p className="muted notice-body">Semua kunci yang dibutuhkan untuk berjalan sudah terisi.</p>
          </div>
        </div>
      )}

      <section className="settings-grid">
        {status.map((group) => (
          <article key={group.title} className="settings-card">
            <h2 className="settings-card-title">{group.title}</h2>
            <ul className="env-list">
              {group.items.map((item) => (
                <li key={item.key} className="env-row">
                  <span className={`env-dot${item.set ? " env-dot-ok" : ""}`} aria-hidden="true" />
                  <div className="env-main">
                    <p className="env-label">
                      {item.label}
                      {item.required ? <span className="env-required">wajib</span> : null}
                    </p>
                    <p className="env-hint muted">{item.hint}</p>
                  </div>
                  <span className={`env-state${item.set ? " env-state-ok" : ""}`}>
                    {item.set ? "terisi" : "kosong"}
                  </span>
                </li>
              ))}
            </ul>
          </article>
        ))}

        <article className="settings-card">
          <h2 className="settings-card-title">Tampilan & identitas</h2>
          <p className="muted settings-note">
            Tema dan mode warna diatur dari tombol di bilah atas atau halaman{" "}
            <Link href="/tastes">My Taste</Link>. Pilihan disimpan di perangkat dan cookie agar
            tidak berkedip saat dimuat.
          </p>
          <p className="muted settings-note">
            Profil (nama, zona waktu, target tidur, jumlah makan, target air) tersimpan di tabel{" "}
            <code>profiles</code>. Formulirnya masuk bersama fase 2.
          </p>
        </article>

        <article className="settings-card">
          <h2 className="settings-card-title">Password</h2>
          <p className="muted settings-note">
            Password disimpan sebagai hash scrypt di <code>.env.local</code> (lokal) atau environment
            Vercel (produksi). Untuk mengganti:
          </p>
          <pre className="settings-code">npm run setup -- --rotate-password &quot;password-baru&quot;</pre>
          <p className="muted settings-note">
            Setelah database aktif, hash juga bisa disimpan di <code>app_settings</code> agar
            pergantian password cukup lewat aplikasi. Sampai saat itu, env adalah sumbernya.
          </p>
        </article>
      </section>

      <style>{`
        .settings-head {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          justify-content: space-between;
          gap: var(--space-4);
        }
        .settings-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
        .settings-sub { font-size: var(--text-sm); max-width: 60ch; margin-top: var(--space-2); }
        .notice {
          display: flex;
          gap: var(--space-3);
          align-items: flex-start;
          padding: var(--space-4) var(--space-5, 20px);
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
          font-size: var(--text-sm);
        }
        .notice svg { flex: 0 0 auto; margin-top: 2px; }
        .notice-warn { border-color: color-mix(in srgb, var(--warning) 40%, var(--border)); }
        .notice-warn svg { color: var(--warning); }
        .notice-ok { border-color: color-mix(in srgb, var(--success) 40%, var(--border)); }
        .notice-ok svg { color: var(--success); }
        .notice-title { font-weight: 600; }
        .notice-body { margin-top: 2px; max-width: 70ch; }
        .settings-grid { display: grid; gap: var(--space-6); }
        .settings-card {
          display: grid;
          gap: var(--space-3);
          align-content: start;
          padding: var(--space-6);
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
          background: var(--surface);
        }
        .settings-card-title { font-size: 1rem; }
        .env-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); }
        .env-row {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          padding-bottom: var(--space-3);
          border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
          font-size: var(--text-sm);
        }
        .env-row:last-child { border-bottom: none; padding-bottom: 0; }
        .env-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--danger); flex: 0 0 7px; }
        .env-dot-ok { background: var(--success); }
        .env-main { flex: 1; min-width: 0; }
        .env-label { display: flex; align-items: center; gap: var(--space-2); font-weight: 500; }
        .env-required {
          font-size: 0.5625rem;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--muted);
          border: 1px solid var(--border);
          border-radius: 4px;
          padding: 1px 4px;
        }
        .env-hint { font-size: var(--text-xs); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .env-state { font-size: var(--text-xs); color: var(--danger); white-space: nowrap; }
        .env-state-ok { color: var(--success); }
        .settings-note { font-size: var(--text-sm); max-width: 66ch; }
        .settings-code {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: var(--text-xs);
          background: var(--surface-2);
          border: 1px solid var(--border);
          border-radius: var(--radius-control);
          padding: var(--space-3);
          overflow-x: auto;
        }
        .settings-card code {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.85em;
          background: var(--surface-2);
          padding: 1px 5px;
          border-radius: 4px;
        }
        @media (min-width: 900px) {
          .settings-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
      `}</style>
    </>
  );
}
