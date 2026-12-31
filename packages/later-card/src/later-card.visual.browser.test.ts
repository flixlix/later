import { fakeHass } from "@later/shared/testing/fake-hass";
import { mountCard } from "@later/shared/testing/mount-card";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { LaterCard } from "./later-card";
import { FakeLater, schedule } from "./testing/fake-later";

const NOW = new Date("2026-11-21T18:00:00Z");

const pending = () =>
  new FakeLater([
    schedule({ name: "Heater: turn off at 19:25", minutes: 25, now: NOW }),
    schedule({
      name: "Office: heat to 21° at 20:00",
      service: "climate.set_temperature",
      data: { hvac_mode: "heat", temperature: 21 },
      entity_id: "climate.office",
      repeat: "daily",
      minutes: 60 * 25,
      now: NOW,
    }),
    schedule({
      name: "Bedtime",
      service: "script.bedtime",
      entity_id: null,
      minutes: 60 * 13,
      now: NOW,
    }),
    schedule({ name: "Bins out", repeat: "weekly", minutes: 60 * 24 * 3, now: NOW }),
  ]);

const hassWith = (later: FakeLater) =>
  fakeHass({
    websocket: later,
    states: {
      "switch.heater": { state: "on", attributes: { friendly_name: "Heater" } },
      "climate.office": {
        state: "off",
        attributes: {
          friendly_name: "Office",
          hvac_modes: ["off", "heat"],
          supported_features: 1,
          temperature: 21,
        },
      },
    },
    services: {
      climate: ["set_temperature"],
      script: ["turn_on"],
      switch: ["turn_on", "turn_off", "toggle"],
    },
  });

beforeEach(async () => {
  await page.viewport(1000, 800);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

test.each(["light", "dark"] as const)("pending list, %s theme", async (scheme) => {
  const { card } = await mountCard(LaterCard, { type: "custom:later-card" }, hassWith(pending()), {
    scheme,
  });
  await expect.element(page.elementLocator(card)).toMatchScreenshot(`pending-${scheme}`);
});

test("pending list on a phone", async () => {
  const { card } = await mountCard(LaterCard, { type: "custom:later-card" }, hassWith(pending()), {
    width: 320,
  });
  await expect.element(page.elementLocator(card)).toMatchScreenshot("pending-phone");
});

test("empty", async () => {
  const { card } = await mountCard(
    LaterCard,
    { type: "custom:later-card" },
    hassWith(new FakeLater())
  );
  await expect.element(page.elementLocator(card)).toMatchScreenshot("empty");
});

test.each([
  ["create-form", 1000, 800, "climate.office"],
  ["create-form-switch", 1000, 800, "switch.heater"],
  ["create-form-phone", 390, 664, "climate.office"],
  ["create-form-single-action", 1000, 800, "script.bedtime"],
  ["create-form-single-action-phone", 390, 664, "script.bedtime"],
])("%s", async (name, width, height, entity) => {
  await page.viewport(width, height);
  const { root, settle } = await mountCard(
    LaterCard,
    { type: "custom:later-card", entity },
    hassWith(new FakeLater())
  );
  root.querySelector<HTMLElement>(".schedule")?.click();
  await settle();
  const dialog = root.querySelector("dialog");
  if (!dialog) {
    throw new Error("the create form is not open");
  }
  await expect.element(page.elementLocator(dialog)).toMatchScreenshot(name);
});

test("integration missing", async () => {
  const later = new FakeLater();
  later.subscribeError = { code: "unknown_command", message: "Unknown command." };
  const { card } = await mountCard(LaterCard, { type: "custom:later-card" }, hassWith(later));
  await expect.element(page.elementLocator(card)).toMatchScreenshot("integration-missing");
});
