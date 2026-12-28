import { actionSummary, domainOf } from "./actions";
import { type Localize } from "./localize";
import { type Clock, clockTime } from "./time";
import { type Schedule } from "./types";

type NamedAction = Pick<Schedule, "name" | "run_at" | "service" | "data">;

function defaultNameAction({ service, data }: NamedAction): string {
  const { hvac_mode: mode, temperature } = data;
  if (domainOf(service) !== "climate" || typeof mode !== "string") {
    return (service.split(".")[1] ?? service).replace(/_/g, " ");
  }
  if (mode === "off") {
    return "turn off";
  }
  const verb = mode.replace(/_/g, " ");
  return typeof temperature === "number" ? `${verb} to ${temperature}°` : verb;
}

const hasDefaultName = (schedule: NamedAction, timeZone: string): boolean =>
  schedule.name.endsWith(
    `: ${defaultNameAction(schedule)} at ${clockTime(new Date(schedule.run_at), timeZone)}`
  );

export function scheduleText(
  schedule: NamedAction,
  target: string | undefined,
  { timeZone, language }: Clock,
  localize: Localize
): { title: string; detail: string } {
  const action = actionSummary(schedule, localize, language);
  const title = hasDefaultName(schedule, timeZone) ? (target ?? schedule.service) : schedule.name;
  const detail = [action, target].filter((fact) => fact && fact !== title).join(" · ");
  return { title, detail };
}
