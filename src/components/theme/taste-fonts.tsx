"use client";

import { useEffect } from "react";
import { useTheme } from "@/components/theme/theme-provider";

/**
 * Memuat font hanya untuk taste yang sedang aktif.
 * Default (noir) sudah dimuat lewat next/font di layout; taste lain menambah
 * satu link saat pertama kali dipakai, lalu dibiarkan cache browser.
 */
const FONTS: Record<string, string> = {
  cowboy: "family=Rye&family=Lora:ital,wght@0,400;0,600;1,400",
  marble: "family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400",
  wabi: "family=Shippori+Mincho:wght@400;600",
  cyber: "family=Space+Grotesk:wght@400;500;700",
};

export function TasteFonts() {
  // Dibaca dari provider, bukan prop awal: taste bisa berganti tanpa reload,
  // dan font harus ikut berganti saat itu juga.
  const { taste } = useTheme();

  useEffect(() => {
    const query = FONTS[taste];
    if (!query) return;

    const id = `taste-font-${taste}`;
    if (document.getElementById(id)) return;

    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
    document.head.appendChild(link);
  }, [taste]);

  return null;
}
