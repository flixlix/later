import { Link, createFileRoute } from "@tanstack/react-router";
import { Check, Minus } from "lucide-react";

import {
  Downloads,
  Forms,
  OutageTimelines,
  PhoneSteps,
  WhichOne,
} from "../components/comparison-charts";
import { DocsPage } from "../components/docs-page";
import { PageHeader, Prose, Section } from "../components/docs";
import { pageHead } from "../lib/head";
import { PAGE, SCHEDULER_CARD_URL, SCHEDULER_URL } from "../lib/site";

const page = PAGE.comparison;

export const Route = createFileRoute("/comparison")({
  head: () => pageHead(page),
  component: Comparison,
});

type Support = { has: boolean; detail?: string };

const ROWS: { topic: string; later: Support; scheduler: Support }[] = [
  { topic: "Card included", later: { has: true }, scheduler: { has: false } },
  {
    topic: "Native feel on iOS",
    later: { has: true, detail: "Time wheel, bottom sheet" },
    scheduler: { has: false },
  },
  { topic: "Suggests the action", later: { has: true }, scheduler: { has: false } },
  { topic: "“In 30 minutes”", later: { has: true }, scheduler: { has: false } },
  { topic: "Undo after scheduling", later: { has: true }, scheduler: { has: false } },
  { topic: "Missed one-off runs late", later: { has: true }, scheduler: { has: false } },
  { topic: "Failed runs in the logbook", later: { has: true }, scheduler: { has: false } },
  {
    topic: "Runs once",
    later: { has: true, detail: "By default" },
    scheduler: { has: true, detail: "Change an option" },
  },
  {
    topic: "Repeats",
    later: { has: true, detail: "Daily or weekly" },
    scheduler: { has: true, detail: "Any days, date ranges" },
  },
  { topic: "Sun times and conditions", later: { has: false }, scheduler: { has: true } },
  { topic: "Time slots", later: { has: false }, scheduler: { has: true } },
  { topic: "Pause", later: { has: false }, scheduler: { has: true } },
];

function SupportCell({ support: { has, detail } }: { support: Support }) {
  const Icon = has ? Check : Minus;
  return (
    <td>
      <span className="flex items-start gap-2">
        <Icon
          aria-hidden
          className={
            has
              ? "text-solar-ink size-[1.3em] shrink-0"
              : "text-muted-foreground/60 size-[1.3em] shrink-0"
          }
          strokeWidth={2.25}
        />
        <span className={detail ? "text-foreground/80" : "sr-only"}>
          {detail ?? (has ? "Yes" : "No")}
        </span>
      </span>
    </td>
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
              <SupportCell support={later} />
              <SupportCell support={scheduler} />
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
        description={
          <>
            You may be familiar with{" "}
            <a
              className="text-foreground decoration-solar font-medium underline underline-offset-4"
              href={SCHEDULER_URL}
            >
              Scheduler by nielsfaber
            </a>{" "}
            and be asking yourself right now: isn't this the same? Well, not quite. Scheduler runs
            your weekly routine. Later is for the quick one-off you set on your phone and forget
            about.
          </>
        }
      />

      <Section
        id="on-the-phone"
        title="Quicker on the phone"
        description="“Heater off at 20:00, just tonight”, while the heater is on."
      >
        <PhoneSteps />
        <Prose>
          <p>
            No action to pick, no option to change.{" "}
            <Link to="/" hash="try-it">
              Try it
            </Link>
          </p>
        </Prose>
      </Section>

      <Section
        id="design"
        title="Modern, and built around you"
        description="Pick a device, and Later suggests what to do with it."
      >
        <Forms />
        <p className="text-muted-foreground text-xs leading-relaxed">
          Scheduler's picture is from{" "}
          <a className="underline underline-offset-2" href={SCHEDULER_CARD_URL}>
            its README
          </a>
          , by nielsfaber.
        </p>
      </Section>

      <Section id="install" title="One thing to install">
        <Downloads />
      </Section>

      <Section
        id="offline"
        title="When something is offline"
        description="The same one-off, due at 20:00."
      >
        <OutageTimelines />
        <p className="text-muted-foreground text-sm leading-relaxed">
          In Scheduler, a repeating schedule also waits 10 minutes for the heater.
        </p>
      </Section>

      <Section id="side-by-side" title="Side by side">
        <SideBySide />
      </Section>

      <Section id="which-one" title="Which one?">
        <WhichOne />
        <Prose>
          <p>Or run both: routines in Scheduler, tonight's exception in Later.</p>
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
