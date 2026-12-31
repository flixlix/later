import { fakeHass } from "@later/shared/testing/fake-hass";
import { haValueChanged } from "@later/shared/testing/ha-events";
import { TimeZone } from "custom-card-helpers";
import { mountCard } from "@later/shared/testing/mount-card";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { LaterCard } from "./later-card";
import { FakeLater, schedule } from "./testing/fake-later";

const NOW = new Date("2026-11-21T18:00:00Z"); // 19:00 in Berlin

const hassWith = (later: FakeLater) =>
  fakeHass({
    websocket: later,
    states: {
      "switch.heater": { state: "on", attributes: { friendly_name: "Heater" } },
      "climate.office": {
        state: "off",
        attributes: {
          friendly_name: "Office",
          hvac_modes: ["off", "heat", "cool"],
          supported_features: 1,
          temperature: 7,
          target_temp_step: 0.5,
        },
      },
    },
    services: {
      climate: ["set_temperature", "set_hvac_mode", "turn_on", "turn_off"],
      switch: ["turn_on", "turn_off", "toggle"],
      script: ["turn_on", "bedtime"],
    },
  });

const mount = (later: FakeLater, config: object = {}) =>
  mountCard(LaterCard, { type: "custom:later-card", ...config }, hassWith(later));

const rows = (root: ShadowRoot) =>
  [...root.querySelectorAll(".row")].map((row) => row.textContent?.replace(/\s+/g, " ").trim());

const rowsLeft = (root: ShadowRoot, count: number) =>
  vi.waitFor(() => expect(rows(root)).toHaveLength(count), 3000);

const click = (root: ParentNode, selector: string) => {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) {
    throw new Error(`nothing matches ${selector}`);
  }
  element.click();
};

const form = (root: ShadowRoot) => {
  const element = root.querySelector("later-create-form");
  if (!element?.shadowRoot) {
    throw new Error("the create form is not open");
  }
  return element.shadowRoot;
};

const dialogTitle = (root: ShadowRoot) => root.querySelector("dialog")?.getAttribute("aria-label");

const confirmText = (root: ShadowRoot) =>
  form(root).querySelector(".confirm")?.textContent?.replace(/\s+/g, " ").trim();

const pickedTime = (root: ShadowRoot) => {
  const [wheelHour, wheelMinute] = form(root).querySelectorAll("later-time-wheel");
  const { hour, minute } = form(root).querySelector("later-time-fields") ?? {
    hour: wheelHour?.value,
    minute: wheelMinute?.value,
  };
  const day = form(root).querySelector('.days [aria-pressed="true"]')?.getAttribute("aria-label");
  return `${day} ${[hour, minute].map((part) => String(part).padStart(2, "0")).join(":")}`;
};

const pickedChoice = (root: ShadowRoot) =>
  form(root).querySelector('.choices [aria-pressed="true"]')?.textContent?.trim();

const degrees = (root: ShadowRoot) => form(root).querySelector(".degrees")?.textContent;

const chipSelected = (root: ShadowRoot, chip: string): boolean => {
  const element = form(root).querySelector(`[data-chip="${chip}"]`);
  return element !== null && "selected" in element && element.selected === true;
};

const typeTime = (root: ShadowRoot, digits: string) => {
  const fields = form(root).querySelector("later-time-fields")?.shadowRoot;
  const [hour, minute] = fields?.querySelectorAll("input") ?? [];
  for (const [input, value] of [
    [hour, digits.slice(0, 2)],
    [minute, digits.slice(2)],
  ] as const) {
    if (!input) {
      throw new Error("no time fields");
    }
    input.value = value;
    input.dispatchEvent(new Event("input"));
  }
};

/** What Home Assistant's `ha-form` reports when the user picks a value. */
const pick = (formRoot: ShadowRoot, field: string, value: unknown) => {
  const haForm = formRoot.querySelector(`ha-form[data-field="${field}"]`);
  if (!haForm) {
    throw new Error(`no ${field} field`);
  }
  haForm.dispatchEvent(haValueChanged({ [field]: value }));
};

beforeEach(async () => {
  await page.viewport(1000, 800);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("pending list", () => {
  test("says that a due schedule waits for its unavailable device", async () => {
    const later = new FakeLater([
      schedule({ entity_id: "switch.heater", minutes: 0, now: NOW }),
      schedule({ entity_id: "switch.gone", minutes: 0, now: NOW }),
      schedule({ entity_id: "climate.office", minutes: 0, now: NOW }),
      schedule({ entity_id: "switch.heater", minutes: 25, now: NOW }),
    ]);
    const hass = hassWith(later);
    const heater = hass.states["switch.heater"];
    if (!heater) {
      throw new Error("no heater");
    }
    hass.states = { ...hass.states, "switch.heater": { ...heater, state: "unavailable" } };

    const { root } = await mountCard(LaterCard, { type: "custom:later-card" }, hass);

    const due = [...root.querySelectorAll(".due .secondary")].map((day) => day.textContent?.trim());
    expect(due).toEqual(["waiting for device", "waiting for device", "now", "in 25 min"]);
  });

  test("says each fact of a default-named schedule once", async () => {
    const later = new FakeLater([
      schedule({ name: "Heater: turn off at 19:25", minutes: 25, now: NOW }),
      schedule({
        name: "Old office name: heat to 21.5° at 08:00",
        service: "climate.set_temperature",
        data: { hvac_mode: "heat", temperature: 21.5 },
        entity_id: "climate.office",
        minutes: 60 * 13,
        now: NOW,
      }),
      schedule({
        name: "script.bedtime: bedtime at 19:00",
        service: "script.bedtime",
        entity_id: null,
        minutes: 60 * 24 * 3,
        now: NOW,
      }),
    ]);

    const { root } = await mount(later);

    expect(rows(root)).toEqual([
      "Heater Turn off 19:25 in 25 min",
      "Office Heat to 21.5° 08:00 Tomorrow",
      "script.bedtime 19:00 Tue, Nov 24",
    ]);
    expect(root.querySelector(".group")).toBeNull();
  });

  test("groups by what happens after a run, each group soonest first", async () => {
    const later = new FakeLater([
      schedule({ name: "Coffee", repeat: "daily", minutes: 10, now: NOW }),
      schedule({ name: "Heater off", minutes: 25, now: NOW }),
      schedule({ name: "Bins", repeat: "weekly", minutes: 30, now: NOW }),
      schedule({ name: "Lights", repeat: "daily", minutes: 40, now: NOW }),
    ]);

    const { root } = await mount(later);

    const groups = [...root.querySelectorAll(".list")].map((list) => ({
      heading: list.getAttribute("aria-label"),
      names: [...list.querySelectorAll(".name")].map((name) => name.textContent),
    }));
    expect(groups).toEqual([
      { heading: "Once", names: ["Heater off"] },
      { heading: "Every day", names: ["Coffee", "Lights"] },
      { heading: "Every week", names: ["Bins"] },
    ]);
  });

  test("shows a picked name with its action and target, soonest first", async () => {
    const later = new FakeLater([
      schedule({ name: "Heater off", minutes: 25, now: NOW }),
      schedule({
        name: "Bedtime",
        service: "script.bedtime",
        entity_id: null,
        minutes: 60 * 13,
        now: NOW,
      }),
    ]);

    const { root } = await mount(later, { title: "Later today" });

    expect(root.querySelector("h1")?.textContent).toBe("Later today");
    expect(rows(root)).toEqual([
      "Heater off Turn off · Heater 19:25 in 25 min",
      "Bedtime script.bedtime 08:00 Tomorrow",
    ]);
  });

  test("follows the subscription: rows come and go as schedules are created and run", async () => {
    const later = new FakeLater();
    const { root, settle } = await mount(later);
    const created = schedule({ name: "Lamp on", minutes: 5, now: NOW });

    later.emit({ type: "created", schedule: created, schedules: [created] });
    await settle();
    expect(rows(root)).toHaveLength(1);

    later.emit({ type: "ran", schedule: created, schedules: [] });
    await settle();
    expect(root.querySelector(".row")?.getAttribute("data-outcome")).toBe("ran");
    await rowsLeft(root, 0);
    expect(root.querySelector(".empty")?.textContent).toContain("Nothing scheduled");
  });

  test("a schedule created after the card loaded counts from now, not from the last tick", async () => {
    const later = new FakeLater();
    const { root, settle } = await mount(later);
    vi.setSystemTime(new Date(NOW.getTime() + 20_000));
    const created = schedule({ name: "Lamp on", minutes: 15, now: new Date() });

    later.emit({ type: "created", schedule: created, schedules: [created] });
    await settle();

    expect(rows(root)[0]).toContain("in 15 min");
  });

  test("counts down as each minute starts", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(new Date(NOW.getTime() + 40_000));
    const later = new FakeLater([schedule({ name: "Heater off", minutes: 25, now: NOW })]);
    const { root, settle } = await mount(later);
    expect(rows(root)[0]).toContain("in 25 min");

    await vi.advanceTimersByTimeAsync(20_000);
    await settle();

    expect(rows(root)[0]).toContain("in 24 min");
  });

  test("cancel sends the schedule id and the row leaves", async () => {
    const heater = schedule({ name: "Heater off", now: NOW });
    const later = new FakeLater([heater, schedule({ name: "Lamp", now: NOW })]);
    const { root, settle } = await mount(later);

    click(root, `.row[data-id="${heater.id}"] button[title="Cancel"]`);
    await settle();

    expect(later.sent("later/cancel")).toEqual([{ type: "later/cancel", schedule_id: heater.id }]);
    await rowsLeft(root, 1);
    expect(rows(root)[0]).toContain("Lamp");
  });
});

const heightOf = (root: ShadowRoot, id: string) =>
  root.querySelector(`[data-id="${id}"]`)?.getBoundingClientRect().height ?? 0;

const allowMotion = () => {
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((media) =>
    matchMedia(media.includes("reduced-motion") ? "not all" : media)
  );
};

describe("rows on the move", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("a new schedule unfolds, a cancelled one folds away at once", async () => {
    allowMotion();
    const later = new FakeLater([schedule({ name: "Lamp", now: NOW })]);
    const { root } = await mount(later);
    const created = schedule({ name: "Heater off", now: NOW });

    later.emit({ type: "created", schedule: created, schedules: [...later.schedules, created] });
    await vi.waitFor(() => expect(heightOf(root, created.id)).toBeGreaterThan(0), { interval: 5 });
    expect(heightOf(root, created.id)).toBeLessThan(56);
    await vi.waitFor(() => expect(heightOf(root, created.id)).toBeGreaterThanOrEqual(56));

    later.emit({ type: "cancelled", schedule: created, schedules: later.schedules });
    await vi.waitFor(() => expect(heightOf(root, created.id)).toBeLessThan(56), { interval: 5 });
    await rowsLeft(root, 1);
  });

  test("a schedule that ran shows it did before it leaves, also when its state change arrives first", async () => {
    const ran = schedule({ name: "Heat", entity_id: "climate.office", now: NOW });
    const later = new FakeLater([ran]);
    const { root, settle } = await mount(later);

    later.emit({ type: "last_active", schedules: [], last_active: {} });
    await settle();
    expect(rows(root)).toHaveLength(1);
    later.emit({ type: "ran", schedule: ran, schedules: [] });
    await settle();

    const row = root.querySelector(".row");
    expect(row?.getAttribute("data-outcome")).toBe("ran");
    expect(row?.hasAttribute("inert")).toBe(true);
    await rowsLeft(root, 0);
  });

  test("a failed run is marked as failed", async () => {
    const failed = schedule({ now: NOW });
    const later = new FakeLater([failed]);
    const { root, settle } = await mount(later);

    later.emit({ type: "failed", schedule: failed, schedules: [] });
    await settle();

    expect(root.querySelector(".row")?.getAttribute("data-outcome")).toBe("failed");
  });

  test("a repeating schedule stays after its run", async () => {
    const daily = schedule({ repeat: "daily", now: NOW });
    const later = new FakeLater([daily]);
    const { root, settle } = await mount(later);

    later.emit({ type: "ran", schedule: daily, schedules: [daily] });
    await settle();

    expect(root.querySelector(".row")?.hasAttribute("data-outcome")).toBe(false);
    expect(root.querySelector(".row")?.hasAttribute("inert")).toBe(false);
  });

  test("a heading leaves with its last row", async () => {
    const daily = schedule({ repeat: "daily", now: NOW });
    const once = schedule({ now: NOW });
    const later = new FakeLater([daily, once]);
    const { root } = await mount(later);
    expect(root.querySelectorAll("h2.group")).toHaveLength(2);

    later.emit({ type: "cancelled", schedule: daily, schedules: [once] });
    await rowsLeft(root, 1);

    expect(root.querySelectorAll("h2.group")).toHaveLength(0);
  });
});

const selector = (root: ShadowRoot): unknown => {
  const picker = form(root).querySelector('ha-form[data-field="entity_id"]');
  return picker && "schema" in picker ? picker.schema : undefined;
};

const press = (target: Element | null) => {
  target?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
  target?.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
};

const openForm = async (later: FakeLater, config: object = {}) => {
  const mounted = await mount(later, config);
  click(mounted.root, ".schedule");
  await mounted.settle();
  return mounted;
};

describe("creating a schedule", () => {
  test("heating on tomorrow at 5: only the time to pick, the rest is as it last ran", async () => {
    const later = new FakeLater();
    later.lastActive = { "climate.office": { hvac_mode: "heat", temperature: 21.5 } };
    const { root, settle } = await openForm(later, { entities: ["climate.office"] });

    typeTime(root, "0500");
    await settle();
    expect(form(root).querySelector(".temperature")?.textContent).toContain("same as last time");
    expect([pickedChoice(root), degrees(root)]).toEqual(["Heat", "21.5°"]);
    expect(pickedTime(root)).toBe("Tomorrow 05:00");
    click(form(root), ".confirm");
    await settle();

    expect(later.sent("later/add")).toEqual([
      {
        type: "later/add",
        entity_id: "climate.office",
        service: "climate.set_temperature",
        data: { hvac_mode: "heat", temperature: 21.5 },
        at: "2026-11-22 05:00",
      },
    ]);
    expect(root.querySelector("dialog")).toBeNull();
    expect(rows(root)).toHaveLength(1);
  });

  test("another mode and a warmer target", async () => {
    const later = new FakeLater();
    later.lastActive = { "climate.office": { hvac_mode: "heat", temperature: 21 } };
    const { root, settle } = await openForm(later, { entity: "climate.office" });

    click(form(root), '[data-choice="cool"]');
    await settle();
    click(form(root), 'button[aria-label="Raise temperature"]');
    await settle();
    expect([pickedChoice(root), degrees(root)]).toEqual(["Cool", "21.5°"]);
    expect(form(root).querySelector(".temperature")?.textContent).not.toContain("last time");
    click(form(root), '[data-choice="off"]');
    await settle();

    expect(form(root).querySelector(".temperature")).toBeNull();
    expect(pickedChoice(root)).toBe("Off");
  });

  test("picks up a last mode that arrives after the card loaded", async () => {
    const later = new FakeLater();
    const { root, settle } = await mount(later, { entity: "climate.office" });
    later.emit({
      type: "last_active",
      schedules: [],
      last_active: { "climate.office": { hvac_mode: "cool", temperature: 24 } },
    });
    click(root, ".schedule");
    await settle();

    expect([pickedChoice(root), degrees(root)]).toEqual(["Cool", "24.0°"]);
  });

  test("nothing is preselected without entities in the config", async () => {
    const later = new FakeLater();
    const { root, settle } = await openForm(later);
    expect(form(root).querySelector("[data-choice]")).toBeNull();
    click(form(root), ".confirm");
    await settle();
    expect(form(root).querySelector(".error")?.textContent).toBe("Pick an entity");
    expect(later.sent("later/add")).toEqual([]);

    pick(form(root), "entity_id", "switch.heater");
    await settle();

    expect(pickedChoice(root)).toBe("Off");
  });

  test("the picker offers the configured entities, or every one it has an action for", async () => {
    const configured = await openForm(new FakeLater(), {
      entities: ["switch.heater", "climate.office"],
    });
    expect(selector(configured.root)).toEqual([
      {
        name: "entity_id",
        selector: { entity: { include_entities: ["switch.heater", "climate.office"] } },
      },
    ]);

    const open = await openForm(new FakeLater());
    expect(selector(open.root)).toEqual([
      {
        name: "entity_id",
        selector: { entity: { filter: { domain: ["climate", "switch", "script"] } } },
      },
    ]);
  });

  test("a day and a name", async () => {
    const later = new FakeLater();
    const { root, settle } = await openForm(later, { entity: "switch.heater" });

    click(form(root), '[data-day="2026-11-24"]');
    typeTime(root, "0730");
    click(form(root), ".more");
    await settle();
    expect(pickedTime(root)).toBe("24 Tue 07:30");
    pick(form(root), "name", "Morning");
    pick(form(root), "date", "2026-12-24");
    await settle();
    click(form(root), ".confirm");
    await settle();

    expect(later.sent("later/add")).toEqual([
      {
        type: "later/add",
        entity_id: "switch.heater",
        service: "switch.turn_off",
        data: {},
        at: "2026-12-24 07:30",
        name: "Morning",
      },
    ]);
  });

  test("runs once by default, and repeats when picked under More options", async () => {
    const later = new FakeLater();
    const { root, settle } = await openForm(later, { entity: "switch.heater" });

    click(form(root), ".more");
    await settle();
    expect(chipSelected(root, "once")).toBe(true);
    click(form(root), '[data-chip="daily"]');
    await settle();
    expect([chipSelected(root, "once"), chipSelected(root, "daily")]).toEqual([false, true]);
    click(form(root), ".confirm");
    await settle();

    expect(later.sent("later/add")).toEqual([
      {
        type: "later/add",
        entity_id: "switch.heater",
        service: "switch.turn_off",
        data: {},
        at: "2026-11-21 20:00",
        repeat: "daily",
      },
    ]);
  });

  test("in 15 minutes sets the time", async () => {
    const { root, settle } = await openForm(new FakeLater(), { entity: "switch.heater" });

    click(form(root), ".more");
    await settle();
    click(form(root), '[data-chip="in-15"]');
    await settle();

    expect(pickedTime(root)).toBe("Today 19:15");
  });

  test("a time already past on the picked day cannot be scheduled", async () => {
    const later = new FakeLater();
    const { root, settle } = await openForm(later, { entity: "switch.heater" });

    click(form(root), '[data-day="2026-11-21"]');
    typeTime(root, "1830");
    await settle();
    expect(confirmText(root)).toBe("Schedule");
    click(form(root), ".confirm");
    await settle();
    expect(form(root).querySelector(".error")?.textContent).toBe("Pick a time in the future");
    typeTime(root, "1831");
    await settle();
    expect(form(root).querySelector(".error")).toBeNull();
    form(root)
      .querySelector("later-time-fields")
      ?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    await settle();

    expect(form(root).querySelector(".error")?.textContent).toBe("Pick a time in the future");
    expect(later.sent("later/add")).toEqual([]);
  });

  test("any service with data", async () => {
    const later = new FakeLater();
    const { root, settle } = await openForm(later);

    click(form(root), ".more");
    await settle();
    pick(form(root), "service", "script.turn_on");
    await settle();
    pick(form(root), "data", { entity_id: "script.bedtime" });
    await settle();
    click(form(root), ".confirm");
    await settle();

    expect(later.sent("later/add")).toEqual([
      {
        type: "later/add",
        service: "script.turn_on",
        data: { entity_id: "script.bedtime" },
        at: "2026-11-21 20:00",
      },
    ]);
  });

  test("the only action an entity has is shown as text, with nothing to pick", async () => {
    const later = new FakeLater();
    const { root, settle } = await openForm(later, { entity: "script.bedtime" });
    const action = () => form(root).querySelector(".only-action")?.textContent?.trim();

    expect(form(root).querySelector("[data-choice]")).toBeNull();
    expect(action()).toBe("Run");
    click(form(root), ".confirm");
    await settle();

    expect(later.sent("later/add")).toEqual([
      expect.objectContaining({ entity_id: "script.bedtime", service: "script.turn_on" }),
    ]);
  });

  test("a schedule with another service goes back to the only action once that is cleared", async () => {
    const other = schedule({ entity_id: "script.bedtime", service: "script.bedtime", now: NOW });
    const later = new FakeLater([other]);
    const { root, settle } = await mount(later);
    click(root, 'button[title="Edit"]');
    await settle();
    const action = () => form(root).querySelector(".only-action")?.textContent?.trim();
    expect(action()).toBe("script.bedtime");

    pick(form(root), "service", "");
    await settle();
    expect(action()).toBe("Run");
    click(form(root), ".confirm");
    await settle();

    expect(later.sent("later/update")).toEqual([
      expect.objectContaining({ service: "script.turn_on" }),
    ]);
  });

  test("offers to undo in Home Assistant's toast", async () => {
    const later = new FakeLater();
    const { card, root, settle } = await openForm(later, { entity: "switch.heater" });
    const toasts: { message: string; action: { text: string; action: () => void } }[] = [];
    card.addEventListener("hass-notification", (event) => {
      toasts.push((event as CustomEvent<(typeof toasts)[number]>).detail);
    });

    click(form(root), ".confirm");
    await settle();
    expect(toasts[0]?.message).toContain("Heater: Turn off");
    expect(toasts[0]?.action.text).toBe("Undo");
    toasts[0]?.action.action();
    await settle();

    expect(later.sent("later/cancel")).toHaveLength(1);
    await rowsLeft(root, 0);
  });

  test("shows the integration's error and keeps the form open", async () => {
    const later = new FakeLater();
    later.addError = { code: "invalid_format", message: "`at` must be a time" };
    const { root, settle } = await openForm(later, { entity: "switch.heater" });

    click(form(root), ".confirm");
    await settle();

    expect(form(root).querySelector(".error")?.textContent).toBe("`at` must be a time");
  });
});

describe("the form's shape", () => {
  test("a dialog with a title on a wide screen, in one column", async () => {
    const { root } = await openForm(new FakeLater(), { entity: "switch.heater" });

    expect(root.querySelector("dialog h2")?.textContent).toBe("Schedule an action");
    const sections = [...form(root).querySelectorAll(".form > *")].map((section) =>
      section.getBoundingClientRect()
    );
    sections.slice(1).forEach((section, index) => {
      expect(section.top).toBeGreaterThanOrEqual(sections[index]?.bottom ?? 0);
    });
  });

  test("the picked action is as white as Home Assistant's buttons in a theme with dark text", async () => {
    const { root } = await openForm(new FakeLater(), { entity: "climate.office" });
    const formElement = root.querySelector<HTMLElement>("later-create-form");
    formElement?.style.setProperty("--text-primary-color", "#212121");
    formElement?.style.setProperty("--icon-primary-color", "#212121");
    formElement?.style.setProperty("--ha-color-on-primary-loud", "#ffffff");
    const picked = form(root).querySelector('.choices [aria-pressed="true"]');
    const icon = picked?.querySelector("ha-svg-icon")?.shadowRoot?.querySelector("svg");

    expect(picked && getComputedStyle(picked).color).toBe("rgb(255, 255, 255)");
    expect(icon && getComputedStyle(icon).fill).toBe("rgb(255, 255, 255)");
  });

  test("a sheet at the bottom with wheels on a phone", async () => {
    await page.viewport(390, 664);
    const later = new FakeLater();
    const { root, settle } = await openForm(later, { entity: "switch.heater" });
    expect(root.querySelector("dialog")?.getBoundingClientRect().bottom).toBe(664);
    expect(root.querySelector("dialog h2")).toBeNull();

    const [hour, minute] = form(root).querySelectorAll("later-time-wheel");
    hour?.dispatchEvent(new CustomEvent("picked", { detail: 5 }));
    await settle();
    minute?.dispatchEvent(new CustomEvent("picked", { detail: 25 }));
    await settle();

    expect(pickedTime(root)).toBe("Tomorrow 05:25");
  });

  test.each([
    ["en", 1000, 800],
    ["pt", 390, 664],
  ])(
    "the days fit on one line, also with a date weeks away: %s, %i px",
    async (language, width, height) => {
      await page.viewport(width, height);
      const hass = hassWith(new FakeLater());
      hass.locale = { ...hass.locale, language };
      const { root, settle } = await mountCard(
        LaterCard,
        { type: "custom:later-card", entity: "switch.heater" },
        hass
      );
      click(root, ".schedule");
      await settle();
      click(form(root), ".more");
      await settle();
      pick(form(root), "date", "2026-12-24");
      await settle();

      const row = form(root).querySelector(".days");
      const days = [...form(root).querySelectorAll(".days button")];
      expect(days).toHaveLength(8);
      expect(new Set(days.map((day) => day.getBoundingClientRect().top)).size).toBe(1);
      expect(row?.scrollWidth).toBe(row?.clientWidth);
      const captions = [...form(root).querySelectorAll(".caption")];
      expect(captions.filter((caption) => caption.scrollWidth > caption.clientWidth)).toEqual([]);
    }
  );

  test("a wheel reports the value it is scrolled to", async () => {
    await page.viewport(390, 664);
    const { root, settle } = await openForm(new FakeLater(), { entity: "switch.heater" });
    const wheel = form(root)
      .querySelector("later-time-wheel")
      ?.shadowRoot?.querySelector<HTMLElement>(".wheel");
    if (!wheel) {
      throw new Error("no wheel");
    }

    wheel.scrollTop += 2 * 44;
    await vi.waitFor(async () => {
      await settle();
      expect(pickedTime(root)).toBe("Today 22:00");
    });
  });

  test("closes on Escape and on the backdrop, not on a click inside", async () => {
    const { root, settle } = await openForm(new FakeLater(), { entity: "switch.heater" });
    press(form(root).querySelector(".label"));
    await settle();
    expect(root.querySelector("dialog")).not.toBeNull();
    press(root.querySelector("dialog"));
    await settle();
    expect(root.querySelector("dialog")).toBeNull();

    click(root, ".schedule");
    await settle();
    root.querySelector("dialog")?.close();
    await vi.waitFor(async () => {
      await settle();
      expect(root.querySelector("dialog")).toBeNull();
    });
  });
});

describe("editing a schedule", () => {
  test("opens filled in, and saves the change under the same id", async () => {
    const heater = schedule({ name: "Heater off", minutes: 25, now: NOW });
    const later = new FakeLater([heater]);
    const { root, settle } = await mount(later);

    click(root, `.row[data-id="${heater.id}"] button[title="Edit"]`);
    await settle();
    expect(dialogTitle(root)).toBe("Edit schedule");
    expect(form(root).querySelector('[data-choice="off"]')?.getAttribute("aria-pressed")).toBe(
      "true"
    );
    expect(pickedTime(root)).toBe("Today 19:25");
    expect(confirmText(root)).toBe("Save");

    click(form(root), '[data-choice="on"]');
    click(form(root), '[data-day="2026-11-22"]');
    await settle();
    click(form(root), ".confirm");
    await settle();

    // The name is unchanged, so it is not sent: the integration renames a default name itself.
    expect(later.sent("later/update")).toEqual([
      {
        type: "later/update",
        schedule_id: heater.id,
        entity_id: "switch.heater",
        service: "switch.turn_on",
        data: {},
        at: "2026-11-22 19:25",
      },
    ]);
    expect(later.sent("later/add")).toEqual([]);
    expect(root.querySelector("dialog")).toBeNull();
  });

  test("a repeating schedule opens with its repeat shown, and can be made to run once", async () => {
    const later = new FakeLater([schedule({ repeat: "weekly", now: NOW })]);
    const { root, settle } = await mount(later);

    click(root, 'button[title="Edit"]');
    await settle();
    expect(chipSelected(root, "weekly")).toBe(true);
    click(form(root), '[data-chip="once"]');
    await settle();
    click(form(root), ".confirm");
    await settle();

    expect(later.sent("later/update")).toHaveLength(1);
    expect(later.sent("later/update")[0]).not.toHaveProperty("repeat");
  });

  test("a service the form has no button for opens with its options shown", async () => {
    const toggle = schedule({ service: "switch.toggle", now: NOW });
    const { root, settle } = await mount(new FakeLater([toggle]));

    click(root, 'button[title="Edit"]');
    await settle();

    expect(form(root).querySelector('ha-form[data-field="service"]')).not.toBeNull();
    expect(form(root).querySelector('[data-choice][aria-pressed="true"]')).toBeNull();
  });
});

describe("Home Assistant's clock", () => {
  test("shows due times in Home Assistant's time zone, even when the user picked the browser's", async () => {
    const later = new FakeLater([schedule({ name: "Heater off", minutes: 60, now: NOW })]);
    const hass = hassWith(later);
    hass.locale = { ...hass.locale, time_zone: TimeZone.local };

    const { root } = await mountCard(LaterCard, { type: "custom:later-card" }, hass);

    expect(rows(root)[0]).toContain("20:00");
  });
});

describe("in the user's language", () => {
  test("speaks German when Home Assistant does: list, form, chips and errors", async () => {
    const later = new FakeLater([schedule({ name: "Heizung aus", minutes: 25, now: NOW })]);
    const hass = hassWith(later);
    hass.locale = { ...hass.locale, language: "de" };
    const { root, settle } = await mountCard(LaterCard, { type: "custom:later-card" }, hass);

    expect(rows(root)[0]).toBe("Heizung aus Ausschalten · Heater 19:25 in 25 Min.");
    click(root, ".schedule");
    await settle();
    expect(dialogTitle(root)).toBe("Aktion planen");
    click(form(root), ".confirm");
    await settle();
    expect(form(root).querySelector(".error")?.textContent).toBe("Wähle eine Entität");
    pick(form(root), "entity_id", "switch.heater");
    await settle();

    expect(form(root).querySelector('[data-choice="on"]')?.textContent?.trim()).toBe("Ein");
    expect(confirmText(root)).toBe("Planen");
  });
});

describe("without the integration", () => {
  test("names the Later integration and how to install it", async () => {
    const later = new FakeLater();
    later.subscribeError = { code: "unknown_command", message: "Unknown command." };

    const { root, text } = await mount(later);

    expect(text(".notice")).toContain("The Later integration is not installed");
    expect(root.querySelector<HTMLAnchorElement>(".notice a")?.href).toContain(
      "category=integration"
    );
  });

  test("says when it is installed but not set up", async () => {
    const later = new FakeLater();
    later.subscribeError = { code: "not_loaded", message: "not set up" };

    const { text } = await mount(later);

    expect(text(".notice")).toContain("installed but not set up");
  });
});

test("rejects an unknown config shape", () => {
  const card = new LaterCard();

  expect(() => card.setConfig({ type: "custom:later-card", title: 3 } as never)).toThrow(
    /Invalid later-card config/
  );
});

test.each([
  { grid_options: { columns: 6, rows: "auto" } },
  { layout_options: { grid_columns: 2, grid_rows: 4 } },
  { view_layout: { position: "sidebar" } },
  { visibility: [{ condition: "numeric_state" }] },
  { disabled: true },
  { metadata: { id: "later", hideable: true } },
])("accepts the card option %o from Home Assistant", async (option) => {
  const { text } = await mount(new FakeLater(), option);

  expect(text("h1")).toBe("Later");
});

test("rejects a misspelled option", () => {
  const card = new LaterCard();

  expect(() => card.setConfig({ type: "custom:later-card", titel: "Heating" } as never)).toThrow(
    /titel/
  );
});

test("at its minimum number of rows, scrolls the schedules and keeps the button in view", async () => {
  const schedules = Array.from({ length: 8 }, (_, index) => schedule({ id: `schedule-${index}` }));
  const rowsHeight = new LaterCard().getGridOptions().min_rows * 64 - 8;
  const { card, root } = await mount(new FakeLater(schedules));
  const cell = document.createElement("div");
  cell.style.height = `${rowsHeight}px`;
  card.parentElement?.append(cell);
  cell.append(card);

  const list = root.querySelector(".schedules");
  const button = root.querySelector(".schedule");
  const bottom = cell.getBoundingClientRect().bottom;

  expect(root.querySelector("ha-card")?.getBoundingClientRect().bottom).toBe(bottom);
  expect(list?.scrollHeight).toBeGreaterThan(list?.clientHeight ?? 0);
  expect(button?.getBoundingClientRect().bottom).toBeLessThan(bottom);
  expect(button?.getBoundingClientRect().height).toBeGreaterThan(0);
});

test("lists itself in the card picker", () => {
  const cards: unknown[] = window.customCards ?? [];

  expect(cards).toContainEqual(
    expect.objectContaining({ type: "later-card", name: "Later", preview: true })
  );
  expect(LaterCard.getStubConfig()).toEqual({ type: "custom:later-card" });
});
