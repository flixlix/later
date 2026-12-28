import { FakeLater, schedule } from "../src/testing/fake-later";
import { type AddRequest, type Schedule } from "../src/types";
import { momentOf, nameOf } from "./devices";

type Message = Parameters<FakeLater["call"]>[0];

const byDueTime = (a: Schedule, b: Schedule) => a.run_at.localeCompare(b.run_at);

const fieldsOf = (request: AddRequest) => {
  const entity = request.entity_id ?? null;
  const service = request.service ?? `${String(entity).split(".")[0]}.${request.action}`;
  const runAt =
    request.in === undefined
      ? momentOf(...splitAt(request.at ?? ""))
      : new Date(Date.now() + request.in * 60_000);
  return {
    name: request.name ?? `${entity ? nameOf(entity) : service}: ${service.split(".")[1]}`,
    service,
    data: request.data ?? {},
    entity_id: entity,
    run_at: runAt.toISOString(),
  };
};

const splitAt = (at: string): [string, string] => {
  const [date = "", time = ""] = at.split(" ");
  return [date, time];
};

export class DemoLater extends FakeLater {
  call(message: Message): Promise<unknown> {
    if (message.type !== "later/add" && message.type !== "later/update") {
      return super.call(message);
    }
    const { type, schedule_id: scheduleId, ...fields } = message;
    const request: AddRequest = { ...fields } as Record<string, unknown>;
    const old = this.schedules.find((pending) => pending.id === scheduleId);
    const saved = { ...(old ?? schedule()), ...fieldsOf(request) };
    this.schedules = [...this.schedules.filter((pending) => pending !== old), saved].toSorted(
      byDueTime
    );
    this.emit({ type: old ? "updated" : "created", schedule: saved, schedules: this.schedules });
    window.dispatchEvent(new CustomEvent("later-sent", { detail: { type, ...request } }));
    return Promise.resolve(saved);
  }
}
