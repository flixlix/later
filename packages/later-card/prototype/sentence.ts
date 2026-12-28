import {
  choicesFor,
  type Choice,
  dateIn,
  DEVICES,
  nameOf,
  nextDay,
  suggestedTemperature,
  TIME_ZONE,
  timeOf,
} from "./devices";
import { clockTime, dayKey } from "../src/time";

export type Reading = {
  entity?: string;
  choice?: Choice;
  temperature?: number;
  date?: string;
  time?: string;
};

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const WORDS: Record<string, string[]> = {
  off: ["off"],
  heat: ["heat", "on"],
  cool: ["cool"],
  heat_cool: ["auto"],
  dry: ["dry"],
  fan_only: ["fan"],
  on: ["on"],
  open: ["open"],
  closed: ["close", "closed", "shut"],
};

const readEntity = (words: string[]): string | undefined =>
  Object.keys(DEVICES).find((entity) =>
    nameOf(entity)
      .toLowerCase()
      .split(" ")
      .every((part) => words.includes(part))
  ) ??
  Object.keys(DEVICES).find((entity) =>
    nameOf(entity)
      .toLowerCase()
      .split(" ")
      .some((part) => words.includes(part))
  );

const isDay = (word: string, name: string) =>
  word === name || (word.startsWith(name) && word.endsWith("day"));

const readDay = (words: string[]): number | undefined => {
  if (words.includes("tomorrow")) {
    return 1;
  }
  if (words.includes("today") || words.includes("tonight")) {
    return 0;
  }
  const weekday = WEEKDAYS.findIndex((name) => words.some((word) => isDay(word, name)));
  return weekday < 0 ? undefined : (weekday - new Date().getDay() + 7) % 7 || 7;
};

const readDelay = (text: string): Partial<Reading> | undefined => {
  const match = /\bin (\d+) ?(m|min|minutes?|h|hours?)\b/.exec(text);
  if (!match) {
    return undefined;
  }
  const minutes = Number(match[1]) * (match[2]?.startsWith("h") ? 60 : 1);
  const moment = new Date(Date.now() + minutes * 60_000);
  return { date: dayKey(moment, TIME_ZONE), time: clockTime(moment, TIME_ZONE) };
};

const readClock = (text: string): string | undefined => {
  const match = /\b(\d{1,2})(?:[:.](\d{2}))? ?(am|pm|a\.m\.|p\.m\.)?(?=\s|$)/.exec(text);
  const hour = Number(match?.[1] ?? 24);
  const minute = Number(match?.[2] ?? 0);
  if (!match || hour > 23 || minute > 59) {
    return undefined;
  }
  const half = match[3]?.[0];
  const shift = half === "p" && hour < 12 ? 12 : half === "a" && hour === 12 ? -12 : 0;
  return timeOf(hour + shift, minute);
};

const readWhen = (text: string, words: string[]): Partial<Reading> => {
  const delay = readDelay(text);
  if (delay) {
    return delay;
  }
  const time = readClock(text);
  const day = readDay(words) ?? (time ? nextDay(time) : undefined);
  return { time, date: day === undefined ? undefined : dateIn(day) };
};

export function readSentence(sentence: string): Reading {
  const lower = sentence.toLowerCase();
  const degrees = /\b(?:to )?(\d{1,2}(?:\.\d)?) ?(?:°|degrees?|deg)|\bto (\d{1,2}(?:\.\d)?)\b/.exec(
    lower
  );
  const text = degrees ? lower.replace(degrees[0], " ") : lower;
  const words = text.split(/[^a-z0-9]+/).filter(Boolean);
  const entity = readEntity(words);
  const choices = entity ? choicesFor(entity) : [];
  const named = new Set(entity ? nameOf(entity).toLowerCase().split(" ") : []);
  const verbs = new Set(words.filter((word) => !named.has(word)));
  const choice =
    choices.find((option) => WORDS[option.key]?.some((word) => verbs.has(word))) ??
    (degrees ? choices.find((option) => option.hasTemperature) : undefined);
  return {
    entity,
    choice,
    temperature: degrees
      ? Number(degrees[1] ?? degrees[2])
      : entity
        ? suggestedTemperature(entity)
        : undefined,
    ...readWhen(text, words),
  };
}

export function nextWords(reading: Reading): string[] {
  if (!reading.entity) {
    return Object.keys(DEVICES).map(nameOf);
  }
  if (!reading.choice) {
    return choicesFor(reading.entity).map((option) => WORDS[option.key]?.at(-1) ?? option.label);
  }
  if (!reading.time) {
    return reading.date
      ? ["5:00", "6:00", "7:00", "8:00", "18:00", "20:00", "22:00"]
      : ["tomorrow", "today", "in 30 min", "in 1 hour", "in 2 hours"];
  }
  return [];
}
