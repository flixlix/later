import { describe, expect, test } from "vite-plus/test";
import { choicesFor } from "./actions";
import { addRequest, type Draft, draftOf } from "./request";
import { schedule } from "./testing/fake-later";
import { entityState } from "@later/shared/testing/fake-hass";

const NOW = new Date("2026-11-21T18:00:00Z"); // 19:00 in Berlin
const BERLIN = "Europe/Berlin";

const services = {
  switch: { turn_on: {}, turn_off: {}, toggle: {} },
  climate: { turn_on: {}, turn_off: {}, set_temperature: {}, set_hvac_mode: {} },
};
const office = entityState("climate.office", {
  state: "off",
  attributes: { hvac_modes: ["off", "heat"], supported_features: 1 },
});
const heaterChoices = choicesFor("switch.heater", undefined, services);
const officeChoices = choicesFor("climate.office", office, services);
const [, on] = heaterChoices;
const heat = officeChoices.find((choice) => choice.key === "heat");
const off = officeChoices.find((choice) => choice.key === "off");

describe("addRequest", () => {
  test("without a day, a time runs the next time the clock reads it", () => {
    const draft: Draft = { entity: "switch.heater", choice: on, time: "05:00" };

    expect(addRequest(draft, NOW, BERLIN)).toEqual({
      entity_id: "switch.heater",
      service: "switch.turn_on",
      data: {},
      at: "2026-11-22 05:00",
    });
    expect(addRequest({ ...draft, time: "20:00" }, NOW, BERLIN)).toMatchObject({
      at: "2026-11-21 20:00",
    });
  });

  test("a climate mode takes its temperature along; off has none", () => {
    const draft: Draft = { entity: "climate.office", temperature: 21, time: "05:00" };

    expect(addRequest({ ...draft, choice: heat }, NOW, BERLIN)).toMatchObject({
      service: "climate.set_temperature",
      data: { hvac_mode: "heat", temperature: 21 },
    });
    expect(addRequest({ ...draft, choice: off }, NOW, BERLIN)).toMatchObject({
      service: "climate.set_hvac_mode",
      data: { hvac_mode: "off" },
    });
  });

  test("any service on a picked day, with data and a name, needs no entity", () => {
    expect(
      addRequest(
        {
          service: "script.bedtime",
          data: { volume: 3 },
          date: "2026-11-24",
          time: "20:00",
          name: "  Bedtime ",
        },
        NOW,
        BERLIN
      )
    ).toEqual({
      service: "script.bedtime",
      data: { volume: 3 },
      at: "2026-11-24 20:00",
      name: "Bedtime",
    });
  });

  test.each<[Draft, string]>([
    [{ time: "20:00" }, "error.pick_entity"],
    [{ entity: "sensor.power", time: "20:00" }, "error.pick_action"],
    [{ entity: "switch.heater", service: "nope", time: "20:00" }, "error.pick_service"],
    [
      { entity: "switch.heater", choice: on, date: "2026-11-21", time: "18:30" },
      "error.in_the_past",
    ],
    [{ entity: "switch.heater", choice: on, date: "soon", time: "18:30" }, "error.pick_date_time"],
  ])("says what is missing, as a translation key: %o", (draft, message) => {
    expect(addRequest(draft, NOW, BERLIN)).toBe(message);
  });
});

describe("draftOf", () => {
  test("edits as the choice it was made with, due on Home Assistant's clock", () => {
    const heater = schedule({ run_at: "2026-11-22T06:30:00Z", name: "Morning" });

    expect(draftOf(heater, heaterChoices, BERLIN)).toMatchObject({
      entity: "switch.heater",
      choice: { key: "off" },
      date: "2026-11-22",
      time: "07:30",
      name: "Morning",
    });
  });

  test("a climate mode and temperature come back as such", () => {
    const heating = schedule({
      service: "climate.set_temperature",
      data: { hvac_mode: "heat", temperature: 20.5 },
      entity_id: "climate.office",
    });

    expect(draftOf(heating, officeChoices, BERLIN)).toMatchObject({
      choice: { key: "heat" },
      temperature: 20.5,
    });
  });

  test("anything else edits as a service with its data", () => {
    const toggle = schedule({ service: "switch.toggle" });
    const cooler = schedule({ service: "climate.set_temperature", data: { temperature: 17 } });

    expect(draftOf(toggle, heaterChoices, BERLIN)).toMatchObject({ service: "switch.toggle" });
    expect(draftOf(cooler, officeChoices, BERLIN)).toMatchObject({
      service: "climate.set_temperature",
      data: { temperature: 17 },
    });
  });
});
