# later-card

## 0.1.6

### Patch Changes

- **New:** The form's days fit on one line, also on a phone, and its button always reads **Schedule** (or **Save** when editing) instead of repeating the action and time. ([#44](https://github.com/flixlix/later/pull/44))

- **New:** An entity with only one action, such as a script or scene, shows it as plain text in the form instead of a big button with nothing to choose. ([#47](https://github.com/flixlix/later/pull/47))

- **New:** Schedules slide into the list when added and fold away when cancelled. One that ran shows a check first, or a warning if its action failed, so you see why it leaves. ([#44](https://github.com/flixlix/later/pull/44))

- **New:** A schedule whose device is unavailable when it is due waits for it for up to 10 minutes and runs once it is back. If it stays away, the run is reported as failed; before, it was reported as done although nothing happened. ([#49](https://github.com/flixlix/later/pull/49))

## 0.1.5

### Patch Changes

- **Fix:** Later asks for Home Assistant 2026.3 or newer. It does not load on older versions, although HACS offered it there. ([#41](https://github.com/flixlix/later/pull/41))

- **Fix:** A schedule runs with the permissions of the user who created or last edited it, so it can no longer be used to run actions only admins may call. Schedules from automations and existing ones run as before. ([#41](https://github.com/flixlix/later/pull/41))

## 0.1.4

### Patch Changes

- **Fix:** The card accepts the options Home Assistant has for every card, such as `visibility` and `grid_options`, instead of showing "Configuration error". The UI editor keeps them, and with a fixed number of rows the list scrolls. ([#38](https://github.com/flixlix/later/pull/38))

## 0.1.3

### Patch Changes

- **New:** The list says each thing once: target and action on the left, time and day on the right. When a schedule repeats, the list is grouped into once, every day and every week. ([#35](https://github.com/flixlix/later/pull/35))

- **Fix:** The picked action's text and icon are white like Home Assistant's own buttons, also in themes that set a dark `--text-primary-color`. ([#30](https://github.com/flixlix/later/pull/30))

- **New:** A schedule can repeat every day or every week, under **More options** in the card or with `repeat: daily` in `later.add`. By default it is still deleted after it ran. ([#35](https://github.com/flixlix/later/pull/35))

## 0.1.2

### Patch Changes

- **Maintenance:** Each release comes with `later.zip`, which HACS installs and which you can unpack for a manual install. ([#28](https://github.com/flixlix/later/pull/28))

## 0.1.1

### Patch Changes

- **New:** New card option `entities` limits the entities you can choose from; the first one is preselected. ([#26](https://github.com/flixlix/later/pull/26))

- **Fix:** The card no longer shows "Configuration error" when the browser runs its script before Home Assistant's own. ([#27](https://github.com/flixlix/later/pull/27))

- **New:** The card's buttons and "When" chips are Home Assistant's own (`ha-button`, `ha-filter-chip`), so they look and feel like the rest of Home Assistant. ([#10](https://github.com/flixlix/later/pull/10))

- **New:** Scheduling takes a few taps: pick on, off or a climate mode with its temperature, spin or type the time, tap the day, confirm. On a phone the form is a sheet at the bottom of the screen, elsewhere a dialog in one column. ([#26](https://github.com/flixlix/later/pull/26))

- **New:** Later remembers the mode and temperature each climate entity last ran with and suggests them when you schedule it to switch on. ([#26](https://github.com/flixlix/later/pull/26))

- **Fix:** `climate.set_temperature` with an `hvac_mode` also switches on climate devices whose integration ignores the mode: Later sets the mode first, then the temperature. ([#26](https://github.com/flixlix/later/pull/26))

## 0.1.0

### Minor Changes

- **New:** The Later card: pick an entity, turn on/off/toggle or any service, and "in 15/30/60 min", custom minutes or a clock time. Pending schedules are listed with their due time and can be cancelled. Loaded on every dashboard by the integration. ([#7](https://github.com/flixlix/later/pull/7))

- **New:** The Later integration: one-off schedules that run a service once at a clock time or in N minutes, then delete themselves. Missed schedules run once after a restart. Services `later.add`, `later.cancel`, `later.run_now`. ([#7](https://github.com/flixlix/later/pull/7))

### Patch Changes

- **New:** The card schedules on any day: "Date & time" picks a date and a time, and says when that is ("Runs tomorrow 07:30, in 12 h"). Times already past are refused. ([#7](https://github.com/flixlix/later/pull/7))

- **Fix:** A new schedule shows the right countdown at once ("in 15 min", not "in 16 min"), and countdowns change exactly when the minute does. ([#7](https://github.com/flixlix/later/pull/7))

- **New:** The card creates and edits schedules in a dialog instead of growing the card, with the action and the due time in visibly separate sections. ([#7](https://github.com/flixlix/later/pull/7))

- **New:** Click a schedule in the card to edit its action, due time or name. A default name follows the change; a name you picked stays. ([#7](https://github.com/flixlix/later/pull/7))

- **Fix:** Entities, services, dates, times, minutes and names picked in the card's form now stick; before, every Home Assistant field in it ignored what you picked. ([#7](https://github.com/flixlix/later/pull/7))

- **Fix:** The card shows and picks every time in the Home Assistant time zone, on your 12- or 24-hour setting, so the list, the form and default names like "Heater: turn off at 16:12" agree. ([#7](https://github.com/flixlix/later/pull/7))

- **New:** Later has its own logo on its integration page in Home Assistant. ([#7](https://github.com/flixlix/later/pull/7))

- **New:** The card and the integration speak your Home Assistant language in the 17 languages of power-flow-card-plus besides English, from Catalan to Ukrainian. Anything else falls back to English. ([#7](https://github.com/flixlix/later/pull/7))
