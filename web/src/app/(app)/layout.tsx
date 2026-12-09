import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { hasSession } from "@/lib/auth/session";
import { ThemeProvider, type Mode } from "@/components/theme/theme-provider";
import { TasteFonts } from "@/components/theme/taste-fonts";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { MobileTabs } from "@/components/shell/mobile-tabs";
import { NotchBar } from "@/components/shell/notch-bar";
import { MiniPlayer } from "@/components/shell/mini-player";
import { InstallPrompt } from "@/components/pwa/install-prompt";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Proxy sudah menjaga; ini lapisan kedua agar halaman tidak pernah render tanpa sesi.
  if (!(await hasSession())) redirect("/login");

  const store = await cookies();
  const modeCookie = store.get("altair-mode")?.value;
  const tasteCookie = store.get("altair-taste")?.value;
  const initialMode: Mode = modeCookie === "light" ? "light" : "dark";
  const initialTaste = tasteCookie ?? "noir";

  return (
    <ThemeProvider initialMode={initialMode} initialTaste={initialTaste}>
      <TasteFonts />
      <div className="app-shell">
        <Sidebar />
        <div className="app-main">
          <Topbar />
          <NotchBar />
          <MiniPlayer />
          <InstallPrompt />
          <main className="app-content">{children}</main>
        </div>
        <MobileTabs />
      </div>

      <style>{`
        .app-shell {
          display: flex;
          min-height: 100dvh;
        }
        .app-main {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          /* Tab bar mobile + safe area; jangan sampai konten terpotong. */
          padding-bottom: calc(84px + env(safe-area-inset-bottom));
        }
        .app-content {
          flex: 1;
          width: 100%;
          max-width: 1440px;
          margin: 0 auto;
          padding: var(--space-6);
          display: grid;
          gap: var(--space-6);
          align-content: start;
        }
        /* Ruang ekstra hanya saat notch tampil, agar tidak menimpa judul halaman.
           Di mobile notch membungkus dua baris, jadi ruangnya lebih besar. */
        .app-main:has(.notch) .app-content { padding-top: calc(var(--space-6) + 44px); }
        @media (max-width: 640px) {
          .app-main:has(.notch) .app-content { padding-top: calc(var(--space-6) + 92px); }
        }
        @media (min-width: 1024px) {
          .app-main { padding-bottom: 0; }
          .app-content { padding: var(--space-8); }
          .app-main:has(.notch) .app-content { padding-top: calc(var(--space-8) + 44px); }
        }
      `}</style>
    </ThemeProvider>
  );
}
