import { Link, createFileRoute } from "@tanstack/react-router";
import {
  BookOpen,
  CalendarClock,
  Languages,
  type LucideIcon,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Workflow,
} from "lucide-react";

import { DocsPage } from "../components/docs-page";
import {
  BUTTON_OUTLINE,
  BUTTON_PRIMARY,
  CodeBlock,
  HomeAssistantIcon,
  PageLinks,
  Rich,
  Section,
} from "../components/docs";
import { WatchItRun } from "../components/watch-it-run";
import { pageHead } from "../lib/head";
import { trackEvent } from "../lib/analytics";
import { HACS_LINK, PAGE, PAGES } from "../lib/site";

const page = PAGE.overview;

export const Route = createFileRoute("/")({ head: () => pageHead(page), component: Home });

const HIGHLIGHTS: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Power,
    title: "Any action",
    description: "On or off, a climate mode and temperature, or any service with its data.",
  },
  {
    icon: CalendarClock,
    title: "Once, or again",
    description:
      "Runs once by default and leaves nothing behind. Repeats every day or every week if you ask.",
  },
  {
    icon: RotateCcw,
    title: "Survives restarts",
    description: "A schedule missed while Home Assistant was down runs once, late, after startup.",
  },
  {
    icon: Pencil,
    title: "Quick to change",
    description: "Spin the time, tap the day, done. Click a schedule to edit it, ✕ to cancel it.",
  },
  {
    icon: Workflow,
    title: "Made for automations",
    description: "`later.add`, `later.cancel` and `later.run_now`, with no entity per schedule.",
  },
  {
    icon: Languages,
    title: "Speaks your language",
    description: "18 languages, a UI editor, and a card that ships inside the integration.",
  },
];

const BEHAVIOUR = [
  {
    term: "Clock times",
    description:
      "Times are in the Home Assistant time zone. A time that has already passed today means tomorrow.",
  },
  {
    term: "“In 30 minutes”",
    description:
      "The delay becomes a fixed due time when you create the schedule, so a restart does not move it.",
  },
  {
    term: "Repeating schedules",
    description:
      "They run at the same clock time every day or every week, also when the clocks change.",
  },
  {
    term: "Restarts",
    description: "Pending schedules are stored and run at their original time.",
  },
  {
    term: "Missed schedules",
    description:
      "A schedule due while Home Assistant was down runs once, 10 seconds after startup, and is logged as late.",
  },
  {
    term: "Offline devices",
    description:
      "If the device is unavailable at the due time, the schedule waits up to 10 minutes and runs as soon as the device is back. If it doesn't come back, the run fails.",
  },
  {
    term: "Permissions",
    description:
      "A schedule runs with the permissions of the user who created or last edited it. One created by an automation may run any action.",
  },
  {
    term: "Failures",
    description:
      "A device that stays unavailable, a missing entity or service, or an error from the service is logged with the schedule id, target and service. The run is not retried: the schedule is deleted, or waits for its next due time if it repeats.",
  },
];

const FAQ: { question: string; answer: string; link?: { to: string; label: string } }[] = [
  {
    question: "How is this different from an automation?",
    answer:
      "An automation waits for its trigger forever. A schedule has one due time and is gone after it ran, unless you let it repeat. You don't write YAML, give it a trigger or remember to delete it afterwards.",
  },
  {
    question: "Why not use Scheduler by nielsfaber?",
    answer:
      "Scheduler is great for weekly routines. Later is quicker for a one-off from your phone: four steps, and it's gone after it ran.",
    link: { to: PAGE.comparison.path, label: "Compare the two" },
  },
  {
    question: "Why not a timer helper?",
    answer:
      "A timer needs a helper per device and an automation that acts when it finishes. A schedule is the action and its due time in one, created from the dashboard in two taps.",
  },
  {
    question: "What happens if Home Assistant is down at the due time?",
    answer:
      "The schedule runs once, 10 seconds after Home Assistant starts again, and the logbook marks it as late. “Turn off the heater at 20:00” still turns it off at 20:30.",
  },
  {
    question: "Does it repeat?",
    answer:
      "Only if you ask it to: under More options, pick every day or every week. By default a schedule is deleted after it ran.",
  },
];

function Home() {
  return (
    <DocsPage page={page} toc={false}>
      <div className="mb-14 grid grid-cols-1 items-center gap-10 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-12">
        <div className="flex min-w-0 flex-col gap-8">
          <header className="@container">
            <h1 className="text-[clamp(1.25rem,8.8cqi,3.25rem)] leading-[1.1] font-semibold tracking-[-0.035em] whitespace-nowrap">
              <s className="text-muted-foreground after:bg-solar motion-safe:after:animate-strike relative block w-fit no-underline after:absolute after:inset-x-[-0.06em] after:top-[56%] after:h-[0.08em] after:origin-left after:rounded-full after:content-['']">
                Remember to turn it off.
              </s>{" "}
              <span className="block">Later will.</span>
            </h1>
            <p className="text-foreground/75 mt-4 max-w-[52ch] text-[17px] leading-relaxed text-pretty">
              “Turn off the heater at 20:00”, “turn this off in 30 minutes”. Later runs a Home
              Assistant action once, at a time or in a few minutes, then deletes the schedule,
              unless you let it repeat.
            </p>
          </header>
          <div className="flex flex-wrap gap-2">
            <a
              href={HACS_LINK}
              onClick={() => trackEvent("Open in Home Assistant", { link: "hacs" })}
              target="_blank"
              rel="noopener noreferrer"
              className={BUTTON_PRIMARY}
            >
              <HomeAssistantIcon /> Install in Home Assistant
            </a>
            <Link to="/installation" className={BUTTON_OUTLINE}>
              <BookOpen /> Read the guide
            </Link>
          </div>
          <div className="-mt-4 overflow-hidden">
            <ul className="text-muted-foreground -ml-4 flex flex-wrap gap-y-1 text-xs">
              {["Available in HACS", "Home Assistant 2026.3+", "UI & YAML", "18 languages"].map(
                (tag) => (
                  <li
                    key={tag}
                    className="relative pl-4 before:absolute before:left-1.5 before:content-['·']"
                  >
                    {tag}
                  </li>
                )
              )}
            </ul>
          </div>
        </div>
        <WatchItRun className="mx-auto lg:mx-0" />
      </div>

      <Section
        id="try-it"
        title="Try it"
        description="The card above is the real one, with a dozen dummy devices: press + to schedule something, click a schedule to edit it, ✕ to cancel it. Schedules run when they are due, and no real device is touched."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-1 text-sm font-medium">On a dashboard</p>
            <CodeBlock
              code={`
type: custom:later-card
title: Heating
entities:
  - climate.office
  - switch.heater
`}
            />
          </div>
          <div>
            <p className="mb-1 text-sm font-medium">From an automation or Developer tools</p>
            <CodeBlock
              code={`
action: later.add
data:
  entity_id: switch.heater
  action: turn_off
  at: "20:00"
`}
            />
          </div>
        </div>
      </Section>

      <Section id="highlights" title="Highlights">
        <ul className="bg-border grid gap-px overflow-hidden rounded-xl border sm:grid-cols-2 lg:grid-cols-3">
          {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
            <li key={title} className="bg-card p-5">
              <Icon aria-hidden className="text-solar-ink size-5" />
              <h3 className="mt-3 font-medium">{title}</h3>
              <p className="text-muted-foreground [&_code]:bg-muted [&_code]:text-foreground/80 mt-1 text-sm leading-relaxed text-pretty [&_code]:rounded [&_code]:px-1 [&_code]:font-mono [&_code]:text-[12px]">
                <Rich text={description} />
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="how-it-behaves" title="How it behaves">
        <dl className="divide-y border-y text-[15px] leading-relaxed">
          {BEHAVIOUR.map(({ term, description }) => (
            <div key={term} className="grid gap-x-8 py-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
              <dt className="font-medium">{term}</dt>
              <dd className="text-foreground/75 max-w-[68ch] text-pretty">{description}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="faq" title="Common questions">
        <div className="bg-card divide-y overflow-hidden rounded-xl border">
          {FAQ.map((item) => (
            <details key={item.question} className="group">
              <summary className="hover:bg-accent/60 cursor-pointer list-none px-4 py-3.5 font-medium transition-colors -outline-offset-2! [&::-webkit-details-marker]:hidden">
                <span className="flex items-center justify-between gap-4">
                  {item.question}
                  <Plus
                    aria-hidden
                    className="text-muted-foreground size-4 shrink-0 transition-transform duration-200 ease-(--ease-out-strong) group-open:rotate-45"
                  />
                </span>
              </summary>
              <p className="text-foreground/75 max-w-[68ch] px-4 pt-1 pb-4 text-[15px] leading-relaxed text-pretty">
                {item.answer}
                {item.link ? (
                  <>
                    {" "}
                    <Link
                      to={item.link.to}
                      className="text-foreground decoration-solar font-medium underline underline-offset-4"
                    >
                      {item.link.label}
                    </Link>
                  </>
                ) : null}
              </p>
            </details>
          ))}
        </div>
      </Section>

      <Section id="docs" title="What's in the docs">
        <PageLinks
          links={PAGES.slice(1).map((docs) => ({
            to: docs.path,
            title: docs.label,
            description: docs.description,
          }))}
        />
      </Section>
    </DocsPage>
  );
}
