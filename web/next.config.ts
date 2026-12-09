import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Halaman app ini selalu dinamis (data pribadi, sesi cookie).
  // Cache Components dimatikan agar tidak ada data yang "membeku" di build.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    // Batasi ukuran unggahan lewat route handler (file besar langsung ke Storage).
    serverActions: {
      bodySizeLimit: "4mb",
    },
  },
  // Badge indikator dev Next menutupi UI di tangkapan layar dan di HP.
  devIndicators: false,
  // Aplikasi privat: jangan pernah masuk indeks mesin pencari. robots.txt dan
  // meta robots sudah menolak; header ini menutup jalur yang tidak merender HTML
  // (API, manifest, berkas statis) dan berlaku juga bila robots.txt diabaikan.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
