# Domain glossary

- **Schedule**: one pending action. It has an id, a name, a due time, a service, service data and optionally a target entity and a repeat. It runs once and is then deleted, unless it repeats.
- **Due time** (`run_at`): when a schedule runs, stored as a UTC ISO-8601 timestamp. "In 30 minutes" is turned into a due time when the schedule is created, never stored as a delay.
- **Repeat** (`repeat`): `daily` or `weekly`: after a run the schedule stays pending, due at the same clock time the next day or week. Without it (`null`) the schedule is deleted.
- **Created at** (`created_at`): when the schedule was created, UTC.
- **Action**: the Home Assistant service call a schedule makes: `service` (`domain.service`) and `data`.
- **Shortcut**: turn on, turn off or toggle for the target's domain (`switch.turn_off`), as opposed to picking any service.
- **Choice**: one button of the form's action row, such as On, Heat or Open. It stands for a service and its data.
- **Last active**: the mode and target temperature a climate entity last ran with. The integration remembers it so that switching the entity on can offer the same again.
- **Target** (`entity_id`): the entity a schedule acts on. Optional: a schedule can call any service with its own data.
- **Source**: who created the schedule, `card` or `service`.
- **User** (`user_id`): who created the schedule or last edited it. Its action runs with their permissions; without one (an automation created it) it runs as Home Assistant itself.
- **Run**: calling the action. A schedule is deleted, or moved to its next due time if it repeats, before its action is called, so each run happens at most once, even if the action restarts Home Assistant.
- **Wait**: a due schedule whose target is unavailable or missing stays pending for up to 10 minutes. It runs once the target is back, or fails.
- **Late run**: a run after the due time because Home Assistant was not running then, or because it waited for its target. Missed schedules run once, shortly after startup, and are logged as late.
- **Edit**: replace a pending schedule's action, due time, repeat and name (`later/update`); it keeps its id and created at.
- **Cancel**: delete a schedule without running it.
- **Pending list**: every schedule not yet run or cancelled, sorted by due time.
- **Subscription**: the websocket feed (`later/subscribe`) that pushes the pending list and last active climates to the card whenever they change.
