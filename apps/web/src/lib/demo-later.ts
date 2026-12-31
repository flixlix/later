import { FakeLater, schedule } from "later-card/testing/fake-later";

import { InvalidRequest, defaultName, nextDueTime, scheduleFields } from "./demo-integration";

type Schedule = ReturnType<typeof schedule>;
type ScheduleEvent = Parameters<FakeLater["emit"]>[0];
type Message = Parameters<FakeLater["call"]>[0];

const MAX_TIMEOUT_MS = 2 ** 31 - 1;

const byDueTime = (a: Schedule, b: Schedule) => a.run_at.localeCompare(b.run_at);

/** The schedule `later.add` makes of `request`, but due `seconds` from now. */
export const dueInSeconds = (request: Record<string, unknown>, seconds: number): Schedule => {
  const now = new Date();
  const run_at = new Date(now.getTime() + seconds * 1000).toISOString();
  const fields = { ...scheduleFields({ ...request, in: 1 }, now), run_at };
  const name = typeof request.name === "string" ? request.name : defaultName(fields);
  return { ...schedule({ now }), ...fields, name };
};

/** The Later integration in memory: validates, names, orders and runs schedules as it does. */
export class DemoLater extends FakeLater {
  private readonly watchers = new Set<(event: ScheduleEvent) => void>();
  private timer?: ReturnType<typeof setTimeout>;

  constructor(schedules: Schedule[] = []) {
    super(schedules.toSorted(byDueTime));
    this.arm();
  }

  override call(message: Message) {
    if (message.type !== "later/add" && message.type !== "later/update") {
      return super.call(message);
    }
    const { type, schedule_id: scheduleId, ...request } = message;
    const old = this.schedules.find((s) => s.id === scheduleId);
    if (type === "later/update" && !old) {
      return Promise.reject({
        code: "not_found",
        message: `No pending schedule with id ${String(scheduleId)}.`,
      });
    }
    try {
      const now = new Date();
      const fields = scheduleFields(request, now, old);
      const saved = old
        ? { ...old, ...fields }
        : { ...schedule({ now }), ...fields, source: "card" as const };
      this.save(saved);
      return Promise.resolve(saved);
    } catch (error) {
      return Promise.reject(
        error instanceof InvalidRequest ? { code: error.code, message: error.message } : error
      );
    }
  }

  override emit(event: ScheduleEvent): void {
    super.emit(event);
    this.watchers.forEach((watcher) => watcher(event));
    this.arm();
  }

  save(saved: Schedule): void {
    const others = this.schedules.filter((s) => s.id !== saved.id);
    const type = others.length === this.schedules.length ? "created" : "updated";
    this.schedules = [...others, saved].toSorted(byDueTime);
    this.emit({ type, schedule: saved, schedules: this.schedules });
  }

  watch(watcher: (event: ScheduleEvent) => void): () => void {
    this.watchers.add(watcher);
    return () => this.watchers.delete(watcher);
  }

  stop(): void {
    clearTimeout(this.timer);
  }

  private arm(): void {
    this.stop();
    const [next] = this.schedules;
    if (next) {
      const wait = Math.max(0, new Date(next.run_at).getTime() - Date.now());
      this.timer = setTimeout(() => this.runDue(), Math.min(wait, MAX_TIMEOUT_MS));
    }
  }

  private runDue(): void {
    const now = new Date();
    const [due, ...others] = this.schedules;
    if (!due || new Date(due.run_at) > now) {
      this.arm();
      return;
    }
    const again = nextDueTime(due, now);
    this.schedules = again
      ? [...others, { ...due, run_at: again.toISOString() }].toSorted(byDueTime)
      : others;
    this.emit({ type: "ran", schedule: due, schedules: this.schedules });
  }
}
