import { z } from "zod";
import { db } from "./db";
import { DEFAULT_LOCALE, LOCALES } from "../i18n/config";

export type Profile = {
  displayName: string;
  timezone: string;
  sleepTargetMinutes: number;
  mealsPerDay: number;
  waterTargetMl: number;
  locale: string;
};

export const DEFAULT_PROFILE: Profile = {
  displayName: "Altair",
  timezone: "Asia/Jakarta",
  sleepTargetMinutes: 450,
  mealsPerDay: 2,
  waterTargetMl: 2000,
  locale: DEFAULT_LOCALE,
};

const timezones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];

function isValidTimezone(value: string): boolean {
  if (timezones.length > 0) return timezones.includes(value);
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  timezone: z.string().refine(isValidTimezone, "Zona waktu tidak dikenal"),
  sleepTargetMinutes: z.coerce.number().int().min(60).max(1440),
  mealsPerDay: z.coerce.number().int().min(1).max(6),
  waterTargetMl: z.coerce.number().int().min(250).max(10000),
  locale: z.enum(LOCALES),
});

export type ProfileState =
  | { state: "unconfigured"; profile: Profile }
  | { state: "ready"; profile: Profile }
  | { state: "error"; profile: Profile };

/** Profil singleton (id = true). Tanpa DB, formulir tetap tampil dengan nilai default. */
export async function getProfile(): Promise<ProfileState> {
  const client = db();
  if (!client) return { state: "unconfigured", profile: DEFAULT_PROFILE };
  try {
    const rows = await client<
      Array<{
        display_name: string;
        timezone: string;
        sleep_target_minutes: number;
        meals_per_day: number;
        water_target_ml: number;
        locale: string;
      }>
    >`
      select p.display_name, p.timezone, p.sleep_target_minutes, p.meals_per_day, p.water_target_ml,
             coalesce(s.locale, 'id') as locale
      from profiles p
      left join app_settings s on s.id = true
      where p.id = true
    `;
    const row = rows[0];
    if (!row) return { state: "ready", profile: DEFAULT_PROFILE };
    return {
      state: "ready",
      profile: {
        displayName: row.display_name,
        timezone: row.timezone,
        sleepTargetMinutes: row.sleep_target_minutes,
        mealsPerDay: row.meals_per_day,
        waterTargetMl: row.water_target_ml,
        locale: row.locale,
      },
    };
  } catch {
    return { state: "error", profile: DEFAULT_PROFILE };
  }
}

export type SaveProfileResult =
  | { ok: true; profile: Profile }
  | { ok: false; kind: "unconfigured" | "invalid" | "error" };

export async function saveProfile(input: unknown): Promise<SaveProfileResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, kind: "invalid" };
  const client = db();
  if (!client) return { ok: false, kind: "unconfigured" };
  const p = parsed.data;
  try {
    await client`
      insert into profiles (id, display_name, timezone, sleep_target_minutes, meals_per_day, water_target_ml)
      values (true, ${p.displayName}, ${p.timezone}, ${p.sleepTargetMinutes}, ${p.mealsPerDay}, ${p.waterTargetMl})
      on conflict (id) do update set
        display_name = excluded.display_name,
        timezone = excluded.timezone,
        sleep_target_minutes = excluded.sleep_target_minutes,
        meals_per_day = excluded.meals_per_day,
        water_target_ml = excluded.water_target_ml
    `;
    await client`
      insert into app_settings (id, locale) values (true, ${p.locale})
      on conflict (id) do update set locale = excluded.locale
    `;
    return { ok: true, profile: p };
  } catch {
    return { ok: false, kind: "error" };
  }
}
