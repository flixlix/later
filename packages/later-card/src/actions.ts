import {
  mdiArrowDown,
  mdiArrowUp,
  mdiAutorenew,
  mdiFan,
  mdiFanOff,
  mdiFire,
  mdiLightbulbOffOutline,
  mdiLightbulbOn,
  mdiPlay,
  mdiPower,
  mdiPowerPlug,
  mdiPowerPlugOff,
  mdiSnowflake,
  mdiThermostatAuto,
  mdiToggleSwitch,
  mdiToggleSwitchOffOutline,
  mdiWaterPercent,
} from "@mdi/js";
import { type HassEntity } from "home-assistant-js-websocket";
import { type Localize } from "./localize";
import { type LastActive, type Schedule, SHORTCUTS } from "./types";

export type Choice = {
  key: string;
  label: string;
  icon: string;
  service: string;
  data: Record<string, unknown>;
  takesTemperature: boolean;
};

type Services = Record<string, Record<string, unknown>>;

const ON_OFF_ICONS: Record<string, [on: string, off: string]> = {
  fan: [mdiFan, mdiFanOff],
  light: [mdiLightbulbOn, mdiLightbulbOffOutline],
  switch: [mdiPowerPlug, mdiPowerPlugOff],
};

const MODE_ICONS: Record<string, string> = {
  heat: mdiFire,
  cool: mdiSnowflake,
  heat_cool: mdiAutorenew,
  auto: mdiThermostatAuto,
  dry: mdiWaterPercent,
  fan_only: mdiFan,
  off: mdiPower,
};

const WITHOUT_TEMPERATURE = new Set(["off", "fan_only", "dry"]);
const RUNNABLE = new Set(["script", "scene"]);
const RESTING_CHOICES = new Set(["off", "close"]);
const RESTING_STATES = new Set(["off", "closed", "unavailable", "unknown"]);
const TARGET_TEMPERATURE = 1;

export const domainOf = (entityId: string): string => entityId.split(".")[0] ?? "";

const has = (services: Services, domain: string, ...names: string[]): boolean =>
  names.every((name) => name in (services[domain] ?? {}));

const simple = (key: string, icon: string, service: string): Choice => ({
  key,
  label: `action.${key}`,
  icon,
  service,
  data: {},
  takesTemperature: false,
});

const modeChoice = (mode: string, takesTemperature: boolean): Choice => ({
  key: mode,
  label: mode === "off" ? "action.off" : `mode.${mode}`,
  icon: MODE_ICONS[mode] ?? mdiPower,
  service: "climate.set_hvac_mode",
  data: { hvac_mode: mode },
  takesTemperature,
});

const climateModes = (entity: HassEntity | undefined): string[] => {
  const modes: unknown = entity?.attributes.hvac_modes;
  return Array.isArray(modes) ? modes.map(String).filter((mode) => mode in MODE_ICONS) : [];
};

function climateChoices(entity: HassEntity, last: LastActive | undefined): Choice[] {
  const lastMode = RESTING_STATES.has(entity.state) ? last?.hvac_mode : entity.state;
  const order = [lastMode, "off", "heat"];
  const rank = (mode: string) => {
    const index = order.indexOf(mode);
    return index < 0 ? order.length : index;
  };
  const target = (Number(entity.attributes.supported_features) & TARGET_TEMPERATURE) !== 0;
  const heatCoolNeedsRange = "target_temp_low" in entity.attributes;
  const modes = climateModes(entity);
  modes.sort((a, b) => rank(a) - rank(b));
  return modes.map((mode) =>
    modeChoice(
      mode,
      target && !WITHOUT_TEMPERATURE.has(mode) && !(mode === "heat_cool" && heatCoolNeedsRange)
    )
  );
}

export function choicesFor(
  entityId: string | undefined,
  entity: HassEntity | undefined,
  services: Services,
  last?: LastActive
): Choice[] {
  if (!entityId) {
    return [];
  }
  const domain = domainOf(entityId);
  if (domain === "climate" && entity && climateModes(entity).length > 0) {
    return climateChoices(entity, last);
  }
  if (RUNNABLE.has(domain) && has(services, domain, "turn_on")) {
    return [simple("run", mdiPlay, `${domain}.turn_on`)];
  }
  if (has(services, domain, "open_cover", "close_cover")) {
    return [
      simple("open", mdiArrowUp, `${domain}.open_cover`),
      simple("close", mdiArrowDown, `${domain}.close_cover`),
    ];
  }
  if (has(services, domain, "turn_on", "turn_off")) {
    const [on, off] = ON_OFF_ICONS[domain] ?? [mdiToggleSwitch, mdiToggleSwitchOffOutline];
    return [simple("on", on, `${domain}.turn_on`), simple("off", off, `${domain}.turn_off`)];
  }
  return [];
}

export const schedulableDomains = (services: Services): string[] =>
  Object.keys(services).filter(
    (domain) => choicesFor(`${domain}.any`, undefined, services).length > 0
  );

export function choiceOf(
  schedule: Pick<Schedule, "service" | "data">,
  choices: Choice[]
): { choice: Choice; temperature?: number } | undefined {
  const { hvac_mode: mode, temperature, ...rest } = schedule.data;
  if (Object.keys(rest).length > 0) {
    return undefined;
  }
  if (schedule.service === "climate.set_temperature") {
    const choice = choices.find((candidate) => candidate.key === mode);
    return choice?.takesTemperature && typeof temperature === "number"
      ? { choice, temperature }
      : undefined;
  }
  if (temperature !== undefined) {
    return undefined;
  }
  const choice = choices.find(
    (candidate) =>
      candidate.data.hvac_mode === mode &&
      (candidate.service === schedule.service ||
        (candidate.key === "off" && schedule.service === "climate.turn_off"))
  );
  return choice && { choice };
}

export function suggestedChoice(
  choices: Choice[],
  entity: HassEntity | undefined,
  planned?: Schedule
): Choice | undefined {
  const next = planned && choiceOf(planned, choices)?.choice;
  const rests = next
    ? RESTING_CHOICES.has(next.key)
    : RESTING_STATES.has(entity?.state ?? "unknown");
  return choices.find((choice) => RESTING_CHOICES.has(choice.key) !== rests) ?? choices[0];
}

export type TemperatureRange = { min: number; max: number; step: number };

const numberOr = (value: unknown, fallback: number): number =>
  typeof value === "number" ? value : fallback;

export const temperatureRange = (entity: HassEntity | undefined): TemperatureRange => ({
  min: numberOr(entity?.attributes.min_temp, 7),
  max: numberOr(entity?.attributes.max_temp, 35),
  step: numberOr(entity?.attributes.target_temp_step, 0.5),
});

export function suggestedTemperature(entity: HassEntity | undefined, last?: LastActive): number {
  const { min, max } = temperatureRange(entity);
  const current: unknown = entity?.attributes.temperature;
  const remembered = RESTING_STATES.has(entity?.state ?? "unknown") ? last?.temperature : undefined;
  return numberOr(remembered, numberOr(current, Math.round((min + max) / 2)));
}

export function nudgedTemperature(
  temperature: number,
  direction: 1 | -1,
  { min, max, step }: TemperatureRange
): number {
  const next = Number((temperature + direction * step).toFixed(2));
  return Math.min(max, Math.max(min, next));
}

export const temperatureLabel = (temperature: number, language: string, step = 1): string =>
  `${new Intl.NumberFormat(language, {
    minimumFractionDigits: step % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  }).format(temperature)}°`;

const SERVICE_LABELS: Record<string, string> = {
  "cover.open_cover": "action.open",
  "cover.close_cover": "action.close",
  "script.turn_on": "action.run",
  "scene.turn_on": "action.run",
};

export function actionSummary(
  { service, data }: Pick<Schedule, "service" | "data">,
  localize: Localize,
  language: string
): string {
  const { hvac_mode: mode, temperature } = data;
  if (domainOf(service) === "climate" && typeof mode === "string" && mode in MODE_ICONS) {
    const label = localize(mode === "off" ? "action.turn_off" : `mode.${mode}`);
    return typeof temperature === "number"
      ? localize("action.to", {
          action: label,
          temperature: temperatureLabel(temperature, language),
        })
      : label;
  }
  const name = service.split(".")[1];
  const shortcut = SHORTCUTS.find((candidate) => candidate === name);
  const key = SERVICE_LABELS[service] ?? (shortcut && `action.${shortcut}`);
  return key ? localize(key) : service;
}
