"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BookOpen, Check, GraduationCap, Layers, Play, Plus } from "lucide-react";
import {
  createCourseAction,
  setCourseStatusAction,
  addLessonAction,
  toggleLessonAction,
  logStudySessionAction,
  createFlashcardAction,
  reviewFlashcardAction,
} from "@/lib/study-actions";
import type { CourseRow, FlashcardRow } from "@/lib/study";

const STATUSES = ["planned", "active", "paused", "done"] as const;
const GRADES = [0, 1, 2, 3] as const;

export function StudyPanel({ courses, dueCards }: { courses: CourseRow[]; dueCards: FlashcardRow[] }) {
  const t = useTranslations("study");
  const d = useTranslations("daily");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});

  function run(promise: Promise<{ status: string; code?: string }>, after?: () => void) {
    startTransition(async () => {
      const result = await promise;
      if (result.status === "error") {
        setError(result.code === "db" ? d("dbErrorMsg") : d("invalidMsg"));
        return;
      }
      setError(null);
      after?.();
      router.refresh();
    });
  }

  return (
    <div className="study-wrap">
      <section className="study-section" aria-label={t("courses")}>
        <h2 className="study-h2"><GraduationCap size={17} aria-hidden="true" /> {t("courses")}</h2>
        {courses.length === 0 ? (
          <p className="muted study-empty">{d("emptyList")}</p>
        ) : (
          <div className="course-grid">
            {courses.map((course) => (
              <article key={course.id} className="course-card">
                <header className="course-head">
                  <h3 className="course-title">{course.title}</h3>
                  <span className="muted course-meta">
                    {course.provider ? `${course.provider} · ` : ""}
                    {course.totalMinutes}{d("minutesShort")} · {course.progress}%
                  </span>
                </header>
                <div className="progress" role="progressbar" aria-valuenow={course.progress} aria-valuemin={0} aria-valuemax={100}>
                  <span style={{ width: `${course.progress}%` }} />
                </div>
                <div className="course-status" role="group" aria-label={t("status")}>
                  {STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      className={`chip${course.status === status ? " chip-active" : ""}`}
                      disabled={pending}
                      onClick={() => run(setCourseStatusAction(course.id, status))}
                      aria-pressed={course.status === status}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                <ul className="lesson-list">
                  {course.lessons.map((lesson) => (
                    <li key={lesson.id} className="lesson-row">
                      <button
                        type="button"
                        className={`habit-check${lesson.done ? " habit-check-done" : ""}`}
                        disabled={pending}
                        onClick={() => run(toggleLessonAction(lesson.id, !lesson.done))}
                        aria-pressed={lesson.done}
                        aria-label={lesson.title}
                      >
                        {lesson.done ? <Check size={15} aria-hidden="true" /> : ""}
                      </button>
                      <span className="lesson-title">{lesson.title}</span>
                      {lesson.noteId ? (
                        <a className="panel-link" href={`/notes/${lesson.noteId}`}>{t("openNote")} →</a>
                      ) : null}
                      {lesson.minutes ? <span className="muted lesson-min">{lesson.minutes}{d("minutesShort")}</span> : null}
                    </li>
                  ))}
                </ul>

                <form
                  className="inline-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(addLessonAction(new FormData(e.currentTarget)), () => e.currentTarget.reset());
                  }}
                >
                  <input type="hidden" name="courseId" value={course.id} />
                  <input name="title" className="field inline-input" placeholder={t("lessonTitle")} aria-label={t("lessonTitle")} required maxLength={200} />
                  <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}>
                    <Plus size={14} aria-hidden="true" /> {t("addLesson")}
                  </button>
                </form>

                <form
                  className="inline-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(logStudySessionAction(new FormData(e.currentTarget)), () => e.currentTarget.reset());
                  }}
                >
                  <input type="hidden" name="courseId" value={course.id} />
                  <select name="lessonId" className="field inline-select" aria-label={t("lessonTitle")} defaultValue="">
                    <option value="">—</option>
                    {course.lessons.map((l) => (
                      <option key={l.id} value={l.id}>{l.title}</option>
                    ))}
                  </select>
                  <input name="minutes" type="number" min={1} max={1440} className="field inline-minutes" placeholder={d("minutesShort")} aria-label={t("sessionMinutes")} required />
                  <button type="submit" className="btn btn-primary inline-btn" disabled={pending}>
                    <Play size={13} aria-hidden="true" /> {t("logSession")}
                  </button>
                </form>
              </article>
            ))}
          </div>
        )}

        <form
          className="create-box study-create"
          onSubmit={(e) => {
            e.preventDefault();
            run(createCourseAction(new FormData(e.currentTarget)), () => e.currentTarget.reset());
          }}
        >
          <h3 className="create-title"><BookOpen size={15} aria-hidden="true" /> {t("newCourse")}</h3>
          <input name="title" className="field" placeholder={t("courseTitle")} aria-label={t("courseTitle")} required maxLength={200} />
          <div className="create-row">
            <input name="provider" className="field" placeholder={t("provider")} aria-label={t("provider")} maxLength={120} />
            <input name="url" className="field" placeholder={t("url")} aria-label={t("url")} maxLength={500} />
          </div>
          <button type="submit" className="btn btn-primary inline-btn" disabled={pending}>{d("create")}</button>
        </form>
      </section>

      <section className="study-section" aria-label={t("flashcards")}>
        <h2 className="study-h2"><Layers size={17} aria-hidden="true" /> {t("flashcards")} <span className="muted">({dueCards.length})</span></h2>

        <form
          className="create-box"
          onSubmit={(e) => {
            e.preventDefault();
            run(createFlashcardAction(new FormData(e.currentTarget)), () => e.currentTarget.reset());
          }}
        >
          <input name="front" className="field" placeholder={t("front")} aria-label={t("front")} required maxLength={2000} />
          <textarea name="back" className="field card-back-input" placeholder={t("back")} aria-label={t("back")} required maxLength={4000} rows={3} />
          <select name="courseId" className="field" defaultValue="" aria-label={t("courses")}>
            <option value="">—</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary inline-btn" disabled={pending}>{d("create")}</button>
        </form>

        {dueCards.length === 0 ? (
          <p className="muted study-empty">{t("noDueCards")}</p>
        ) : (
          <ul className="card-list">
            {dueCards.map((card) => {
              const isFlipped = Boolean(flipped[card.id]);
              return (
                <li key={card.id} className="flashcard">
                  <p className="card-front">{card.front}</p>
                  {isFlipped ? <p className="card-back">{card.back}</p> : null}
                  {card.courseTitle ? <p className="muted card-course">{card.courseTitle}</p> : null}
                  {!isFlipped ? (
                    <button type="button" className="btn btn-ghost inline-btn" onClick={() => setFlipped((prev) => ({ ...prev, [card.id]: true }))}>
                      {t("flip")}
                    </button>
                  ) : (
                    <div className="grade-row" role="group" aria-label={t("grade")}>
                      {GRADES.map((grade) => (
                        <button
                          key={grade}
                          type="button"
                          className="btn btn-ghost grade-btn"
                          disabled={pending}
                          onClick={() => run(reviewFlashcardAction(card.id, grade))}
                        >
                          {grade === 0 ? t("gradeAgain") : grade === 1 ? t("gradeHard") : grade === 2 ? t("gradeGood") : t("gradeEasy")}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {error ? <p className="daily-error" role="alert">{error}</p> : null}

      <style>{`
        .study-wrap { display: grid; gap: var(--space-8); }
        .study-section { display: grid; gap: var(--space-4); }
        .study-h2 { display: flex; align-items: center; gap: var(--space-2); font-size: 1.25rem; }
        .study-empty { font-size: var(--text-sm); }
        .course-grid { display: grid; gap: var(--space-4); }
        .course-card {
          display: grid; gap: var(--space-3);
          padding: var(--space-5, 20px);
          border: 1px solid var(--border); border-radius: var(--radius-card);
          background: var(--surface);
        }
        .course-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--space-2); }
        .course-title { font-size: 1.125rem; }
        .course-meta { font-size: var(--text-xs); }
        .progress { height: 6px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
        .progress span { display: block; height: 100%; background: var(--accent); border-radius: inherit; }
        .course-status { display: flex; flex-wrap: wrap; gap: var(--space-2); }
        .chip {
          display: inline-flex; align-items: center; min-height: 30px; padding: 0 var(--space-3);
          border: 1px solid var(--border); border-radius: 999px; background: transparent;
          color: var(--muted); font-size: var(--text-xs); cursor: pointer; font-family: var(--font-body);
        }
        .chip-active { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 55%, var(--border)); }
        .lesson-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .lesson-row { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-1) 0; font-size: var(--text-sm); }
        .lesson-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .lesson-min { font-size: var(--text-xs); }
        .habit-check {
          display: grid; place-items: center; width: 32px; height: 32px; flex: 0 0 32px;
          border-radius: 9px; border: 1px solid var(--border); background: var(--surface);
          color: var(--bg); cursor: pointer;
        }
        .habit-check-done { background: var(--success); border-color: var(--success); }
        .panel-link { font-size: var(--text-xs); color: var(--muted); text-decoration: none; }
        .panel-link:hover { color: var(--accent); }
        .inline-form { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; }
        .inline-input { flex: 1; min-width: 160px; min-height: 38px; }
        .inline-select { flex: 1; min-width: 140px; min-height: 38px; }
        .inline-minutes { width: 96px; min-height: 38px; }
        .inline-btn { min-height: 38px; font-size: var(--text-xs); }
        .create-box { display: grid; gap: var(--space-2); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); }
        .study-create { max-width: 640px; }
        .create-title { display: flex; align-items: center; gap: var(--space-2); font-size: 0.9375rem; }
        .create-row { display: grid; gap: var(--space-2); }
        .card-back-input { padding: var(--space-3); resize: vertical; }
        .card-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); }
        .flashcard { display: grid; gap: var(--space-2); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); }
        .card-front { font-size: var(--text-base); font-weight: 600; margin: 0; }
        .card-back { font-size: var(--text-sm); margin: 0; white-space: pre-wrap; }
        .card-course { font-size: var(--text-xs); margin: 0; }
        .grade-row { display: flex; flex-wrap: wrap; gap: var(--space-2); }
        .grade-btn { min-height: 38px; font-size: var(--text-xs); }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
        @media (min-width: 900px) {
          .course-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .create-row { grid-template-columns: 1fr 1fr; }
        }
      `}</style>
    </div>
  );
}
