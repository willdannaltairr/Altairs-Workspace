import type { NextConfig } from "next";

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
};

export default nextConfig;
