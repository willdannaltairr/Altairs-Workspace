"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { getTodayDate } from "./daily";
import { z } from "zod";

export type StudyActionResult =
  | { status: "ok"; id?: string }
  | { status: "error"; code: "db" | "invalid" };

const ok: StudyActionResult = { status: "ok" };
const dbError: StudyActionResult = { status: "error", code: "db" };
const invalid: StudyActionResult = { status: "error", code: "invalid" };
const uuidSchema = z.uuid();

function revalidateStudy() {
  revalidatePath("/study");
}

async function recomputeProgress(courseId: string) {
  const client = db();
  if (!client) return;
  await client`
    update courses c set progress = coalesce((
      select case when count(*) = 0 then 0
             else round(100.0 * count(*) filter (where done_at is not null) / count(*))::int end
      from lessons l where l.course_id = ${courseId}::uuid
    ), 0)
    where c.id = ${courseId}::uuid
  `;
}

export async function createCourseAction(formData: FormData): Promise<StudyActionResult> {
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  if (!title) return invalid;
  const provider = String(formData.get("provider") ?? "").trim().slice(0, 120) || null;
  const url = String(formData.get("url") ?? "").trim().slice(0, 500) || null;
  const client = db();
  if (!client) return dbError;
  try {
    const rows = await client<Array<{ id: string }>>`
      insert into courses (title, provider, url, status, started_at)
      values (${title}, ${provider}, ${url}, 'active', current_date)
      returning id::text as id
    `;
    revalidateStudy();
    return { status: "ok", id: rows[0].id };
  } catch {
    return dbError;
  }
}

export async function setCourseStatusAction(courseId: string, status: string): Promise<StudyActionResult> {
  if (!uuidSchema.safeParse(courseId).success) return invalid;
  if (!["planned", "active", "done", "paused"].includes(status)) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      update courses
      set status = ${status},
          completed_at = case when ${status} = 'done' then current_date else completed_at end
      where id = ${courseId}::uuid
    `;
    revalidateStudy();
    return ok;
  } catch {
    return dbError;
  }
}

export async function addLessonAction(formData: FormData): Promise<StudyActionResult> {
  const courseId = String(formData.get("courseId") ?? "");
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  if (!uuidSchema.safeParse(courseId).success || !title) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`insert into lessons (course_id, title) values (${courseId}::uuid, ${title})`;
    await recomputeProgress(courseId);
    revalidateStudy();
    return ok;
  } catch {
    return dbError;
  }
}

export async function toggleLessonAction(lessonId: string, done: boolean): Promise<StudyActionResult> {
  if (!uuidSchema.safeParse(lessonId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const rows = await client<Array<{ course_id: string }>>`
      update lessons set done_at = ${done ? new Date().toISOString() : null}
      where id = ${lessonId}::uuid
      returning course_id::text as course_id
    `;
    if (rows[0]) await recomputeProgress(rows[0].course_id);
    revalidateStudy();
    return ok;
  } catch {
    return dbError;
  }
}

export async function logStudySessionAction(formData: FormData): Promise<StudyActionResult> {
  const courseId = String(formData.get("courseId") ?? "");
  const lessonRaw = String(formData.get("lessonId") ?? "").trim();
  const minutes = Number.parseInt(String(formData.get("minutes") ?? ""), 10);
  if (!uuidSchema.safeParse(courseId).success || Number.isNaN(minutes) || minutes < 1 || minutes > 1440) return invalid;
  const lessonId = uuidSchema.safeParse(lessonRaw).success ? lessonRaw : null;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into study_sessions (course_id, lesson_id, minutes, started_at)
      values (${courseId}::uuid, ${lessonId}::uuid, ${minutes}, now())
    `;
    if (lessonId) {
      await client`update lessons set minutes = coalesce(minutes, 0) + ${minutes} where id = ${lessonId}::uuid`;
    }
    const date = await getTodayDate();
    await client`select award_xp('study', ${courseId}, 10, ${date}::date)`;
    revalidateStudy();
    return ok;
  } catch {
    return dbError;
  }
}

export async function createFlashcardAction(formData: FormData): Promise<StudyActionResult> {
  const front = String(formData.get("front") ?? "").trim().slice(0, 2000);
  const back = String(formData.get("back") ?? "").trim().slice(0, 4000);
  const courseRaw = String(formData.get("courseId") ?? "").trim();
  if (!front || !back) return invalid;
  const courseId = uuidSchema.safeParse(courseRaw).success ? courseRaw : null;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into flashcards (course_id, front, back) values (${courseId}::uuid, ${front}, ${back})
    `;
    revalidateStudy();
    return ok;
  } catch {
    return dbError;
  }
}

/** SM-2 sederhana: grade 0=lagi, 1=sulit, 2=ok, 3=mudah. */
export async function reviewFlashcardAction(cardId: string, grade: number): Promise<StudyActionResult> {
  if (!uuidSchema.safeParse(cardId).success || ![0, 1, 2, 3].includes(grade)) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const rows = await client<Array<{ ease: number; interval_days: number; repetitions: number }>>`
      select ease, interval_days, repetitions from flashcards where id = ${cardId}::uuid
    `;
    const card = rows[0];
    if (!card) return invalid;
    let ease = Number(card.ease);
    let repetitions = card.repetitions;
    let interval: number;
    if (grade === 0) {
      repetitions = 0;
      interval = 0;
      ease = Math.max(1.3, ease - 0.2);
    } else {
      if (repetitions === 0) interval = 1;
      else if (repetitions === 1) interval = grade === 3 ? 4 : 3;
      else interval = Math.round((card.interval_days || 1) * ease * (grade === 1 ? 0.8 : grade === 3 ? 1.3 : 1));
      repetitions += 1;
      if (grade === 1) ease = Math.max(1.3, ease - 0.15);
      if (grade === 3) ease = Math.min(2.8, ease + 0.1);
    }
    const date = await getTodayDate();
    await client`
      update flashcards
      set ease = ${ease}, interval_days = ${interval}, repetitions = ${repetitions},
          due_date = ${date}::date + ${interval}::int
      where id = ${cardId}::uuid
    `;
    revalidateStudy();
    return ok;
  } catch {
    return dbError;
  }
}
