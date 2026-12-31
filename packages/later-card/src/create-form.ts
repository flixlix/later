import { mdiChevronDown } from "@mdi/js";
import { type HomeAssistant } from "custom-card-helpers";
import { type HassEntity } from "home-assistant-js-websocket";
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { property, query, state } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import {
  type Choice,
  choicesFor,
  nudgedTemperature,
  schedulableDomains,
  suggestedChoice,
  suggestedTemperature,
  temperatureLabel,
  temperatureRange,
} from "./actions";
import { type Localize, localizer } from "./localize";
import { addRequest, type Draft, draftDay, draftOf } from "./request";
import {
  addDays,
  type Clock,
  clockTime,
  dayKey,
  dayLabel,
  dayTile,
  durationLabel,
  hourLabel,
  nextFullHour,
  usesHour12,
} from "./time";
import { type LaterTimeFields } from "./time-fields";
import { type AddRequest, type LastActive, REPEATS, type Schedule } from "./types";

type FormValue = Record<string, unknown>;

const MINUTE_CHIPS = [15, 30, 60];
const DAYS = 7;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const FIVE_MINUTES = Array.from({ length: 12 }, (_, index) => index * 5);

/** Translation keys of the `ha-form` field labels. */
const LABELS: Record<string, string> = {
  entity_id: "form.entity",
  service: "form.other_service",
  data: "form.data",
  date: "form.date",
  time: "form.time",
  name: "form.name",
};

const isRecord = (value: unknown): value is FormValue =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The value an `ha-form` reports in its `value-changed` event: a plain `Event` with `detail`
 * assigned by Home Assistant's `fireEvent`, not a `CustomEvent`.
 */
const formValue = (event: Event): FormValue =>
  "detail" in event && isRecord(event.detail) && isRecord(event.detail.value)
    ? event.detail.value
    : {};

const stringField = (value: FormValue, key: string): string | undefined => {
  const field = value[key];
  return typeof field === "string" && field !== "" ? field : undefined;
};

const timeOf = (hour: number, minute: number): string =>
  `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

/**
 * `<later-create-form>`: pick an entity, an action and when, then confirm. Creates a schedule, or
 * edits `schedule` when given. Hands the payload to `submit` and shows its error, if any.
 */
export class LaterCreateForm extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public submit!: (request: AddRequest) => Promise<void>;
  @property({ attribute: false }) public entity?: string;
  @property({ attribute: false }) public entities?: string[];
  /** The schedule to edit; a new one without. */
  @property({ attribute: false }) public schedule?: Schedule;
  @property({ attribute: false }) public pending: Schedule[] = [];
  @property({ attribute: false }) public lastActive: Record<string, LastActive> = {};
  /** The dashboard's clock: dates and times are picked and shown on it. */
  @property({ attribute: false }) public clock: Clock = { timeZone: "UTC", language: "en" };
  @property({ type: Boolean, reflect: true }) public touch = false;

  @state() private _draft: Draft = { time: "00:00" };
  @state() private _minutes = FIVE_MINUTES;
  @state() private _more = false;
  @state() private _error?: string;
  @state() private _busy = false;
  @query("later-time-fields") private _timeFields?: LaterTimeFields;

  private get _localize(): Localize {
    return localizer(this.clock.language);
  }

  private get _stateObj(): HassEntity | undefined {
    return this._draft.entity ? this.hass.states[this._draft.entity] : undefined;
  }

  private _choices(entity: string | undefined): Choice[] {
    return entity
      ? choicesFor(entity, this.hass.states[entity], this.hass.services, this.lastActive[entity])
      : [];
  }

  private _computeLabel = (schema: { name: string }): string => {
    const key = LABELS[schema.name];
    return key ? this._localize(key) : schema.name;
  };

  protected willUpdate(): void {
    if (this.hasUpdated) {
      return;
    }
    if (this.schedule) {
      const { timeZone } = this.clock;
      const choices = this._choices(this.schedule.entity_id ?? undefined);
      this._draft = draftOf(this.schedule, choices, timeZone);
      this._more = this._draft.service !== undefined || this._draft.repeat !== undefined;
      this._showMinuteOf(this._draft.time);
    } else {
      this._draft = { time: nextFullHour(new Date(), this.clock.timeZone).time };
      this._setEntity(this.entity);
    }
  }

  protected firstUpdated(changed: PropertyValues): void {
    super.firstUpdated(changed);
    if (this._draft.entity) {
      void this._timeFields?.start();
    }
  }

  protected render(): TemplateResult {
    const t = this._localize;
    return html`
      <div class="form">
        ${this._renderEntity()}
        <div class="section">
          <span class="label">${t("form.action")}</span>
          ${this._renderAction()}
        </div>
        <div class="section">
          <span class="label">${t("form.when")}</span>
          ${this._renderTime()} ${this._renderDays()}
        </div>
        <button
          class="more"
          type="button"
          aria-expanded=${this._more ? "true" : "false"}
          @click=${() => {
            this._more = !this._more;
          }}
        >
          ${t("form.more_options")}<ha-svg-icon .path=${mdiChevronDown}></ha-svg-icon>
        </button>
        ${this._more ? this._renderMore() : nothing}
      </div>
      <div class="footer">
        ${this._error ? html`<p class="error" role="alert">${this._error}</p>` : nothing}
        ${this._renderConfirm()}
      </div>
    `;
  }

  private _field(
    name: string,
    selector: Record<string, unknown>,
    data: FormValue,
    onChange: (value: FormValue) => void
  ): TemplateResult {
    return html`<ha-form
      data-field=${name}
      .hass=${this.hass}
      .data=${data}
      .schema=${[{ name, selector }]}
      .computeLabel=${this._computeLabel}
      @value-changed=${(event: Event) => onChange(formValue(event))}
    ></ha-form>`;
  }

  private _renderEntity(): TemplateResult {
    const offered = this.entities?.length
      ? { include_entities: this.entities }
      : this._more
        ? {}
        : { filter: { domain: schedulableDomains(this.hass.services) } };
    return this._field("entity_id", { entity: offered }, { entity_id: this._draft.entity }, (v) =>
      this._setEntity(stringField(v, "entity_id"))
    );
  }

  private _renderAction() {
    const t = this._localize;
    const choices = this._choices(this._draft.entity);
    if (choices.length === 0) {
      return html`<p class="hint">
        ${t(this._draft.entity ? "error.pick_service" : "error.pick_entity")}
      </p>`;
    }
    const picked = this._draft.service === undefined ? this._draft.choice : undefined;
    const [only] = choices;
    if (only && choices.length === 1) {
      return html`<p class="only-action">
          ${
            picked
              ? html`<ha-svg-icon .path=${only.icon}></ha-svg-icon>${t(only.label)}`
              : this._draft.service
          }
        </p>
        ${picked?.takesTemperature ? this._renderTemperature(picked) : nothing}`;
    }
    return html`<div class="choices" role="group" aria-label=${t("form.action")}>
        ${choices.map(
          (choice) =>
            html`<button
              type="button"
              data-choice=${choice.key}
              aria-pressed=${choice.key === picked?.key ? "true" : "false"}
              @click=${() => this._update({ choice, service: undefined, data: undefined })}
            >
              <ha-svg-icon .path=${choice.icon}></ha-svg-icon>${t(choice.label)}
            </button>`
        )}
      </div>
      ${picked?.takesTemperature ? this._renderTemperature(picked) : nothing}`;
  }

  private _renderTemperature(picked: Choice) {
    const t = this._localize;
    const range = temperatureRange(this._stateObj);
    const last = this._draft.entity ? this.lastActive[this._draft.entity] : undefined;
    const temperature = this._draft.temperature ?? suggestedTemperature(this._stateObj, last);
    const sameAsLast = last?.hvac_mode === picked.key && last.temperature === temperature;
    const nudge = (direction: 1 | -1) =>
      this._update({ temperature: nudgedTemperature(temperature, direction, range) });
    return html`<div class="temperature">
      <button type="button" aria-label=${t("form.lower_temperature")} @click=${() => nudge(-1)}>
        −
      </button>
      <span aria-live="polite">
        <span class="degrees"
          >${temperatureLabel(temperature, this.clock.language, range.step)}</span
        >
        <span class="hint">${t(sameAsLast ? "form.same_as_last" : "form.target")}</span>
      </span>
      <button type="button" aria-label=${t("form.raise_temperature")} @click=${() => nudge(1)}>
        +
      </button>
    </div>`;
  }

  private _renderTime() {
    const t = this._localize;
    const [hour = 0, minute = 0] = this._draft.time.split(":").map(Number);
    if (this.touch) {
      return html`<div class="wheels">
        <later-time-wheel
          .label=${t("form.hour")}
          .values=${HOURS}
          .value=${hour}
          .format=${this._formatHour}
          @picked=${(event: CustomEvent<number>) => this._setTime(event.detail, minute)}
        ></later-time-wheel>
        <span>:</span>
        <later-time-wheel
          .label=${t("form.minute")}
          .values=${this._minutes}
          .value=${minute}
          @picked=${(event: CustomEvent<number>) => this._setTime(hour, event.detail)}
        ></later-time-wheel>
      </div>`;
    }
    if (usesHour12(this.clock)) {
      return this._field(
        "time",
        { time: { no_second: true } },
        { time: `${this._draft.time}:00` },
        (v) => this._update({ time: stringField(v, "time")?.slice(0, 5) ?? this._draft.time })
      );
    }
    return html`<later-time-fields
      .hour=${hour}
      .minute=${minute}
      .hourLabel=${t("form.hour")}
      .minuteLabel=${t("form.minute")}
      @picked=${(event: CustomEvent<{ hour: number; minute: number }>) =>
        this._setTime(event.detail.hour, event.detail.minute)}
      @keydown=${(event: KeyboardEvent) => {
        if (event.key === "Enter") {
          void this._confirm();
        }
      }}
    ></later-time-fields>`;
  }

  private _formatHour = (hour: number): string => hourLabel(hour, this.clock);

  private _renderDays() {
    const now = new Date();
    const { timeZone, language } = this.clock;
    const today = dayKey(now, timeZone);
    const picked = draftDay(this._draft, now, timeZone);
    const week = Array.from({ length: DAYS }, (_, offset) => addDays(today, offset));
    const later = week.includes(picked) ? week : [...week, picked];
    const days = picked < today ? [picked, ...week] : later;
    return html`<div class="days" role="group" aria-label=${this._localize("form.date")}>
      ${days.map((day) => {
        const { caption, number } = dayTile(day, today, language);
        return html`<button
          type="button"
          data-day=${day}
          aria-label=${dayLabel(day, today, language)}
          aria-pressed=${day === picked ? "true" : "false"}
          @click=${() => this._update({ date: day })}
        >
          <span class="caption">${caption}</span>${number}
        </button>`;
      })}
    </div>`;
  }

  private _chip(name: string, label: string, selected: boolean, onClick: () => void) {
    return html`<ha-filter-chip
      no-leading-icon
      data-chip=${name}
      .label=${label}
      .selected=${live(selected)}
      @click=${onClick}
    ></ha-filter-chip>`;
  }

  private _renderMore() {
    const { language, timeZone } = this.clock;
    const options = Object.keys(this.hass.services)
      .flatMap((domain) =>
        Object.keys(this.hass.services[domain] ?? {}).map((service) => `${domain}.${service}`)
      )
      .map((value) => ({ value, label: value }));
    return html`<ha-chip-set>
        ${MINUTE_CHIPS.map((minutes) =>
          this._chip(
            `in-${minutes}`,
            this._localize("form.in", { duration: durationLabel(minutes, language) }),
            false,
            () => this._runIn(minutes)
          )
        )}
      </ha-chip-set>
      ${this._field(
        "date",
        { date: {} },
        { date: draftDay(this._draft, new Date(), timeZone) },
        (v) => this._update({ date: stringField(v, "date") })
      )}
      ${this._renderRepeat()}
      ${this._field("name", { text: {} }, { name: this._draft.name ?? "" }, (v) =>
        this._update({ name: stringField(v, "name") })
      )}
      ${this._field(
        "service",
        { select: { options, mode: "dropdown", custom_value: true, sort: true } },
        { service: this._draft.service ?? "" },
        (v) => this._setService(stringField(v, "service"))
      )}
      ${
        this._draft.service === undefined
          ? nothing
          : this._field("data", { object: {} }, { data: this._draft.data ?? {} }, (v) => {
              this._update({ data: isRecord(v.data) ? v.data : {} });
            })
      }`;
  }

  private _renderRepeat() {
    const t = this._localize;
    return html`<div class="section">
      <span class="label">${t("form.repeat")}</span>
      <ha-chip-set role="group" aria-label=${t("form.repeat")}>
        ${[undefined, ...REPEATS].map((repeat) => {
          const key = repeat ?? "once";
          return this._chip(key, t(`repeat.${key}`), this._draft.repeat === repeat, () =>
            this._update({ repeat })
          );
        })}
      </ha-chip-set>
    </div>`;
  }

  private _renderConfirm() {
    return html`<ha-button
      class="confirm"
      size=${this.touch ? "l" : "m"}
      .loading=${this._busy}
      @click=${this._confirm}
    >
      ${this._localize(this.schedule ? "form.save" : "form.schedule")}
    </ha-button>`;
  }

  private _setEntity(entity: string | undefined): void {
    const choices = this._choices(entity);
    const stateObj = entity ? this.hass.states[entity] : undefined;
    const planned = this.pending.reduce<Schedule | undefined>(
      (latest, schedule) => (schedule.entity_id === entity ? schedule : latest),
      undefined
    );
    this._update({
      entity,
      choice: suggestedChoice(choices, stateObj, planned),
      temperature: suggestedTemperature(stateObj, entity ? this.lastActive[entity] : undefined),
    });
  }

  private _setService(service: string | undefined): void {
    const choices = this._choices(this._draft.entity);
    const choice = this._draft.choice ?? (choices.length === 1 ? choices[0] : undefined);
    this._update({ service, choice });
  }

  private _setTime(hour: number, minute: number): void {
    this._update({ time: timeOf(hour, minute) });
  }

  private _runIn(minutes: number): void {
    const { timeZone } = this.clock;
    const moment = new Date(Date.now() + minutes * 60_000);
    const time = clockTime(moment, timeZone);
    this._showMinuteOf(time);
    this._update({ date: dayKey(moment, timeZone), time });
  }

  private _showMinuteOf(time: string): void {
    const minute = Number(time.slice(3));
    this._minutes = FIVE_MINUTES.includes(minute)
      ? FIVE_MINUTES
      : [
          ...FIVE_MINUTES.filter((value) => value < minute),
          minute,
          ...FIVE_MINUTES.filter((value) => value > minute),
        ];
  }

  private _update(patch: Partial<Draft>): void {
    this._draft = { ...this._draft, ...patch };
    this._error = undefined;
  }

  private _confirm = async (): Promise<void> => {
    if (this._busy) {
      return;
    }
    const request = addRequest(this._draft, new Date(), this.clock.timeZone);
    if (typeof request === "string") {
      this._error = this._localize(request);
      return;
    }
    if (this.schedule && request.name === this.schedule.name) {
      // Unchanged: the integration then renames a default-named schedule to match the edit.
      delete request.name;
    }
    this._busy = true;
    try {
      await this.submit(request);
      this.dispatchEvent(new CustomEvent("closed", { bubbles: true, composed: true }));
    } catch (error) {
      this._error = error instanceof Error ? error.message : String(error);
    } finally {
      this._busy = false;
    }
  };

  static styles = css`
    .form {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .section {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
    }
    .label {
      font-size: var(--ha-font-size-m, 14px);
    }
    .hint {
      margin: 0;
      font-size: var(--ha-font-size-s, 12px);
      color: var(--secondary-text-color);
    }
    button {
      box-sizing: border-box;
      border: none;
      padding: 0;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    .choices {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(72px, 1fr));
      gap: 8px;
    }
    .choices button {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      min-width: 0;
      height: 60px;
      border-radius: 12px;
      font-size: 13px;
      background: var(--ha-color-form-background, var(--secondary-background-color));
    }
    .days {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 6px;
    }
    .days button {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-width: 0;
      height: 52px;
      border-radius: 12px;
      font-size: 16px;
      line-height: 1.25;
      font-variant-numeric: tabular-nums;
      color: var(--secondary-text-color);
    }
    .caption {
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 12px;
    }
    .days [aria-pressed="true"] {
      background: var(--ha-color-form-background-hover, rgba(127, 127, 127, 0.25));
      color: var(--primary-text-color);
    }
    .choices [aria-pressed="true"] {
      background: var(--primary-color);
      color: var(--ha-color-on-primary-loud, #fff);
      --icon-primary-color: currentcolor;
    }
    .only-action {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      font-size: var(--ha-font-size-l, 16px);
    }
    .only-action ha-svg-icon {
      color: var(--secondary-text-color);
    }
    .temperature {
      display: flex;
      align-items: center;
      justify-content: space-between;
      text-align: center;
    }
    .temperature button {
      width: 60px;
      height: 44px;
      border-radius: 12px;
      font-size: 22px;
      background: var(--ha-color-form-background, var(--secondary-background-color));
    }
    .degrees {
      display: block;
      font-size: 22px;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
    }
    .wheels {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      font-size: 24px;
    }
    ha-chip-set {
      --md-filter-chip-selected-container-color: rgba(var(--rgb-primary-color, 3, 169, 244), 0.2);
    }
    .more {
      display: flex;
      align-items: center;
      align-self: flex-start;
      gap: 4px;
      min-height: 32px;
      color: var(--secondary-text-color);
      font-size: var(--ha-font-size-m, 14px);
    }
    .more ha-svg-icon {
      --mdc-icon-size: 20px;
    }
    .more[aria-expanded="true"] ha-svg-icon {
      transform: rotate(180deg);
    }
    .footer {
      position: sticky;
      bottom: 0;
      z-index: 1;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 8px 16px;
      padding: 16px 0 24px;
      background: var(--ha-dialog-surface-background, var(--card-background-color, #fff));
    }
    .error {
      flex: 1 0 100%;
      margin: 0;
      color: var(--error-color, #db4437);
    }
    :host([touch]) .form {
      gap: 12px;
    }
    :host([touch]) .label {
      display: none;
    }
    :host([touch]) .footer {
      padding: 8px 0 max(16px, env(safe-area-inset-bottom));
    }
    :host([touch]) .confirm {
      width: 100%;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "later-create-form": LaterCreateForm;
  }
}
