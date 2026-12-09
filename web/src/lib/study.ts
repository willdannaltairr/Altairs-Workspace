import { db } from "./db";
import type { DailyResult } from "./daily-types";

export type LessonRow = {
  id: string;
  title: string;
  noteId: string | null;
  done: boolean;
  minutes: number | null;
};

export type CourseRow = {
  id: string;
  title: string;
  provider: string | null;
  url: string | null;
  status: string;
  progress: number;
  noteId: string | null;
  lessons: LessonRow[];
  totalMinutes: number;
};

export type FlashcardRow = {
  id: string;
  front: string;
  back: string;
  dueDate: string;
  repetitions: number;
  intervalDays: number;
  courseTitle: string | null;
};

function failure<T>(error: unknown): DailyResult<T> {
  return { state: "error", message: error instanceof Error ? error.message : String(error) };
}

export async function getCourses(): Promise<DailyResult<CourseRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const courses = await client<
      Array<{ id: string; title: string; provider: string | null; url: string | null; status: string; progress: number; note_id: string | null }>
    >`
      select id::text as id, title, provider, url, status, progress, note_id::text as note_id
      from courses order by status = 'active' desc, created_at desc
    `;
    const data: CourseRow[] = [];
    for (const course of courses) {
      const lessons = await client<Array<{ id: string; title: string; note_id: string | null; done: boolean; minutes: number | null }>>`
        select l.id::text as id, l.title, l.note_id::text as note_id,
               l.done_at is not null as done, l.minutes
        from lessons l where l.course_id = ${course.id}::uuid
        order by l.sort_order, l.created_at
      `;
      const minutesRows = await client<Array<{ total: number }>>`
        select coalesce(sum(minutes), 0)::int as total from study_sessions where course_id = ${course.id}::uuid
      `;
      data.push({
        id: course.id, title: course.title, provider: course.provider, url: course.url,
        status: course.status, progress: course.progress, noteId: course.note_id,
        lessons: lessons.map((l) => ({ id: l.id, title: l.title, noteId: l.note_id, done: l.done, minutes: l.minutes })),
        totalMinutes: minutesRows[0]?.total ?? 0,
      });
    }
    return { state: "ready", data };
  } catch (error) {
    return failure(error);
  }
}

export async function getDueFlashcards(date: string): Promise<DailyResult<FlashcardRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<
      Array<{ id: string; front: string; back: string; due_date: string; repetitions: number; interval_days: number; course_title: string | null }>
    >`
      select f.id::text as id, f.front, f.back, f.due_date::text as due_date,
             f.repetitions, f.interval_days, c.title as course_title
      from flashcards f
      left join courses c on c.id = f.course_id
      where f.due_date <= ${date}::date
      order by f.due_date, f.created_at
      limit 50
    `;
    return {
      state: "ready",
      data: rows.map((r) => ({
        id: r.id, front: r.front, back: r.back, dueDate: r.due_date,
        repetitions: r.repetitions, intervalDays: r.interval_days, courseTitle: r.course_title,
      })),
    };
  } catch (error) {
    return failure(error);
  }
}
