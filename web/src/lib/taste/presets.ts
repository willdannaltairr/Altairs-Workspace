export type TastePreset = {
  slug: string;
  name: string;
  era: string;
  preview: { bg: string; surface: string; accent: string; accent2: string; fg: string };
  scene: string;
  note: string;
};

/**
 * Sumber kebenaran untuk pemilih tema di UI.
 * Token lengkap disimpan di tabel `tastes` (seed 0003). Di sini hanya
 * ringkasan yang cukup untuk pratinjau kartu dan swatch.
 */
export const TASTE_PRESETS: TastePreset[] = [
  {
    slug: "noir",
    name: "Minimal Noir",
    era: "Modern",
    preview: { bg: "#0b0b0c", surface: "#121214", accent: "#e0b15c", accent2: "#8fa596", fg: "#f2efe9" },
    scene: "minimal",
    note: "Serif tenang, emas redup, ruang lega. Default.",
  },
  {
    slug: "cowboy",
    name: "Cowboy Western",
    era: "American Frontier",
    preview: { bg: "#17110c", surface: "#211710", accent: "#c0562f", accent2: "#d9a441", fg: "#f3e3c3" },
    scene: "western",
    note: "Kulit, pasir, slab serif, sudut tegas.",
  },
  {
    slug: "marble",
    name: "Greek Marble",
    era: "Classical",
    preview: { bg: "#111311", surface: "#181b18", accent: "#c9b27a", accent2: "#7fa59a", fg: "#eef0e6" },
    scene: "marble",
    note: "Marmar, laurel, Cormorant, garis tipis.",
  },
  {
    slug: "wabi",
    name: "Wabi-Sabi",
    era: "Japanese",
    preview: { bg: "#12100d", surface: "#1a1713", accent: "#8a9a7b", accent2: "#b08968", fg: "#e8e0d1" },
    scene: "wabi",
    note: "Kertas, tinta, hijau lumut, Mincho.",
  },
  {
    slug: "cyber",
    name: "Cyber Noir",
    era: "Near Future",
    preview: { bg: "#070a10", surface: "#0c111a", accent: "#4cc9f0", accent2: "#f72585", fg: "#dbe7ff" },
    scene: "grid",
    note: "Grid, neon, Space Grotesk, kontras tinggi.",
  },
];

export function tasteBySlug(slug: string): TastePreset | undefined {
  return TASTE_PRESETS.find((preset) => preset.slug === slug);
}
