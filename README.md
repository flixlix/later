<img src="docs/brand/icon.svg" alt="" width="96" align="right">

# Later

Scheduled actions for Home Assistant: "turn off the heater at 20:00", "turn this off in 30 minutes". A schedule runs once, then deletes itself, unless you let it repeat every day or every week. There is no pause and no "what now?" after it runs.

Later is a Home Assistant integration that ships its own dashboard card. It is not an automation, and it creates no entity per schedule.

This README is the documentation until the docs site (`apps/web`) has its own domain.

## Install

Needs Home Assistant 2026.3 or newer. The card is part of the integration: no separate card download, no dashboard resource.

### HACS

1. Open Later in HACS with the button, or search for **Later** in HACS.

   [![Open Later in HACS on your Home Assistant](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=flixlix&repository=later&category=integration)

2. Download Later and restart Home Assistant.
3. [Add the integration](https://my.home-assistant.io/redirect/config_flow_start/?domain=later): Settings → Devices & services → Add integration → Later. It has no options.
4. Add the **Later** card to a dashboard (`type: custom:later-card`). Reload the browser once if it is not listed yet.

### Manual

1. Download `later.zip` from the latest [release](https://github.com/flixlix/later/releases/latest).
2. Unpack it into `<config>/custom_components/later`, so that `manifest.json` is directly in that folder.
3. Restart Home Assistant and add the integration as above.

### How the card gets onto your dashboards

On startup the integration serves `custom_components/later/www/later-card.js` at `/later/later-card.js` and registers it as an extra frontend module, so `custom:later-card` works on every dashboard. If you added a dashboard resource for it by hand, remove it.

## Card

```yaml
type: custom:later-card
title: Heating # optional, default "Later"
entities: # optional, the only entities to choose from; the first is preselected
  - climate.office
  - switch.heater
```

| Option     | Default | Description                                                                                                                  |
| ---------- | ------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `type`     |         | `custom:later-card`                                                                                                          |
| `title`    | `Later` | Card title.                                                                                                                  |
| `entities` |         | The only entities the form offers. The first one is preselected. Without it you can pick any entity Later has an action for. |
| `entity`   |         | Entity preselected in the form, instead of the first of `entities`.                                                          |

All of them can be set in the UI editor. The options Home Assistant has for every card, such as `visibility` and `grid_options` from the editor's Visibility and Layout tabs, work too.

The card lists pending schedules, soonest first: target and action (and the name, if you picked one), due time (`20:00`), and the day (`Tomorrow`) or, today, how long until then (`in 25 min`), or that it is waiting for its device. Once one of them repeats, they are grouped by what happens after a run: **Once**, **Every day**, **Every week**. Times are in the Home Assistant time zone, on your 12- or 24-hour setting. ✕ cancels a schedule without running it. After its run, a schedule that does not repeat shows a check, or a warning if its action failed, for a moment and then leaves the list.

**Schedule an action** opens the form: a sheet at the bottom of the screen on a phone, a dialog elsewhere.

1. **Entity**, in Home Assistant's own picker.
2. **Action**: on or off, a climate entity's modes with a target temperature, open or close for a cover, run for a script or scene. An entity with only one action shows it as text, with nothing to pick. The form suggests the opposite of what the entity does now, or will do after its last pending schedule. For a climate entity that is off, that is the mode and temperature it last ran with, which the integration remembers.
3. **When**: spin the time on a phone, or type it (`0500`) and press Enter on a computer, and tap a day if it is not the next time the clock reads that.

**Schedule** confirms. Afterwards you can undo it for a few seconds.

**More options** has in 15, 30 or 60 minutes, any date, **Repeat** (once, every day or every week; once is the default), a name, and any other service with data.

Click a schedule to edit it in the same form. **Save** keeps its id; a schedule with the default name is renamed to match the change, a name you picked stays.

The card speaks your Home Assistant language: Catalan, Czech, Danish, Dutch, English, Finnish, French, German, Hindi, Italian, Polish, Portuguese (Portugal and Brazil), Russian, Slovak, Spanish, Swedish and Ukrainian; anything else falls back to English. The integration's setup, services and errors are translated into the same languages. Default schedule names (`Heater: turn off at 20:00`) stay English.

Without the integration the card says so and links to HACS. If the integration is installed but not added, it says that instead.

## Services

### `later.add`

Creates a schedule and returns it (`response_variable`).

| Field       | Description                                                                                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `entity_id` | Target entity. Required with `action`.                                                                                                               |
| `action`    | `turn_on`, `turn_off` or `toggle`, called on the entity's domain (`switch.turn_off`). Send either `action` or `service`.                             |
| `service`   | Any service as `domain.service`. Send either `action` or `service`.                                                                                  |
| `data`      | Service data. `entity_id` is added unless `data` has its own.                                                                                        |
| `at`        | `20:00` (today, or tomorrow once it has passed) or a date and time such as `2026-12-24 18:00`, in the Home Assistant time zone. Either `at` or `in`. |
| `in`        | Minutes from now, a whole number above 0. Either `at` or `in`.                                                                                       |
| `repeat`    | `daily` or `weekly`: run again at the same clock time every day or every week. Without it the schedule is deleted after it ran.                      |
| `name`      | Shown in the card and the logbook. Default: `Heater: turn off at 20:00`.                                                                             |

```yaml
action: later.add
data:
  entity_id: switch.heater
  action: turn_off
  at: "20:00"
```

```yaml
action: later.add
data:
  entity_id: climate.office
  service: climate.set_temperature
  data:
    temperature: 17
  in: 45
response_variable: schedule
```

A call with both `at` and `in`, neither, both `action` and `service`, neither, or `action` without `entity_id` is rejected.

### `later.cancel`

Deletes a pending schedule without running it. Field: `id`.

### `later.run_now`

Runs a pending schedule now, then deletes it. A repeating schedule keeps its next due time. It does not wait for an unavailable device. Field: `id`.

## Behaviour

- **Clock times** are in the Home Assistant time zone (Settings → System → General). A clock time that has passed today means tomorrow.
- **Due times are stored in UTC.** "In 30 minutes" becomes a fixed due time when you create the schedule; a restart does not move it.
- **After a run** the action has been called once, a `later_ran` event is fired and shown in the logbook on the target entity, and the schedule is gone, or due again if it repeats. Nothing asks what to do next.
- **Repeating** keeps the clock time in the Home Assistant time zone, also when the clocks change. A day on which that time does not exist (02:30 when the clocks go forward) is skipped.
- **The schedule is deleted, or moved to its next due time, before the action is called,** so each run happens at most once, even if the action restarts Home Assistant.
- **Permissions:** an action runs with the permissions of the user who created the schedule or last edited it. If that user may not call it, or no longer exists, the run fails. Schedules created by an automation have no user and may run any action; so may those created before v0.1.5, until someone edits them.
- **Climate mode and temperature:** for `climate.set_temperature` with an `hvac_mode`, Later calls `climate.set_hvac_mode` first and then sets the temperature, because many climate integrations ignore the mode in `set_temperature`.
- **Offline devices:** if the target is unavailable or missing at the due time, the schedule stays pending for up to 10 minutes, runs as soon as the target is back, and fails if it does not come back. With several targets it runs at once if any of them is available, and counts as failed for the others. Later waits only for services of the target's own domain (`light.turn_on` on a light) and `homeassistant.turn_on`, `turn_off` and `toggle`: others, such as `homeassistant.reload_config_entry`, may be meant for an unavailable entity. `later.run_now` does not wait.
- **Failures** (a target still unavailable or missing, a missing service, an error from the service) are logged with the schedule id, name, service and target. The run is not retried. A schedule that repeats waits for its next due time; any other is deleted: a failed one-off that stays pending forever is worse than a logged miss.

### Restarts and missed runs

Schedules are stored in `.storage/later.storage` (and what climate entities last ran with in `.storage/later.last_active`) and survive restarts. 10 seconds after Home Assistant has started, so entities can come up (one that takes longer is waited for, as above):

- a schedule due in the future is armed for its original due time;
- a schedule whose due time has passed (Home Assistant was down, crashed or lost power) runs once, is logged as late (a warning in the log, `late: true` on the event, "ran … late" in the logbook), and is deleted, or due again at its next usual time if it repeats, however many runs it missed.

"Turn off the heater at 20:00" still turns it off if Home Assistant comes back at 20:30. Later does not ask, and does not need a recorded shutdown time: the due time is enough.

## A schedule

What `later.add` returns, `later/list` lists and the card shows:

```yaml
id: 3f9a1c2e # 8 hex characters
name: "Heater: turn off at 20:00"
run_at: "2026-11-21T19:00:00+00:00" # due time, UTC
created_at: "2026-11-21T18:12:04+00:00" # UTC
service: switch.turn_off
data: {}
entity_id: switch.heater # or null
repeat: null # daily, weekly, or null: deleted after it ran
source: service # or card
user_id: 5d1f0c… # who created or last edited it, or null: an automation
```

## Websocket API

`later/list`, `later/add` (fields of `later.add`), `later/update` (`schedule_id` and the fields of `later.add`; replaces the schedule's action, due time, repeat and name), `later/cancel` (`schedule_id`) and `later/subscribe`, which sends `{type: "list", schedules, last_active}` at once and then `{type, schedule, schedules}` after every change, with `type` one of `created`, `updated`, `cancelled`, `ran`, `late_ran`, `failed`. `last_active` maps each climate entity to the `hvac_mode` and `temperature` it last ran with; when that changes, `{type: "last_active", schedules, last_active}` is sent.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md).

## License

MIT
