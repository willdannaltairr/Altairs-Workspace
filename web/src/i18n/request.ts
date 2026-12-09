import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { DEFAULT_LOCALE, isLocale } from "./config";
import en from "../../messages/en.json";
import id from "../../messages/id.json";
import ja from "../../messages/ja.json";
import ru from "../../messages/ru.json";

const MESSAGES = { en, id, ja, ru } as const;

/**
 * Locale berasal dari cookie `altair-locale` (sumber yang sama dengan tema),
 * bukan dari URL: aplikasi satu pengguna ini tidak memakai prefix /{locale}
 * agar semua rute lama tetap berlaku tanpa pengalihan.
 */
export default getRequestConfig(async () => {
  const store = await cookies();
  const cookieLocale = store.get("altair-locale")?.value;
  const locale = isLocale(cookieLocale) ? cookieLocale : DEFAULT_LOCALE;
  const timeZone = store.get("altair-timezone")?.value || "Asia/Jakarta";
  return { locale, messages: MESSAGES[locale], timeZone };
});
