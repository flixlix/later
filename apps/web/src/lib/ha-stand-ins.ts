import {
  mdiBlindsHorizontal,
  mdiCircleOutline,
  mdiCoffeeMaker,
  mdiFan,
  mdiLightbulb,
  mdiPowerPlug,
  mdiScriptText,
  mdiTelevision,
  mdiThermostat,
  mdiToggleSwitchOutline,
} from "@mdi/js";
import { type HomeAssistant } from "custom-card-helpers";
import { css, html, LitElement, type PropertyValues } from "lit";
import { property } from "lit/decorators.js";

// The parts of Home Assistant's frontend the card borrows and the docs have to stand in for: the
// form fields and state icons. Styled with Home Assistant's
// theme variables so they look like the real thing next to the card.

type Selector = Record<string, Record<string, unknown> | undefined>;
type SchemaItem = { name: string; selector: Selector };
type Option = { value: string; label: string };

const isOption = (value: unknown): value is Option =>
  typeof value === "object" && value !== null && "value" in value && "label" in value;

const offers = (selector: Record<string, unknown>, entityId: string): boolean => {
  const { include_entities: included, filter } = selector;
  if (Array.isArray(included)) {
    return included.includes(entityId);
  }
  if (typeof filter === "object" && filter !== null && "domain" in filter) {
    return Array.isArray(filter.domain) && filter.domain.includes(entityId.split(".")[0]);
  }
  return true;
};

/** The object selector's text: one `key: value` per line, as in YAML. */
const objectText = (value: unknown) =>
  typeof value === "object" && value !== null
    ? Object.entries(value)
        .map(
          ([key, field]) => `${key}: ${typeof field === "string" ? field : JSON.stringify(field)}`
        )
        .join("\n")
    : "";

const fieldValue = (event: Event): string => {
  const field = event.target;
  return field instanceof HTMLInputElement ||
    field instanceof HTMLSelectElement ||
    field instanceof HTMLTextAreaElement
    ? field.value
    : "";
};

const parseScalar = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const parseObject = (text: string) =>
  Object.fromEntries(
    text
      .split("\n")
      .map((line) => /^\s*([\w.-]+)\s*:\s*(.*)$/.exec(line))
      .filter((match) => match !== null)
      .map(([, key = "", value = ""]) => [key, parseScalar(value.trim())])
  );

/**
 * `ha-form` with the selectors the card uses: entity, text, select, object, date and time.
 * Reports changes as Home Assistant does: `value-changed` with the whole data in `detail.value`.
 */
class HaForm extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property({ attribute: false }) data: Record<string, unknown> = {};
  @property({ attribute: false }) schema: SchemaItem[] = [];
  @property({ attribute: false }) computeLabel?: (item: SchemaItem) => string;

  private _change(name: string, value: unknown) {
    this.dispatchEvent(
      new CustomEvent("value-changed", {
        detail: { value: { ...this.data, [name]: value } },
        bubbles: true,
        composed: true,
      })
    );
  }

  private _field({ name, selector }: SchemaItem) {
    const value = this.data[name];
    const text = typeof value === "string" || typeof value === "number" ? String(value) : "";
    const onInput = (event: Event) => this._change(name, fieldValue(event));
    if (selector.entity) {
      return this._entityField(text, onInput, selector.entity);
    }
    if (selector.select) {
      const options = Array.isArray(selector.select.options)
        ? selector.select.options.filter(isOption)
        : [];
      return html`<input list="options" .value=${text} @change=${onInput} />
        <datalist id="options">
          ${options.map((option) => html`<option value=${option.value}></option>`)}
        </datalist>`;
    }
    if (selector.object) {
      return html`<textarea
        rows="3"
        placeholder="temperature: 18"
        .value=${objectText(value)}
        @change=${(event: Event) => this._change(name, parseObject(fieldValue(event)))}
      ></textarea>`;
    }
    if (selector.date || selector.time) {
      return html`<input
        type=${selector.date ? "date" : "time"}
        .value=${selector.time ? text.slice(0, 5) : text}
        @change=${onInput}
      />`;
    }
    return html`<input .value=${text} @input=${onInput} />`;
  }

  private _entityField(
    text: string,
    onInput: (event: Event) => void,
    selector: Record<string, unknown>
  ) {
    const entities = Object.values(this.hass?.states ?? {})
      .filter((entity) => offers(selector, entity.entity_id))
      .toSorted((a, b) =>
        String(a.attributes.friendly_name).localeCompare(String(b.attributes.friendly_name))
      );
    return html`<select @change=${onInput}>
      <option value="" ?selected=${!text}></option>
      ${entities.map(
        (entity) =>
          html`<option value=${entity.entity_id} ?selected=${entity.entity_id === text}>
            ${entity.attributes.friendly_name ?? entity.entity_id}
          </option>`
      )}
    </select>`;
  }

  render() {
    return this.schema.map(
      (item) =>
        html`<label>
          <span class="label">${this.computeLabel?.(item) ?? item.name}</span>
          ${this._field(item)}
        </label>`
    );
  }

  static styles = css`
    :host {
      display: block;
    }
    label {
      display: flex;
      flex-direction: column;
      padding: 6px 12px 0;
      border-bottom: 1px solid var(--secondary-text-color);
      border-radius: 4px 4px 0 0;
      background: var(--input-fill-color, #f5f5f5);
    }
    label:focus-within {
      border-bottom: 2px solid var(--primary-color);
    }
    label:focus-within .label {
      color: var(--primary-color);
    }
    .label {
      color: var(--secondary-text-color);
      font-size: var(--ha-font-size-s, 12px);
    }
    input,
    select,
    textarea {
      box-sizing: border-box;
      width: 100%;
      min-height: 36px;
      padding: 4px 0 8px;
      border: none;
      background: none;
      color: var(--primary-text-color);
      font: inherit;
      font-size: var(--ha-font-size-l, 16px);
      outline: none;
      color-scheme: inherit;
    }
    textarea {
      resize: vertical;
      font-family: var(--ha-font-family-code, monospace);
      font-size: var(--ha-font-size-m, 14px);
    }
    select option {
      background: var(--card-background-color);
    }
  `;
}

const DOMAIN_ICONS: Record<string, string> = {
  light: mdiLightbulb,
  switch: mdiPowerPlug,
  fan: mdiFan,
  climate: mdiThermostat,
  cover: mdiBlindsHorizontal,
  media_player: mdiTelevision,
  script: mdiScriptText,
  input_boolean: mdiToggleSwitchOutline,
};

const ACTIVE_COLORS: Record<string, string> = {
  light: "var(--state-light-active-color)",
  switch: "var(--state-switch-active-color)",
  fan: "var(--state-fan-active-color)",
  climate: "var(--state-climate-heat-color)",
  input_boolean: "var(--state-active-color)",
};

const INACTIVE = new Set(["off", "closed", "idle", "standby", "unavailable"]);

/** `ha-state-icon`: the entity's icon or its domain's, coloured while it is on. */
class HaStateIcon extends LitElement {
  @property({ attribute: false }) stateObj?: {
    entity_id: string;
    state: string;
    attributes: Record<string, unknown>;
  };

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("stateObj")) {
      const domain = this.stateObj?.entity_id.split(".")[0] ?? "";
      const active = this.stateObj && !INACTIVE.has(this.stateObj.state);
      this.style.color = (active ? ACTIVE_COLORS[domain] : undefined) ?? "var(--state-icon-color)";
    }
  }

  render() {
    const domain = this.stateObj?.entity_id.split(".")[0] ?? "";
    const icon = this.stateObj?.entity_id === "switch.coffee_machine" ? mdiCoffeeMaker : undefined;
    return html`<ha-svg-icon
      .path=${icon ?? DOMAIN_ICONS[domain] ?? mdiCircleOutline}
    ></ha-svg-icon>`;
  }

  static styles = css`
    :host {
      display: inline-flex;
    }
  `;
}

/** Defined before `defineHaElements`, which then keeps these and adds the rest. */
export function defineDocsHaElements(): void {
  const elements: [string, CustomElementConstructor][] = [
    ["ha-form", HaForm],
    ["ha-state-icon", HaStateIcon],
  ];
  for (const [tag, element] of elements) {
    if (!customElements.get(tag)) {
      customElements.define(tag, element);
    }
  }
}
