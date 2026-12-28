import { type Choice, choiceOf } from "./actions";
import { addDays, clockTime, dayKey, hasPassed, zonedMoment } from "./time";
import { type AddRequest, type Repeat, type Schedule } from "./types";

/** What the create form holds. */
export type Draft = {
  entity?: string;
  choice?: Choice;
  temperature?: number;
  service?: string;
  data?: Record<string, unknown>;
  date?: string;
  time: string;
  repeat?: Repeat;
  name?: string;
};

export function draftDay(draft: Draft, now: Date, timeZone: string): string {
  if (draft.date) {
    return draft.date;
  }
  const today = dayKey(now, timeZone);
  const moment = zonedMoment(today, draft.time, timeZone);
  return moment && hasPassed(moment, now) ? addDays(today, 1) : today;
}

export const dueMoment = (draft: Draft, now: Date, timeZone: string): Date | undefined =>
  zonedMoment(draftDay(draft, now, timeZone), draft.time, timeZone);

export function draftAction(draft: Draft): Pick<Schedule, "service" | "data"> | string {
  if (draft.service !== undefined) {
    return draft.service.includes(".")
      ? { service: draft.service, data: draft.data ?? {} }
      : "error.pick_service";
  }
  if (!draft.entity) {
    return "error.pick_entity";
  }
  const { choice, temperature } = draft;
  if (!choice) {
    return "error.pick_action";
  }
  return choice.takesTemperature && temperature !== undefined
    ? { service: "climate.set_temperature", data: { ...choice.data, temperature } }
    : { service: choice.service, data: choice.data };
}

export function addRequest(draft: Draft, now: Date, timeZone: string): AddRequest | string {
  const action = draftAction(draft);
  if (typeof action === "string") {
    return action;
  }
  const moment = dueMoment(draft, now, timeZone);
  if (!moment) {
    return "error.pick_date_time";
  }
  if (hasPassed(moment, now)) {
    return "error.in_the_past";
  }
  const name = draft.name?.trim();
  return {
    ...(draft.entity ? { entity_id: draft.entity } : {}),
    ...action,
    at: `${draftDay(draft, now, timeZone)} ${draft.time}`,
    ...(draft.repeat ? { repeat: draft.repeat } : {}),
    ...(name ? { name } : {}),
  };
}

/** The draft that edits `schedule`: its target, action, due date and time, repeat and name. */
export function draftOf(schedule: Schedule, choices: Choice[], timeZone: string): Draft {
  const runAt = new Date(schedule.run_at);
  return {
    entity: schedule.entity_id ?? undefined,
    ...(choiceOf(schedule, choices) ?? { service: schedule.service, data: schedule.data }),
    date: dayKey(runAt, timeZone),
    time: clockTime(runAt, timeZone),
    repeat: schedule.repeat ?? undefined,
    name: schedule.name,
  };
}
