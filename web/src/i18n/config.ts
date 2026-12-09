export const LOCALES = ["id", "en", "ja", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "id";
export const LOCALE_COOKIE = "altair-locale";
export const LOCALE_LABELS: Record<Locale, string> = {
  id: "Indonesia",
  en: "English",
  ja: "日本語",
  ru: "Русский",
};

export function isLocale(value: string | undefined | null): value is Locale {
  return value != null && (LOCALES as readonly string[]).includes(value);
}
