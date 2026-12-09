"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { saveProfile, type SaveProfileResult } from "./profile";
import { LOCALE_COOKIE } from "../i18n/config";

export type ProfileFormState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "error"; kind: "unconfigured" | "invalid" | "error" };

export async function saveProfileAction(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const result: SaveProfileResult = await saveProfile({
    displayName: formData.get("displayName"),
    timezone: formData.get("timezone"),
    sleepTargetMinutes: formData.get("sleepTargetMinutes"),
    mealsPerDay: formData.get("mealsPerDay"),
    waterTargetMl: formData.get("waterTargetMl"),
    locale: formData.get("locale"),
  });
  if (!result.ok) return { status: "error", kind: result.kind };

  const store = await cookies();
  store.set(LOCALE_COOKIE, result.profile.locale, { path: "/", maxAge: 31536000, sameSite: "lax" });
  store.set("altair-timezone", result.profile.timezone, { path: "/", maxAge: 31536000, sameSite: "lax" });
  revalidatePath("/", "layout");
  return { status: "saved" };
}
