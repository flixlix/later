import { REPEATS, type Schedule } from "./types";

export const GROUPS = [null, ...REPEATS] as const;

export const groupKey = (repeat: Schedule["repeat"]): string => repeat ?? "once";

/** `next` with the schedules of `shown` it no longer has kept where they were. */
export function keepDeparted(shown: Schedule[], next: Schedule[]): Schedule[] {
  const pending = new Set(next.map((schedule) => schedule.id));
  return shown.reduce<Schedule[]>(
    (list, schedule, index) => {
      if (pending.has(schedule.id)) {
        return list;
      }
      const before = shown[index - 1]?.id;
      const position = list.findIndex((candidate) => candidate.id === before) + 1;
      return [...list.slice(0, position), schedule, ...list.slice(position)];
    },
    [...next]
  );
}

/** The ids of what a list of `schedules` shows: its rows and, once one repeats, its headings. */
export function partsOf(schedules: Schedule[]): Set<string> {
  const headings = schedules.some((schedule) => schedule.repeat)
    ? schedules.map((schedule) => groupKey(schedule.repeat))
    : [];
  return new Set([...headings, ...schedules.map((schedule) => schedule.id)]);
}
