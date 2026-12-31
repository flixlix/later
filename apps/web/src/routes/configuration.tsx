import { createFileRoute } from "@tanstack/react-router";

import { DocsPage } from "../components/docs-page";
import { CodeBlock, OptionList, PageHeader, Prose, Section } from "../components/docs";
import { LiveCard, type LiveCardConfig } from "../components/live-card";
import { pageHead } from "../lib/head";
import { ADD_FIELDS, CARD_OPTIONS, ID_FIELD, PAGE } from "../lib/site";

const page = PAGE.configuration;

export const Route = createFileRoute("/configuration")({
  head: () => pageHead(page),
  component: Configuration,
});

const LANGUAGES =
  "Catalan, Czech, Danish, Dutch, English, Finnish, French, German, Hindi, Italian, Polish, Portuguese (Portugal and Brazil), Russian, Slovak, Spanish, Swedish and Ukrainian";

const HEATING: LiveCardConfig = {
  type: "custom:later-card",
  title: "Heating",
  entities: ["climate.office", "switch.heater"],
};

function Configuration() {
  return (
    <DocsPage page={page}>
      <PageHeader
        eyebrow="Reference"
        title="Configuration"
        description={
          <>
            Every card option and service field, what it does and its default. Required fields are
            marked with <span className="text-destructive">*</span>.
          </>
        }
      />

      <Section
        id="card"
        title="Card"
        description="Set in the card's UI editor or in YAML. The options Home Assistant has for every card, such as visibility and grid_options, work too."
      >
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0 space-y-4">
            <OptionList options={CARD_OPTIONS} />
            <CodeBlock
              label="example.yaml"
              code={`
type: custom:later-card
title: Heating
entities:
  - climate.office
  - switch.heater
`}
            />
          </div>
          <LiveCard config={HEATING} className="mx-auto" />
        </div>

        <Section id="using-the-card" title="Using the card" level={3}>
          <Prose>
            <ul>
              <li>
                Pending schedules are listed soonest first, with the target, the action, the due
                time and the day, or how long until then if that is today. One whose device is
                unavailable at the due time says it is waiting for it. Once one repeats, they are
                grouped by what happens after a run: once, every day, every week. Times are in the
                Home Assistant time zone, on your 12- or 24-hour setting.
              </li>
              <li>
                <strong>Schedule an action</strong> opens the form: a sheet on a phone, a dialog
                elsewhere. Pick an entity, an action (on or off, a climate entity's mode and
                temperature, open or close, run), a time and one of the next seven days, then press
                Schedule.
              </li>
              <li>
                The form <strong>suggests the likely action</strong>: the opposite of what the
                entity does now. For a climate entity that is off, that is the mode and temperature
                it last ran with.
              </li>
              <li>
                <strong>More options</strong> has in 15, 30 or 60 minutes, any date, repeating every
                day or every week, a name, and any other service with data.
              </li>
              <li>
                <strong>Click a schedule</strong> to edit it in the same form. A schedule with the
                default name is renamed to match the change; a name you picked stays.
              </li>
              <li>
                <strong>✕</strong> cancels a schedule without running it. One that ran shows a
                check, or a warning if its action failed, for a moment and then leaves the list.
              </li>
            </ul>
          </Prose>
        </Section>

        <Section id="languages" title="Languages" level={3}>
          <Prose>
            <p>
              The card speaks your Home Assistant language: {LANGUAGES}. Anything else falls back to
              English. The integration's setup, services and errors are translated into the same
              languages.
            </p>
          </Prose>
        </Section>
      </Section>

      <Section
        id="services"
        title="Services"
        description="Call them from automations, scripts or Developer tools → Actions."
      >
        <Section
          id="later-add"
          title="later.add"
          level={3}
          description="Creates a schedule and returns it."
        >
          <OptionList options={ADD_FIELDS} />
          <CodeBlock
            label="example.yaml"
            code={`
action: later.add
data:
  entity_id: climate.office
  service: climate.set_temperature
  data:
    temperature: 17
  in: 45
response_variable: schedule
`}
          />
        </Section>
        <Section
          id="later-cancel"
          title="later.cancel"
          level={3}
          description="Deletes a pending schedule without running it."
        >
          <OptionList options={ID_FIELD} />
        </Section>
        <Section
          id="later-run-now"
          title="later.run_now"
          level={3}
          description={
            <>
              Runs a pending schedule now, then deletes it; a repeating schedule keeps its next due
              time. Takes the same <code>id</code> as <code>later.cancel</code>.
            </>
          }
        >
          <CodeBlock
            code={`
action: later.run_now
data:
  id: 3f9a1c2e
`}
          />
        </Section>
      </Section>

      <Section
        id="schedule"
        title="A schedule"
        description="What later.add returns and the card shows. Stored in .storage/later.storage."
      >
        <CodeBlock
          code={`
id: 3f9a1c2e            # 8 hex characters
name: "Heater: turn off at 20:00"
run_at: "2026-11-21T19:00:00+00:00"      # due time, UTC
created_at: "2026-11-21T18:12:04+00:00"  # UTC
service: switch.turn_off
data: {}
entity_id: switch.heater # or null
repeat: null             # daily, weekly, or null: deleted after it ran
source: service          # or card
user_id: null            # who created or last edited it, or null: an automation
`}
        />
      </Section>

      <Section id="events" title="Events and logbook">
        <Prose>
          <p>
            After each run Home Assistant fires a <code>later_ran</code> event (with{" "}
            <code>late</code>, <code>success</code> and <code>error</code>) and the logbook shows it
            on the target entity.
          </p>
        </Prose>
      </Section>

      <Section id="websocket" title="Websocket API">
        <Prose>
          <p>
            The card uses <code>later/list</code>, <code>later/add</code> (the fields of{" "}
            <code>later.add</code>), <code>later/update</code> (<code>schedule_id</code> and the
            fields of <code>later.add</code>), <code>later/cancel</code> (<code>schedule_id</code>)
            and <code>later/subscribe</code>, which sends the pending list and the mode and
            temperature each climate entity last ran with at once, and the list again after every
            change, with the change type: <code>created</code>, <code>updated</code>,{" "}
            <code>cancelled</code>, <code>ran</code>, <code>late_ran</code> or <code>failed</code>.
          </p>
        </Prose>
      </Section>
    </DocsPage>
  );
}
