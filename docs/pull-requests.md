# Writing a PR body

A PR body exists so a reviewer can judge the change without reconstructing it from the diff. Adapted from Matt Pocock's [`pr`](https://github.com/mattpocock/skills) skill.

## Template

```markdown
Closes #<issue>

## Summary

<one or two sentences on what changes for the user, then the smallest visual that shows the shape of the change>

## Evidence

- **Before:** <screenshot / failing test>
  **After:** <screenshot / passing test>

## Merge danger

**Door:** one-way | two-way
**Blast radius:** <none | docs | tooling | card | integration | stored schedules>: <what could break, and for whom>

## Not in this PR

<what was deliberately left out, and why>
```

Skip preambles and use the vocabulary from [`CONTEXT.md`](../CONTEXT.md): schedule, due time, action, shortcut, target, run, late run, cancel, pending list. Drop a section only when it would be empty.

## Length

A reviewer reads the body in under a minute: at most 150 words in the whole body, not counting code blocks and image links. Count them before you post, and again after every edit.

- Summary: at most two sentences, one view and three bullets of one line each.
- Every other section: at most three lines.
- Keep what changes the reviewer's decision. Styling details, how it works and how you got there stay in the diff, the commits and the preview.
- When a PR grows, rewrite the body for the whole change instead of adding a paragraph per commit. Group small changes into one bullet: "Polish: icons, spacing and animations on the home page."
- When the main changes do not fit in three bullets, split the PR. If it has to stay whole, name the three that matter most and sum up the rest in one line.

## Summary

Write the "what" from the issue or the request, not from the diff.

Then pick the smallest view that makes the key point and put it next to the sentence it supports. Keep only the calls, files and fields a reviewer needs to follow it:

- **A service or websocket change:** the call a user or the card makes.

  ```yaml
  action: later.add
  data:
    entity_id: switch.heater
    action: turn_off
    at: "20:00"
  ```

- **A card option:** the YAML a user writes, and what the card does with it.
- **Timing or restart behaviour:** a timeline.

  ```text
  19:55 schedule created, due 20:00
  19:58 Home Assistant stops
  20:30 Home Assistant starts; 10 s later the schedule is deleted and runs, logged as late
  ```

- **Changed logic in the integration:** a `diff` of pseudocode in domain words, not the Python.

  ```diff
   on(due time)
     delete the schedule, or move it to its next due time
  -  call the action as Home Assistant
  +  call the action as the schedule's user
  ```

- **Changed card structure:** a `diff` of the element tree, with only the elements that matter.

  ```diff
   <later-card>
     <later-create-form>
       <later-time-fields>
  +    <later-time-wheel>   # phones only
  ```

- **Interaction between card, websocket and timers:** a Mermaid `sequenceDiagram`.
- **Moved files:** a shallow file tree `diff`, one comment per line on what the file owns.

## Evidence

Show a before and an after, and only what you ran or saw yourself. Name any check you skipped or that fails, with the reason.

1. **Screenshots** for anything visual, from the `pnpm hass:up` dashboard or the visual test output: light and dark theme, and a narrow (phone) width. When a visual baseline changed, embed the committed image from both commits, so the pictures survive the merge:

   ```text
   https://raw.githubusercontent.com/flixlix/later/<commit sha>/packages/later-card/src/__screenshots__/later-card.visual.browser.test.ts/<name>.png
   ```

2. **Test runs** where there is nothing to see. Name the test that failed before the fix and passes after, as pseudocode of the scenario:

   ```text
   tests/test_restart.py › missed schedule runs once after startup
     due 20:00, Home Assistant starts 20:30
     before: still pending   after: deleted, ran once, logged late
   ```

## Merge danger

**Door.** A two-way door can be reverted in the next release without users noticing. A one-way door cannot. In this repo, one-way doors are:

- the storage format in `.storage/later.storage` (needs a migration)
- a service name, field or default (users have them in automations)
- a websocket command or event shape (an old card in a browser cache talks to a new integration)
- a card option name, its YAML shape or its default
- anything marked `breaking:` in the changeset

**Blast radius.** Lead with the widest area the change reaches, then say what could break there: schedules stored by an older version, schedules due during a restart, automations calling the services, the card in light/dark themes and on a phone.

## Not in this PR

List what a reviewer might expect and will not find, one line each, with the reason.
