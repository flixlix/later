import { any, array, assign, boolean, type Infer, object, optional, string } from "superstruct";

const homeAssistantCardOptions = object({
  grid_options: any(),
  layout_options: any(),
  view_layout: any(),
  visibility: any(),
  disabled: optional(boolean()),
  metadata: any(),
});

export const laterCardConfigStruct = assign(
  homeAssistantCardOptions,
  object({
    type: string(),
    title: optional(string()),
    /** Preselected in the create form. */
    entity: optional(string()),
    entities: optional(array(string())),
  })
);

export type LaterCardConfig = Infer<typeof laterCardConfigStruct>;

export const REPEATS = ["daily", "weekly"] as const;

export type Repeat = (typeof REPEATS)[number];

/** One pending action. Mirrors `Schedule` in custom_components/later/store.py. */
export type Schedule = {
  id: string;
  name: string;
  /** UTC ISO-8601 */
  run_at: string;
  created_at: string;
  /** `domain.service` */
  service: string;
  data: Record<string, unknown>;
  entity_id: string | null;
  repeat: Repeat | null;
  source: "card" | "service";
  user_id: string | null;
};

export type LastActive = { hvac_mode: string; temperature: number | null };

export type ScheduleChangeType =
  | "created"
  | "updated"
  | "cancelled"
  | "ran"
  | "late_ran"
  | "failed";

/** What `later/subscribe` pushes: the whole list first, then one event per change. */
export type ScheduleEvent =
  | {
      type: "list" | "last_active";
      schedules: Schedule[];
      last_active: Record<string, LastActive>;
    }
  | { type: ScheduleChangeType; schedule: Schedule; schedules: Schedule[] };

export const SHORTCUTS = ["turn_on", "turn_off", "toggle"] as const;

/** The payload of `later/add` and `later/update`, as for the `later.add` service. */
export type AddRequest = {
  entity_id?: string;
  service: string;
  data: Record<string, unknown>;
  at: string;
  repeat?: Repeat;
  name?: string;
};
