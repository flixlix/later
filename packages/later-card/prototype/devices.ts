import {
  mdiAutorenew,
  mdiFan,
  mdiFire,
  mdiPower,
  mdiSnowflake,
  mdiWaterPercent,
  mdiArrowUp,
  mdiArrowDown,
} from "@mdi/js";
import { type StateFixture } from "@later/shared/testing/fake-hass";
import { zonedMoment, clockTime, dayKey, hasPassed } from "../src/time";
import { type AddRequest, type Schedule } from "../src/types";

export const DEVICES: Record<string, StateFixture> = {
  "climate.heating": {
    state: "off",
    attributes: {
      friendly_name: "Heating",
      hvac_modes: ["off", "heat"],
      min_temp: 5,
      max_temp: 30,
      target_temp_step: 0.5,
      temperature: 21,
      current_temperature: 18.5,
    },
  },
  "climate.office_ac": {
    state: "off",
    attributes: {
      friendly_name: "Office AC",
      hvac_modes: ["off", "cool", "heat", "fan_only", "dry", "heat_cool"],
      min_temp: 16,
      max_temp: 30,
      target_temp_step: 0.5,
      temperature: 23,
      current_temperature: 19.5,
    },
  },
  "switch.water_heater": { state: "on", attributes: { friendly_name: "Water heater" } },
  "light.desk_lamp": { state: "on", attributes: { friendly_name: "Desk lamp" } },
  "cover.garage_door": { state: "closed", attributes: { friendly_name: "Garage door" } },
  "light.bedroom": { state: "off", attributes: { friendly_name: "Bedroom" } },
  "light.living_room": { state: "on", attributes: { friendly_name: "Living room" } },
  "switch.coffee_machine": { state: "off", attributes: { friendly_name: "Coffee machine" } },
  "fan.bathroom": { state: "off", attributes: { friendly_name: "Bathroom fan" } },
};

export const DOMAINS = ["climate", "cover", "fan", "input_boolean", "light", "switch"];

export const home: { states: Record<string, StateFixture> } = { states: DEVICES };

export const SERVICES: Record<string, string[]> = {
  climate: ["turn_on", "turn_off", "toggle", "set_temperature", "set_hvac_mode"],
  switch: ["turn_on", "turn_off", "toggle"],
  light: ["turn_on", "turn_off", "toggle"],
  cover: ["open_cover", "close_cover", "toggle"],
  fan: ["turn_on", "turn_off", "toggle"],
};

export const LAST_ACTIVE: Record<string, { mode: string; temperature: number }> = {
  "climate.heating": { mode: "heat", temperature: 21 },
  "climate.office_ac": { mode: "heat", temperature: 22.5 },
};

export type Choice = { key: string; label: string; icon: string; hasTemperature: boolean };

const choice = (key: string, label: string, icon: string, hasTemperature = false): Choice => ({
  key,
  label,
  icon,
  hasTemperature,
});

const OFF = choice("off", "Off", mdiPower);

const MODES: Record<string, Choice> = {
  off: OFF,
  heat: choice("heat", "Heat", mdiFire, true),
  cool: choice("cool", "Cool", mdiSnowflake, true),
  heat_cool: choice("heat_cool", "Auto", mdiAutorenew, true),
  dry: choice("dry", "Dry", mdiWaterPercent),
  fan_only: choice("fan_only", "Fan", mdiFan),
};

const attribute = (entity: string, key: string): unknown => home.states[entity]?.attributes?.[key];

export const numberOf = (entity: string, key: string, fallback: number): number => {
  const value = attribute(entity, key);
  return typeof value === "number" ? value : fallback;
};

export const nameOf = (entity: string): string => {
  const name = attribute(entity, "friendly_name");
  return typeof name === "string" ? name : entity;
};

export const domainOf = (entity: string): string => entity.split(".")[0] ?? "";

export function choicesFor(entity: string): Choice[] {
  if (domainOf(entity) === "climate") {
    const modes = attribute(entity, "hvac_modes");
    const names = Array.isArray(modes) ? modes.map(String) : [];
    const last = LAST_ACTIVE[entity]?.mode;
    const rank = (name: string) => (name === last ? 0 : name === "off" ? 1 : 2);
    return names
      .toSorted((a, b) => rank(a) - rank(b))
      .map((name) => MODES[name])
      .filter((mode) => mode !== undefined);
  }
  if (domainOf(entity) === "cover") {
    return [choice("open", "Open", mdiArrowUp), choice("closed", "Close", mdiArrowDown)];
  }
  return [choice("on", "On", mdiPower), OFF];
}

const stateAfter = (schedule: Schedule): string => {
  const mode = schedule.data.hvac_mode;
  if (typeof mode === "string") {
    return mode;
  }
  const states: Record<string, string> = {
    turn_on: "on",
    turn_off: "off",
    open_cover: "open",
    close_cover: "closed",
  };
  return states[schedule.service.split(".")[1] ?? ""] ?? "off";
};

export function suggestedChoice(entity: string, schedules: Schedule[]): Choice {
  const last = schedules.findLast((schedule) => schedule.entity_id === entity);
  const state = last ? stateAfter(last) : (home.states[entity]?.state ?? "off");
  const choices = choicesFor(entity);
  const rest = new Set(["off", "closed"]);
  const wanted = rest.has(state)
    ? choices.find((option) => !rest.has(option.key))
    : choices.find((option) => rest.has(option.key));
  return wanted ?? OFF;
}

export const suggestedTemperature = (entity: string): number =>
  LAST_ACTIVE[entity]?.temperature ?? numberOf(entity, "temperature", 21);

export type Plan = {
  entity: string;
  choice: Choice;
  temperature: number;
  date: string;
  time: string;
};

export const planSummary = (plan: Pick<Plan, "choice" | "temperature">): string =>
  plan.choice.hasTemperature ? `${plan.choice.label} to ${plan.temperature}°` : plan.choice.label;

const actionOf = ({ entity, choice: { key, hasTemperature }, temperature }: Plan): AddRequest => {
  if (key === "off") {
    return { action: "turn_off" };
  }
  if (key === "on") {
    return { action: "turn_on" };
  }
  if (domainOf(entity) === "cover") {
    return { service: key === "open" ? "cover.open_cover" : "cover.close_cover" };
  }
  return hasTemperature
    ? { service: "climate.set_temperature", data: { hvac_mode: key, temperature } }
    : { service: "climate.set_hvac_mode", data: { hvac_mode: key } };
};

export const requestOf = (plan: Plan): AddRequest => ({
  entity_id: plan.entity,
  ...actionOf(plan),
  at: `${plan.date} ${plan.time}`,
});

export const scheduleSummary = (schedule: Schedule): string => {
  const key = stateAfter(schedule);
  const { temperature } = schedule.data;
  const label =
    MODES[key]?.label ??
    choicesFor(schedule.entity_id ?? "").find((option) => option.key === key)?.label ??
    schedule.service;
  return typeof temperature === "number" ? `${label} to ${temperature}°` : label;
};

export const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const CLOCK = { timeZone: TIME_ZONE, language: "en-GB", hour12: false };

const DAY = 24 * 60 * 60_000;

export const dateIn = (days: number): string =>
  dayKey(new Date(Date.now() + days * DAY), TIME_ZONE);

export const dayLabel = (days: number): string => {
  if (days < 2) {
    return days === 0 ? "Today" : "Tomorrow";
  }
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
  }).format(new Date(Date.now() + days * DAY));
};

export const momentOf = (date: string, time: string): Date =>
  zonedMoment(date, time, TIME_ZONE) ?? new Date();

export const isPast = (date: string, time: string): boolean =>
  hasPassed(momentOf(date, time), new Date());

export const nextDay = (time: string): number => (isPast(dateIn(0), time) ? 1 : 0);

export const nowTime = (): string => clockTime(new Date(), TIME_ZONE);

export const timeOf = (hour: number, minute: number): string =>
  `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
