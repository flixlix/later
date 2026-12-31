import {
  CalendarClock,
  CalendarPlus,
  Check,
  Clock3,
  Heater,
  LayoutPanelTop,
  type LucideIcon,
  Plus,
  Power,
  PowerOff,
  Puzzle,
  Save,
  Settings2,
  ToggleRight,
  Trash2,
  X,
} from "lucide-react";
import { type ReactNode } from "react";

import { cx } from "./docs";

type FlowStep = { icon: LucideIcon; label: string };

const LATER_STEPS: FlowStep[] = [
  { icon: CalendarPlus, label: "Schedule an action" },
  { icon: Heater, label: "Heater" },
  { icon: Clock3, label: "20:00" },
  { icon: Check, label: "Schedule" },
];

const SCHEDULER_STEPS: FlowStep[] = [
  { icon: Plus, label: "Add" },
  { icon: Clock3, label: "20:00" },
  { icon: Power, label: "Add action" },
  { icon: ToggleRight, label: "Switch" },
  { icon: PowerOff, label: "Turn off" },
  { icon: Heater, label: "Heater" },
  { icon: Settings2, label: "Options" },
  { icon: Trash2, label: "Delete after" },
  { icon: Save, label: "Save" },
];

function StepFlow({ name, steps, quick }: { name: string; steps: FlowStep[]; quick?: boolean }) {
  return (
    <div className="p-4 @2xl:px-5 @2xl:pt-5 @2xl:pb-6">
      <h3 className="flex flex-col @2xl:flex-row @2xl:items-baseline @2xl:gap-2.5">
        <span className="text-muted-foreground text-sm font-medium @2xl:order-2">{name}</span>
        <span className="text-2xl font-semibold tracking-[-0.02em]">{steps.length} steps</span>
      </h3>
      <ol className="mt-4 grid @2xl:mt-5 @2xl:grid-cols-[repeat(8,minmax(0,1fr))_2.5rem]">
        {steps.map(({ icon: Icon, label }, index) => (
          <li
            key={label}
            className="relative flex h-14 items-start gap-2.5 last:h-9 @2xl:h-auto @2xl:flex-col @2xl:gap-2 @2xl:last:h-auto"
          >
            <span
              className={cx(
                "grid size-9 shrink-0 place-items-center rounded-lg border @2xl:size-10 @2xl:rounded-xl",
                quick
                  ? "border-solar/50 bg-solar/12 text-solar-ink"
                  : "bg-muted/60 text-muted-foreground"
              )}
            >
              <Icon aria-hidden className="size-4 @2xl:size-[18px]" strokeWidth={1.75} />
            </span>
            <span className="flex h-9 items-center text-[13px] leading-tight font-medium @2xl:block @2xl:h-auto @2xl:pr-2 @2xl:text-xs">
              {label}
            </span>
            {index < steps.length - 1 ? (
              <span
                aria-hidden
                className={cx(
                  "absolute top-10 bottom-1 left-[17.5px] w-px @2xl:top-5 @2xl:right-1.5 @2xl:bottom-auto @2xl:left-[2.875rem] @2xl:h-px @2xl:w-auto",
                  quick ? "bg-solar text-solar" : "bg-muted-foreground/50 text-muted-foreground"
                )}
              >
                <ArrowHead className="rotate-90 @2xl:rotate-0" />
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

function ArrowHead({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 6 8"
      aria-hidden
      className={cx(
        "absolute bottom-0 left-1/2 h-2 w-1.5 -translate-x-1/2 @2xl:top-1/2 @2xl:right-0 @2xl:bottom-auto @2xl:left-auto @2xl:translate-x-0 @2xl:-translate-y-1/2",
        className
      )}
    >
      <path d="M1 1 5 4 1 7" fill="none" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

export function PhoneSteps() {
  return (
    <div className="@container">
      <div className="bg-card grid grid-cols-2 divide-x overflow-hidden rounded-xl border @2xl:grid-cols-1 @2xl:divide-x-0 @2xl:divide-y">
        <StepFlow name="Later" steps={LATER_STEPS} quick />
        <StepFlow name="Scheduler" steps={SCHEDULER_STEPS} />
      </div>
    </div>
  );
}

function Form({
  name,
  image,
  width,
  height,
  alt,
  quick,
  children,
}: {
  name: string;
  image: string;
  width: number;
  height: number;
  alt: string;
  quick?: boolean;
  children: ReactNode;
}) {
  return (
    <figure className="bg-card flex flex-col overflow-hidden rounded-xl border">
      <div
        className={cx(
          "grid place-items-center border-b px-4 py-6 @2xl:h-80",
          quick ? "bg-solar/12" : "bg-muted/60"
        )}
      >
        <img
          src={image}
          width={width}
          height={height}
          alt={alt}
          loading="lazy"
          className="h-auto max-h-[270px] w-auto max-w-full rounded-2xl shadow-lg ring-1 ring-black/5"
        />
      </div>
      <figcaption className="px-4 py-3.5 text-sm leading-relaxed @2xl:px-5">
        <span className="block font-medium">{name}</span>
        <span className="text-muted-foreground">{children}</span>
      </figcaption>
    </figure>
  );
}

export function Forms() {
  return (
    <div className="@container">
      <div className="grid gap-4 @2xl:grid-cols-2">
        <Form
          name="Later"
          image="/comparison/later-form.webp"
          width={780}
          height={940}
          alt="Later's form on a phone: the heater, big Off and On buttons, a time wheel at 20:00, the next seven days and a Schedule button."
          quick
        >
          One sheet with big buttons and a time wheel, all in reach of your thumb.
        </Form>
        <Form
          name="Scheduler"
          image="/comparison/scheduler-form.webp"
          width={559}
          height={486}
          alt="Scheduler's form: repeated days, time with up and down arrows, a link to scheme mode, and an action with its entity."
        >
          More settings up front. Days and action each open another dialog.
        </Form>
      </div>
    </div>
  );
}

function Download({
  name,
  quick,
  children,
}: {
  name: string;
  quick?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        "flex min-w-0 flex-1 flex-col rounded-xl border p-2.5 @2xl:p-3",
        quick ? "border-solar/50 bg-solar/8" : "bg-muted/40"
      )}
    >
      <p className="mb-2.5 truncate text-xs font-medium">{name}</p>
      <div className="flex flex-1 flex-col gap-2.5 @2xl:flex-row">{children}</div>
    </div>
  );
}

function Part({ icon: Icon, name }: { icon: LucideIcon; name: string }) {
  return (
    <div className="bg-card flex min-h-11 flex-auto items-center justify-center gap-2 rounded-lg border text-[13px] font-medium @2xl:min-h-14 @2xl:flex-1">
      <Icon aria-hidden className="text-muted-foreground size-4" strokeWidth={1.75} />
      {name}
    </div>
  );
}

export function Downloads() {
  return (
    <div className="@container">
      <div className="bg-card grid grid-cols-2 divide-x overflow-hidden rounded-xl border">
        <div className="flex min-w-0 flex-col p-3 @2xl:p-5">
          <DownloadCount count="1 download" name="Later" />
          <Download name="Download 1" quick>
            <Part icon={Puzzle} name="Integration" />
            <Part icon={LayoutPanelTop} name="Card" />
          </Download>
        </div>
        <div className="flex min-w-0 flex-col p-3 @2xl:p-5">
          <DownloadCount count="2 downloads" name="Scheduler" />
          <div className="flex flex-1 flex-col gap-2.5 @2xl:flex-row @2xl:gap-3">
            <Download name="Download 1">
              <Part icon={Puzzle} name="Integration" />
            </Download>
            <Download name="Download 2">
              <Part icon={LayoutPanelTop} name="Card" />
            </Download>
          </div>
        </div>
      </div>
    </div>
  );
}

function DownloadCount({ count, name }: { count: string; name: string }) {
  return (
    <h3 className="mb-4 flex flex-col @2xl:flex-row @2xl:items-baseline @2xl:gap-2.5">
      <span className="text-muted-foreground text-sm font-medium @2xl:order-2">{name}</span>
      <span className="text-xl font-semibold tracking-[-0.02em] @2xl:text-2xl">{count}</span>
    </h3>
  );
}

type Run = { name: string; outcome: string; end: number; waitsUntil?: number; fails?: boolean };

type Outage = {
  title: string;
  offline: { from: number; to: number };
  due: number;
  breakAt?: number;
  ticks: { at: number; label: string }[];
  later: Run;
  scheduler: Run;
};

const HOME_ASSISTANT_OFF: Outage = {
  title: "Home Assistant is off at 20:00",
  offline: { from: 4, to: 52 },
  due: 16,
  breakAt: 70,
  ticks: [
    { at: 16, label: "20:00" },
    { at: 52, label: "20:30" },
    { at: 88, label: "Tomorrow" },
  ],
  later: { name: "Later", outcome: "Runs at 20:30", end: 52 },
  scheduler: { name: "Scheduler", outcome: "Runs tomorrow at 20:00", end: 88 },
};

const HEATER_OFFLINE: Outage = {
  title: "The heater is offline at 20:00",
  offline: { from: 0, to: 46 },
  due: 11,
  ticks: [
    { at: 11, label: "20:00" },
    { at: 46, label: "20:05" },
    { at: 81, label: "20:10" },
  ],
  later: { name: "Later", outcome: "Runs at 20:05", end: 46, waitsUntil: 81 },
  scheduler: { name: "Scheduler", outcome: "Gives up at 20:01", end: 18, fails: true },
};

const OFFLINE_HATCH =
  "bg-[repeating-linear-gradient(135deg,var(--input)_0_1px,transparent_1px_6px)]";

function RunTrack({ outage, run, quick }: { outage: Outage; run: Run; quick?: boolean }) {
  const { offline, due, breakAt } = outage;
  const Outcome = run.fails ? X : Check;
  return (
    <div>
      <p className="mb-2 flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-muted-foreground font-medium">{run.name}</span>
        <span className={cx("font-medium", quick && "text-solar-ink")}>{run.outcome}</span>
      </p>
      <div aria-hidden className="bg-background relative h-10 overflow-hidden rounded-lg border">
        <span
          className={cx("absolute inset-y-0 border-x", OFFLINE_HATCH)}
          style={{ left: `${offline.from}%`, width: `${offline.to - offline.from}%` }}
        />
        {run.waitsUntil ? (
          <span
            className="border-solar/60 absolute top-1/2 -translate-y-1/2 border-t-2 border-dotted"
            style={{ left: `${run.end}%`, width: `${run.waitsUntil - run.end}%` }}
          />
        ) : null}
        <span
          className={cx(
            "absolute top-1/2 h-0.5 -translate-y-1/2",
            quick ? "bg-solar" : "bg-muted-foreground"
          )}
          style={{ left: `${due}%`, width: `${run.end - due}%` }}
        />
        <span
          className={cx(
            "bg-card absolute top-1/2 size-2.5 -translate-1/2 rounded-full border-2",
            quick ? "border-solar" : "border-muted-foreground"
          )}
          style={{ left: `${due}%` }}
        />
        {breakAt ? (
          <span
            className="bg-card absolute -inset-y-1 w-1.5 -translate-x-1/2 -skew-x-12 border-x"
            style={{ left: `${breakAt}%` }}
          />
        ) : null}
        <span
          className={cx(
            "absolute top-1/2 grid size-5 -translate-1/2 place-items-center rounded-full",
            quick ? "bg-solar text-stone-950" : "bg-muted-foreground text-card"
          )}
          style={{ left: `${run.end}%` }}
        >
          <Outcome className="size-3" strokeWidth={3} />
        </span>
      </div>
    </div>
  );
}

function OutageTimeline({ outage }: { outage: Outage }) {
  return (
    <div className="bg-card rounded-xl border p-4 @2xl:p-5">
      <h3 className="mb-4 font-medium">{outage.title}</h3>
      <div className="space-y-4">
        <RunTrack outage={outage} run={outage.later} quick />
        <RunTrack outage={outage} run={outage.scheduler} />
      </div>
      <div aria-hidden className="text-muted-foreground relative mx-px mt-2 h-4 text-xs leading-4">
        {outage.ticks.map(({ at, label }) => (
          <span key={label} className="absolute -translate-x-1/2" style={{ left: `${at}%` }}>
            {label}
          </span>
        ))}
      </div>
      <p
        aria-hidden
        className="text-muted-foreground mt-4 flex items-center gap-2 border-t pt-3 text-xs"
      >
        <span className={cx("h-3 w-5 rounded-[3px] border", OFFLINE_HATCH)} />
        Offline
      </p>
    </div>
  );
}

export function OutageTimelines() {
  return (
    <div className="@container">
      <div className="grid gap-4 @2xl:grid-cols-2">
        <OutageTimeline outage={HOME_ASSISTANT_OFF} />
        <OutageTimeline outage={HEATER_OFFLINE} />
      </div>
    </div>
  );
}

function Question({ children, className }: { children: ReactNode; className: string }) {
  return (
    <div
      className={cx(
        "bg-muted/60 grid min-h-20 place-items-center rounded-xl border px-2 text-center text-sm leading-snug font-medium text-balance",
        className
      )}
    >
      {children}
    </div>
  );
}

function Answer({
  name,
  hint,
  icon: Icon,
  quick,
  className,
}: {
  name: string;
  hint: string;
  icon: LucideIcon;
  quick?: boolean;
  className: string;
}) {
  return (
    <div
      className={cx(
        "flex min-h-20 flex-col items-center justify-center rounded-xl border px-2 py-3 text-center",
        quick ? "border-solar bg-solar/12" : "border-muted-foreground/50 bg-card",
        className
      )}
    >
      <p className="flex items-center gap-1.5 font-semibold">
        <Icon
          aria-hidden
          className={cx(
            "hidden size-4 @xs:block",
            quick ? "text-solar-ink" : "text-muted-foreground"
          )}
        />
        {name}
      </p>
      <p className="text-muted-foreground mt-0.5 text-xs leading-snug text-balance">{hint}</p>
    </div>
  );
}

function Branch({
  label,
  onPhone,
  className,
}: {
  label: "Yes" | "No";
  onPhone: "down" | "right";
  className: string;
}) {
  const down = onPhone === "down";
  return (
    <div className={cx("relative grid place-items-center", className)}>
      <span
        aria-hidden
        className={cx(
          "bg-muted-foreground/50 text-muted-foreground absolute",
          down
            ? "inset-y-1 left-1/2 w-px @2xl:inset-x-1 @2xl:inset-y-auto @2xl:top-1/2 @2xl:h-px @2xl:w-auto"
            : "inset-x-1 top-1/2 h-px @2xl:inset-x-auto @2xl:inset-y-1 @2xl:left-1/2 @2xl:h-auto @2xl:w-px"
        )}
      >
        <svg
          viewBox="0 0 6 8"
          className={cx(
            "absolute h-2 w-1.5",
            down
              ? "bottom-0 left-1/2 -translate-x-1/2 rotate-90 @2xl:top-1/2 @2xl:right-0 @2xl:bottom-auto @2xl:left-auto @2xl:translate-x-0 @2xl:-translate-y-1/2 @2xl:rotate-0"
              : "top-1/2 right-0 -translate-y-1/2 @2xl:top-auto @2xl:right-auto @2xl:bottom-0 @2xl:left-1/2 @2xl:-translate-x-1/2 @2xl:translate-y-0 @2xl:rotate-90"
          )}
        >
          <path d="M1 1 5 4 1 7" fill="none" stroke="currentColor" strokeWidth="1.25" />
        </svg>
      </span>
      <span className="bg-card text-muted-foreground relative px-1 text-xs font-medium">
        {label}
      </span>
    </div>
  );
}

export function WhichOne() {
  return (
    <div className="@container">
      <div className="bg-card grid grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,1fr)] grid-rows-[auto_3.5rem_auto_3.5rem_auto] rounded-xl border p-4 @2xl:grid-cols-[1fr_4.5rem_1fr_4.5rem_1fr] @2xl:grid-rows-[auto_3.5rem_auto] @2xl:p-6">
        <Question className="col-start-1 row-start-1">Just this once?</Question>
        <Branch
          label="Yes"
          onPhone="right"
          className="col-start-2 row-start-1 @2xl:col-start-1 @2xl:row-start-2"
        />
        <Answer
          name="Later"
          hint="Heater off tonight"
          icon={Clock3}
          quick
          className="col-start-3 row-start-1 @2xl:col-start-1 @2xl:row-start-3"
        />
        <Branch
          label="No"
          onPhone="down"
          className="col-start-1 row-start-2 @2xl:col-start-2 @2xl:row-start-1"
        />
        <Question className="col-start-1 row-start-3 @2xl:col-start-3 @2xl:row-start-1">
          Same time, daily or weekly?
        </Question>
        <Branch
          label="Yes"
          onPhone="right"
          className="col-start-2 row-start-3 @2xl:col-start-3 @2xl:row-start-2"
        />
        <Answer
          name="Either"
          hint="Both can repeat"
          icon={Check}
          className="col-start-3 row-start-3"
        />
        <Branch
          label="No"
          onPhone="down"
          className="col-start-1 row-start-4 @2xl:col-start-4 @2xl:row-start-1"
        />
        <Answer
          name="Scheduler"
          hint="Workdays, sunrise, conditions"
          icon={CalendarClock}
          className="col-start-1 row-start-5 @2xl:col-start-5 @2xl:row-start-1"
        />
      </div>
    </div>
  );
}
