import { html, nothing } from "lit";
import { choicesFor, type Choice, LAST_ACTIVE, numberOf, suggestedTemperature } from "./devices";

export type PickedAction = { choice: Choice; temperature: number };

export const renderActionPicker = (
  entity: string,
  picked: PickedAction,
  onChange: (picked: PickedAction) => void
) => {
  const step = numberOf(entity, "target_temp_step", 0.5);
  const clamp = (value: number) =>
    Math.min(numberOf(entity, "max_temp", 30), Math.max(numberOf(entity, "min_temp", 5), value));
  const nudge = (by: number) =>
    onChange({ ...picked, temperature: clamp(picked.temperature + by) });
  const asLast =
    LAST_ACTIVE[entity]?.mode === picked.choice.key &&
    picked.temperature === suggestedTemperature(entity);
  return html`<div class="choices" role="group" aria-label="Action">
      ${choicesFor(entity).map(
        (choice) =>
          html`<button
            aria-pressed=${choice.key === picked.choice.key ? "true" : "false"}
            @click=${() => onChange({ ...picked, choice })}
          >
            <ha-svg-icon .path=${choice.icon}></ha-svg-icon>${choice.label}
          </button>`
      )}
    </div>
    ${
      picked.choice.hasTemperature
        ? html`<div class="temperature">
            <button aria-label="Colder" @click=${() => nudge(-step)}>−</button>
            <span
              >${picked.temperature.toFixed(1)}°<small
                >${asLast ? "same as last time" : "target"}</small
              ></span
            >
            <button aria-label="Warmer" @click=${() => nudge(step)}>+</button>
          </div>`
        : nothing
    }`;
};
