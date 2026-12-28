import { entityState } from "@later/shared/testing/fake-hass";
import { describe, expect, test } from "vite-plus/test";
import {
  actionSummary,
  choicesFor,
  nudgedTemperature,
  schedulableDomains,
  suggestedChoice,
  suggestedTemperature,
} from "./actions";
import { localizer } from "./localize";
import { schedule } from "./testing/fake-later";

const services = {
  switch: { turn_on: {}, turn_off: {}, toggle: {} },
  light: { turn_on: {}, turn_off: {} },
  climate: { turn_on: {}, turn_off: {}, set_temperature: {}, set_hvac_mode: {} },
  cover: { open_cover: {}, close_cover: {} },
  script: { turn_on: {}, turn_off: {} },
  notify: { notify: {} },
};

const climate = (state: string, attributes: Record<string, unknown> = {}) =>
  entityState("climate.office", {
    state,
    attributes: {
      hvac_modes: ["off", "auto", "cool", "heat"],
      supported_features: 1,
      ...attributes,
    },
  });

const keys = (entityId: string, entity = entityState(entityId, { state: "off" })) =>
  choicesFor(entityId, entity, services).map((choice) => choice.key);

describe("choicesFor", () => {
  test("offers what the entity can do", () => {
    expect(keys("switch.heater")).toEqual(["off", "on"]);
    expect(keys("cover.garage")).toEqual(["open", "close"]);
    expect(keys("script.bedtime")).toEqual(["run"]);
    expect(keys("sensor.power")).toEqual([]);
    expect(choicesFor(undefined, undefined, services)).toEqual([]);
  });

  test("on and off look different, and unlike a power button", () => {
    const [lightOff, lightOn] = choicesFor("light.desk", undefined, services);
    const [switchOff, switchOn] = choicesFor("switch.heater", undefined, services);

    expect(new Set([lightOn, lightOff, switchOn, switchOff].map((c) => c?.icon)).size).toBe(4);
  });

  test("off comes first, then a climate entity's last mode and heat", () => {
    const last = { hvac_mode: "cool", temperature: 24 };

    expect(
      choicesFor("climate.office", climate("off"), services, last).map((choice) => choice.key)
    ).toEqual(["off", "cool", "heat", "auto"]);
    expect(keys("climate.office", climate("heat"))).toEqual(["off", "heat", "auto", "cool"]);
  });

  test("only modes with one target temperature take one", () => {
    const takes = (entity: ReturnType<typeof climate>) =>
      choicesFor("climate.office", entity, services)
        .filter((choice) => choice.takesTemperature)
        .map((choice) => choice.key);
    const modes = { hvac_modes: ["off", "heat", "heat_cool", "dry", "fan_only"] };

    expect(takes(climate("off", modes))).toEqual(["heat", "heat_cool"]);
    expect(takes(climate("off", { ...modes, target_temp_low: 18 }))).toEqual(["heat"]);
    expect(takes(climate("off", { ...modes, supported_features: 0 }))).toEqual([]);
  });

  test("a climate entity without modes is switched on and off", () => {
    expect(keys("climate.office", climate("off", { hvac_modes: [] }))).toEqual(["off", "on"]);
  });
});

test("the picker lists the domains with something to offer", () => {
  expect(schedulableDomains(services)).toEqual(["switch", "light", "climate", "cover", "script"]);
});

describe("suggestedChoice", () => {
  const heater = choicesFor("switch.heater", undefined, services);

  test("suggests the opposite of what the entity does now", () => {
    const on = entityState("switch.heater", { state: "on" });
    const off = entityState("switch.heater", { state: "off" });

    expect(suggestedChoice(heater, on)?.key).toBe("off");
    expect(suggestedChoice(heater, off)?.key).toBe("on");
  });

  test("suggests the opposite of what is already planned", () => {
    const on = entityState("switch.heater", { state: "on" });

    expect(suggestedChoice(heater, on, schedule({ service: "switch.turn_off" }))?.key).toBe("on");
  });

  test("suggests the last mode for a climate entity that is off", () => {
    const last = { hvac_mode: "cool", temperature: 24 };
    const choices = choicesFor("climate.office", climate("off"), services, last);

    expect(suggestedChoice(choices, climate("off"))?.key).toBe("cool");
    expect(suggestedChoice(choices, climate("cool"))?.key).toBe("off");
  });
});

describe("temperature", () => {
  test("starts at what the entity last ran with, else at its target", () => {
    const last = { hvac_mode: "heat", temperature: 21.5 };

    expect(suggestedTemperature(climate("off", { temperature: 7 }), last)).toBe(21.5);
    expect(suggestedTemperature(climate("off", { temperature: 19 }))).toBe(19);
    expect(suggestedTemperature(climate("heat", { temperature: 20 }), last)).toBe(20);
    expect(suggestedTemperature(climate("off", { min_temp: 10, max_temp: 30 }))).toBe(20);
  });

  test("steps stay within the entity's limits and free of rounding noise", () => {
    const range = { min: 7, max: 21, step: 0.1 };

    expect(nudgedTemperature(20.2, 1, range)).toBe(20.3);
    expect(nudgedTemperature(21, 1, range)).toBe(21);
    expect(nudgedTemperature(7, -1, range)).toBe(7);
  });
});

test.each([
  ["light.turn_on", {}, "Turn on"],
  ["cover.close_cover", {}, "Close"],
  ["climate.set_temperature", { hvac_mode: "heat", temperature: 21.5 }, "Heat to 21.5°"],
  ["climate.set_hvac_mode", { hvac_mode: "off" }, "Turn off"],
  ["climate.set_hvac_mode", { hvac_mode: "cool" }, "Cool"],
  ["climate.set_temperature", { temperature: 17 }, "climate.set_temperature"],
  ["script.bedtime", {}, "script.bedtime"],
])("%s with %o reads as %s", (service, data, summary) => {
  expect(actionSummary({ service, data }, localizer("en"), "en")).toBe(summary);
});
