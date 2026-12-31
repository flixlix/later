import { Link, createFileRoute } from "@tanstack/react-router";

import { DocsPage } from "../components/docs-page";
import { PageHeader, Prose, Section, cx } from "../components/docs";
import { pageHead } from "../lib/head";
import { PAGE, SCHEDULER_CARD_URL, SCHEDULER_URL } from "../lib/site";

const page = PAGE.comparison;

export const Route = createFileRoute("/comparison")({
  head: () => pageHead(page),
  component: Comparison,
});

const LATER_STEPS = ["Tap Schedule an action", "Pick the heater", "Spin to 20:00", "Tap Schedule"];

const SCHEDULER_STEPS = [
  "Tap Add",
  "Set 20:00",
  "Tap Add action",
  "Pick Switch",
  "Pick Turn off",
  "Pick the heater",
  "Open the options",
  "Set it to delete itself",
  "Tap Save",
];

const ROWS: { topic: string; later: string; scheduler: string }[] = [
  {
    topic: "Install",
    later: "One download, card included",
    scheduler: "Two downloads: integration and card",
  },
  { topic: "Runs once", later: "By default", scheduler: "If you change an option" },
  { topic: "“In 30 minutes”", later: "Yes", scheduler: "No" },
  {
    topic: "Missed while restarting",
    later: "Runs late",
    scheduler: "Next matching day; time slots catch up",
  },
  {
    topic: "Device offline when due",
    later: "Waits up to 10 minutes",
    scheduler: "About 1 minute for a one-off, 10 if it repeats",
  },
  {
    topic: "Repeats",
    later: "Daily or weekly",
    scheduler: "Any weekdays, workdays, date ranges",
  },
  { topic: "Sun times, conditions, time slots", later: "No", scheduler: "Yes" },
  { topic: "Pause", later: "No", scheduler: "Yes" },
];

function StepCount({ name, steps, quick }: { name: string; steps: string[]; quick?: boolean }) {
  return (
    <div className={cx("bg-card rounded-xl border p-4 sm:p-5", quick && "border-solar")}>
      <h3 className="text-muted-foreground text-sm font-medium">{name}</h3>
      <p className="mt-1 text-2xl font-semibold tracking-[-0.02em]">{steps.length} steps</p>
      <ol className="text-foreground/80 marker:text-muted-foreground mt-4 list-decimal space-y-1.5 pl-5 text-sm">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  );
}

function SideBySide() {
  return (
    <div className="bg-card overflow-hidden rounded-xl border">
      <table className="w-full table-fixed text-left text-[13px] leading-snug sm:text-sm">
        <thead className="bg-muted/50 border-b">
          <tr className="*:px-3 *:py-2.5 *:font-medium sm:*:px-4">
            <th scope="col">
              <span className="sr-only">Feature</span>
            </th>
            <th scope="col">Later</th>
            <th scope="col">Scheduler</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {ROWS.map(({ topic, later, scheduler }) => (
            <tr key={topic} className="align-top *:px-3 *:py-3 sm:*:px-4">
              <th scope="row" className="font-medium">
                {topic}
              </th>
              <td className="text-foreground/80">{later}</td>
              <td className="text-foreground/80">{scheduler}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Comparison() {
  return (
    <DocsPage page={page}>
      <PageHeader
        eyebrow="Compare"
        title="Later or Scheduler?"
        description="Later is for a quick one-off from your phone. Scheduler by nielsfaber is for your weekly routine."
      />

      <Section
        id="on-the-phone"
        title="Quicker on the phone"
        description="“Heater off at 20:00, just tonight”, while the heater is on."
      >
        <div className="grid grid-cols-2 items-start gap-3 sm:gap-4">
          <StepCount name="Later" steps={LATER_STEPS} quick />
          <StepCount name="Scheduler" steps={SCHEDULER_STEPS} />
        </div>
        <Prose>
          <p>
            Later suggests the action, so there is nothing else to pick.{" "}
            <Link to="/" hash="try-it">
              Try it
            </Link>
          </p>
        </Prose>
      </Section>

      <Section id="side-by-side" title="Side by side">
        <SideBySide />
      </Section>

      <Section id="when-scheduler" title="When to use Scheduler">
        <Prose>
          <p>
            For workdays, sunrise, conditions or a heating programme. You can also run both:
            routines in Scheduler, tonight's exception in Later.
          </p>
        </Prose>
        <p className="text-muted-foreground text-xs leading-relaxed">
          Checked in December 2026:{" "}
          <a className="underline underline-offset-2" href={SCHEDULER_URL}>
            scheduler-component
          </a>{" "}
          3.3.9 and{" "}
          <a className="underline underline-offset-2" href={SCHEDULER_CARD_URL}>
            scheduler-card
          </a>{" "}
          4.0.20, default settings.
        </p>
      </Section>
    </DocsPage>
  );
}
