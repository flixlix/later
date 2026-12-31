import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";

import { DemoLater, dueInSeconds } from "./demo-later";

const HEATER_OFF = { entity_id: "switch.heater", action: "turn_off" };

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 10, 21, 18, 0) });
});

afterEach(() => {
  vi.useRealTimers();
});

const eventsOf = (later: DemoLater) => {
  const types: string[] = [];
  later.watch((event) => types.push(event.type));
  return types;
};

test("a schedule runs at its due time and is gone", () => {
  const later = new DemoLater([dueInSeconds(HEATER_OFF, 20)]);
  const events = eventsOf(later);
  vi.advanceTimersByTime(19_000);
  expect(later.schedules).toHaveLength(1);
  vi.advanceTimersByTime(1000);
  expect(later.schedules).toEqual([]);
  expect(events).toEqual(["ran"]);
});

test("the default name has the due time", () => {
  expect(dueInSeconds(HEATER_OFF, 25 * 60).name).toBe("Heater: turn off at 18:25");
});

test("a daily schedule is due again at the same time tomorrow", () => {
  const later = new DemoLater([dueInSeconds({ ...HEATER_OFF, repeat: "daily" }, 60)]);
  vi.advanceTimersByTime(60_000);
  expect(later.schedules.map((s) => s.run_at)).toEqual([
    new Date(2026, 10, 22, 18, 1).toISOString(),
  ]);
});

test("a cancelled schedule does not run", async () => {
  const pending = dueInSeconds(HEATER_OFF, 20);
  const later = new DemoLater([pending]);
  const events = eventsOf(later);
  await later.call({ type: "later/cancel", schedule_id: pending.id });
  vi.advanceTimersByTime(60_000);
  expect(events).toEqual(["cancelled"]);
});

test("a schedule due in two months does not run at once", () => {
  const later = new DemoLater([dueInSeconds(HEATER_OFF, 60 * 24 * 3600)]);
  vi.advanceTimersByTime(30 * 24 * 3600 * 1000);
  expect(later.schedules).toHaveLength(1);
});
