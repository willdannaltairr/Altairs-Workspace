/**
 * Konstanta dan tipe Fase 2 yang aman diimpor komponen klien.
 * Modul ini tidak boleh mengimpor db/driver apa pun.
 */
export const DOMAINS = ["career", "body", "mind", "spirit", "wealth", "relationship", "craft"] as const;
export type Domain = (typeof DOMAINS)[number];

export type DailyResult<T> =
  | { state: "unconfigured" }
  | { state: "error"; message: string }
  | { state: "ready"; data: T };

export type HabitRow = {
  id: string;
  name: string;
  kind: string;
  metric: string;
  targetValue: number;
  unit: string | null;
  domain: string;
  done: boolean;
  value: number;
  streak: number;
};

export type TaskRow = {
  id: string;
  title: string;
  status: string;
  priority: string;
  domain: string;
  dueDate: string | null;
  estimateMinutes: number | null;
  energy: number | null;
  overdue: boolean;
};

export type RoutineRow = {
  id: string;
  name: string;
  cadence: string;
  rrule: string | null;
  timeOfDay: string | null;
  durationMinutes: number | null;
  items: string[];
  doneToday: boolean;
  dueToday: boolean;
  createdAt: string;
};

export type ConstraintRow = {
  id: string;
  name: string;
  kind: string;
  metric: string;
  limitValue: number;
  period: string;
  hard: boolean;
  todayValue: number | null;
  todayMet: boolean | null;
  metDays7: number;
  loggedDays7: number;
};

export type JournalRow = {
  date: string;
  mood: number | null;
  energy: number | null;
  gratitude: string | null;
  win: string | null;
  lesson: string | null;
  tomorrow: string | null;
  freeText: string | null;
  scores: Record<string, number>;
};

export type RewardRow = { id: string; name: string; description: string | null; unlockLevel: number; claimedToday: boolean };

export type CalendarDay = {
  date: string;
  tasks: Array<{ id: string; title: string; priority: string }>;
  events: Array<{ id: string; title: string }>;
  routines: Array<{ id: string; name: string }>;
  hasJournal: boolean;
};
