import { createFileRoute } from "@tanstack/react-router";

import { DocsPage } from "../components/docs-page";
import { PageHeader, Prose, Section } from "../components/docs";
import { pageHead } from "../lib/head";
import { PAGE, SCHEDULER_CARD_URL, SCHEDULER_URL } from "../lib/site";

const page = PAGE.comparison;

export const Route = createFileRoute("/comparison")({
  head: () => pageHead(page),
  component: Comparison,
});

const ROWS: { topic: string; later: string; scheduler: string }[] = [
  {
    topic: "Unless you change it",
    later: "Runs once, then deletes itself.",
    scheduler: "Runs every day until you turn it off.",
  },
  {
    topic: "Repeats",
    later: "Every day or every week.",
    scheduler: "Any weekdays, workdays or weekends, within a date range if you like.",
  },
  {
    topic: "When",
    later: "A clock time, a date and time, or in a number of minutes.",
    scheduler: "A clock time, or an offset from sunrise or sunset.",
  },
  {
    topic: "Actions",
    later: "One action on one entity, or any service with data.",
    scheduler: "Several entities at once, and different actions through the day.",
  },
  {
    topic: "Conditions",
    later: "None.",
    scheduler: "The state of other entities, combined with and / or.",
  },
  {
    topic: "Home Assistant was down at the due time",
    later: "Runs once, 10 seconds after startup, logged as late.",
    scheduler:
      "Waits for the next matching day. With time slots, the slot that is active after startup is applied.",
  },
  {
    topic: "The device is unavailable at the due time",
    later: "Calls the action once and doesn't wait for the device.",
    scheduler:
      "Waits for the device: about 10 minutes if the schedule repeats, 1 minute if it deletes itself, or until the time slot ends.",
  },
  {
    topic: "Pause a schedule",
    later: "No. Cancel it, or edit it.",
    scheduler: "Yes, each schedule has a switch.",
  },
  {
    topic: "Entities",
    later: "None.",
    scheduler: "One switch per schedule, which automations can read and toggle.",
  },
  {
    topic: "Permissions",
    later:
      "Those of the user who created or last edited the schedule. One made by an automation has no user.",
    scheduler: "Runs without a user, so no user's limits apply.",
  },
  {
    topic: "Install",
    later: "One download, with the card inside.",
    scheduler: "Two downloads: the integration and the card.",
  },
];

function SideBySide() {
  return (
    <div className="bg-card overflow-hidden rounded-xl border text-sm leading-relaxed">
      <div
        aria-hidden
        className="bg-muted/50 hidden gap-x-6 border-b px-4 py-2.5 font-medium sm:grid sm:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)]"
      >
        <span />
        <span>Later</span>
        <span>Scheduler</span>
      </div>
      <ul className="divide-y">
        {ROWS.map(({ topic, later, scheduler }) => (
          <li
            key={topic}
            className="grid gap-x-6 gap-y-2 px-4 py-3.5 sm:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)]"
          >
            <h3 className="font-medium text-pretty">{topic}</h3>
            <p className="text-foreground/80 text-pretty">
              <span className="text-muted-foreground block text-xs sm:sr-only">Later: </span>
              {later}
            </p>
            <p className="text-foreground/80 text-pretty">
              <span className="text-muted-foreground block text-xs sm:sr-only">Scheduler: </span>
              {scheduler}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Comparison() {
  return (
    <DocsPage page={page}>
      <PageHeader
        eyebrow="Compare"
        title="Later or Scheduler?"
        description={
          <>
            Scheduler by nielsfaber runs your weekly routine. Later is for the thing you want done
            once: “heater off at 20:00”, tonight only. If you mostly need routines, use Scheduler.
          </>
        }
      />

      <Section id="why-later" title="What Later does better">
        <Prose>
          <ul>
            <li>
              <strong>Once is the default.</strong> Pick an entity, an action and a time, and the
              schedule deletes itself after it ran. In Scheduler a new schedule repeats every day.
              For a one-off you open its options and set the behaviour after completion to Delete.
            </li>
            <li>
              <strong>A missed one-off still runs.</strong> If Home Assistant was down at 20:00 and
              is back at 20:30, Later turns the heater off at 20:30. In Scheduler, a schedule with a
              single time and no date runs the next day instead, and one set for that date only
              doesn't run at all.
            </li>
            <li>
              <strong>“In 30 minutes” is built in.</strong> Pick 15, 30 or 60 minutes in the card,
              or send any number of minutes to <code>later.add</code>. Scheduler needs a clock time.
            </li>
            <li>
              <strong>It leaves nothing behind.</strong> Later creates no entities. Scheduler
              creates a switch for every schedule.
            </li>
          </ul>
        </Prose>
      </Section>

      <Section id="why-scheduler" title="When to pick Scheduler">
        <Prose>
          <p>Later doesn't do these, and Scheduler does:</p>
          <ul>
            <li>Run on workdays, at weekends or on several weekdays you choose.</li>
            <li>Follow sunrise and sunset.</li>
            <li>Plan a whole day in time slots, such as a heating programme.</li>
            <li>Run only if a condition is met, such as a window being closed.</li>
            <li>Switch a schedule off for the holidays and on again afterwards.</li>
            <li>Wait for a device that is unavailable at the due time.</li>
          </ul>
        </Prose>
      </Section>

      <Section id="side-by-side" title="Side by side">
        <SideBySide />
        <p className="text-muted-foreground text-xs leading-relaxed">
          Checked in December 2026 against{" "}
          <a className="underline underline-offset-2" href={SCHEDULER_URL}>
            scheduler-component
          </a>{" "}
          3.3.9 and{" "}
          <a className="underline underline-offset-2" href={SCHEDULER_CARD_URL}>
            scheduler-card
          </a>{" "}
          4.0.20.
        </p>
      </Section>

      <Section id="both" title="Using both">
        <Prose>
          <p>
            You can install both: they share no services, storage or cards. Keep the weekly heating
            programme in Scheduler and use Later for tonight's exception. Neither knows about the
            other, so if both act on the same device, the last one to run wins.
          </p>
        </Prose>
      </Section>
    </DocsPage>
  );
}
