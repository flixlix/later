import { loadHaForm } from "@later/shared/ui-editor/load-ha-form";
import { defineElement } from "@later/shared/utils/define-element";
import { registerCustomCard } from "@later/shared/utils/register-custom-card";
import {
  mdiAlertCircleOutline,
  mdiCheck,
  mdiClose,
  mdiPlus,
  mdiTimerSandComplete,
  mdiTimerOutline,
} from "@mdi/js";
import {
  type HomeAssistant,
  type LovelaceCard,
  type LovelaceCardEditor,
} from "custom-card-helpers";
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { property, query, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { assert, StructError } from "superstruct";
import { version } from "../package.json";
import { actionSummary } from "./actions";
import { LaterCreateForm } from "./create-form";
import { type Localize, localizer } from "./localize";
import { type Clock, clockLabel, dueDayLabel, msToNextMinute, timeOfDay } from "./time";
import { enter, fadeIn, leave } from "./row-motion";
import { scheduleText } from "./schedule-text";
import { GROUPS, groupKey, keepDeparted, partsOf } from "./shown-list";
import { LaterTimeFields } from "./time-fields";
import { LaterTimeWheel } from "./time-wheel";
import {
  type AddRequest,
  type LastActive,
  type LaterCardConfig,
  laterCardConfigStruct,
  type Schedule,
  type ScheduleEvent,
} from "./types";
import { LaterCardEditor } from "./ui-editor/ui-editor";
import {
  addSchedule,
  cancelSchedule,
  subscribeSchedules,
  updateSchedule,
  websocketError,
  type WebsocketError,
} from "./websocket";

registerCustomCard({
  type: "later-card",
  name: "Later",
  description: "Run a Home Assistant action at a time or in a few minutes, once or repeatedly.",
  version,
});

defineElement("later-create-form", LaterCreateForm);
defineElement("later-time-fields", LaterTimeFields);
defineElement("later-time-wheel", LaterTimeWheel);

const PHONE = window.matchMedia("(max-width: 600px), (max-height: 500px)");
const UNDO_MS = 8000;
/** How long a row stays after its run, so its outcome can be read. */
const OUTCOME_MS = 900;

const INSTALL_URL =
  "https://my.home-assistant.io/redirect/hacs_repository/?owner=flixlix&repository=later&category=integration";

/**
 * The dashboard's clock: Home Assistant's time zone, the one the integration reads times in and
 * names schedules with, and the user's 12- or 24-hour setting.
 */
export function clockOf(hass: HomeAssistant): Clock {
  const locale = hass.locale as Partial<HomeAssistant["locale"]> | undefined;
  const timeFormat: string = locale?.time_format ?? "language";
  return {
    timeZone: hass.config.time_zone,
    language: locale?.language ?? hass.language,
    hour12: timeFormat === "12" ? true : timeFormat === "24" ? false : undefined,
  };
}

export class LaterCard extends LitElement implements LovelaceCard {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @state() private _config?: LaterCardConfig;
  /** Undefined until the subscription delivers the first list. */
  @state() private _schedules?: Schedule[];
  /** `_schedules` and the rows still on their way out. */
  @state() private _shown: Schedule[] = [];
  /** How the rows on their way out ended, once known. */
  @state() private _outcomes: Record<string, "ran" | "failed"> = {};
  @state() private _lastActive: Record<string, LastActive> = {};
  @state() private _error?: WebsocketError;
  @state() private _phone = PHONE.matches;
  /** Whether the dialog with the create form is open. */
  @state() private _creating = false;
  /** The schedule the dialog edits; undefined while creating one. */
  @state() private _editing?: Schedule;
  @state() private _now = new Date();

  @query("dialog") private _dialog?: HTMLDialogElement;
  private _pressedBackdrop = false;
  private _unsubscribe?: Promise<() => Promise<void>>;
  private _tick?: ReturnType<typeof setTimeout>;

  public static getConfigElement(): LovelaceCardEditor {
    return new LaterCardEditor();
  }

  public static getStubConfig(): LaterCardConfig {
    return { type: "custom:later-card" };
  }

  public setConfig(config: LaterCardConfig): void {
    try {
      assert(config, laterCardConfigStruct);
    } catch (error) {
      throw new Error(
        error instanceof StructError
          ? `Invalid later-card config: ${error.message}`
          : String(error),
        { cause: error }
      );
    }
    this._config = config;
  }

  public getCardSize(): number {
    return 2 + (this._schedules?.length ?? 0);
  }

  public getGridOptions() {
    return { columns: 12, rows: "auto", min_rows: 3 };
  }

  public connectedCallback(): void {
    super.connectedCallback();
    void loadHaForm();
    PHONE.addListener(this._screenChanged);
    this._tickEachMinute();
    if (this.hass) {
      this._subscribe();
    }
  }

  public disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this._tick);
    PHONE.removeListener(this._screenChanged);
    this._unsubscribe
      ?.then((unsubscribe) => unsubscribe())
      .catch((error: unknown) => {
        console.error("Later: unsubscribing from later/subscribe failed", error);
      });
    this._unsubscribe = undefined;
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has("hass") && this.hass && !this._unsubscribe && this.isConnected) {
      this._subscribe();
    }
    if (this._dialog && !this._dialog.open) {
      this._dialog.showModal();
    }
  }

  private _screenChanged = (): void => {
    this._phone = PHONE.matches;
  };

  /** Labels change by the minute: wake once at each minute boundary, not on an interval. */
  private _tickEachMinute(): void {
    this._tick = setTimeout(() => {
      this._now = new Date();
      this._tickEachMinute();
    }, msToNextMinute(new Date()));
  }

  private _subscribe(): void {
    this._error = undefined;
    this._unsubscribe = subscribeSchedules(this.hass, (event) => {
      this._now = new Date();
      this._show(event);
      if ("last_active" in event) {
        this._lastActive = event.last_active;
      }
    }).catch((error: unknown) => {
      this._error = websocketError(error);
      return () => Promise.resolve();
    });
  }

  private _show(event: ScheduleEvent): void {
    const before = this._schedules;
    const next = event.schedules;
    this._schedules = next;
    if (!before || event.type === "list" || document.hidden) {
      this._shown = next;
      this._outcomes = {};
      return;
    }
    const pending = new Set(next.map((schedule) => schedule.id));
    this._shown = keepDeparted(this._shown, next);
    if ("schedule" in event && !pending.has(event.schedule.id)) {
      const { id } = event.schedule;
      if (event.type === "ran" || event.type === "late_ran") {
        this._outcomes = { ...this._outcomes, [id]: "ran" };
      } else if (event.type === "failed") {
        this._outcomes = { ...this._outcomes, [id]: "failed" };
      }
    }
    void this._moveRows(before, next, event);
  }

  /** Unfolds what `next` adds to the list and folds away what it no longer has. */
  private async _moveRows(
    before: Schedule[],
    next: Schedule[],
    event: ScheduleEvent
  ): Promise<void> {
    await this.updateComplete;
    const old = partsOf(before);
    const current = partsOf(next);
    const ended = "schedule" in event ? event.schedule.id : undefined;
    const delay = event.type === "cancelled" ? 0 : OUTCOME_MS;
    this.renderRoot.querySelectorAll<HTMLElement>("[data-part]").forEach((element) => {
      const part = element.dataset.part ?? "";
      if (current.has(part)) {
        if (!old.has(part)) {
          enter(element);
        }
      } else if (old.has(part) || part === ended) {
        leave(element, delay, () => void this._removeRow(part));
      }
    });
  }

  private async _removeRow(id: string): Promise<void> {
    const pending = new Set(this._schedules?.map((schedule) => schedule.id));
    if (pending.has(id) || !this._shown.some((schedule) => schedule.id === id)) {
      return;
    }
    this._shown = this._shown.filter((schedule) => schedule.id !== id);
    const { [id]: _ended, ...outcomes } = this._outcomes;
    this._outcomes = outcomes;
    await this.updateComplete;
    const empty = this.renderRoot.querySelector<HTMLElement>(".empty");
    if (empty) {
      fadeIn(empty);
    }
  }

  private get _localize(): Localize {
    return localizer(clockOf(this.hass).language);
  }

  protected render(): TemplateResult {
    const t = this._localize;
    return html`<ha-card>
      <h1>${this._config?.title ?? t("card.title")}</h1>
      <div class="content">${this._renderContent()}</div>
    </ha-card>`;
  }

  private _renderContent() {
    if (this._error) {
      return this._renderError(this._error);
    }
    if (!this._schedules) {
      return html`<p class="muted">${this._localize("card.loading")}</p>`;
    }
    return html`${this._creating ? this._renderDialog() : nothing}
      ${this._shown.length ? this._renderList(this._shown) : this._renderEmpty()}
      <ha-button class="schedule" size="l" @click=${() => this._openForm()}>
        <ha-svg-icon slot="start" .path=${mdiPlus}></ha-svg-icon>
        ${this._localize("card.schedule_action")}
      </ha-button>`;
  }

  private _renderError(error: WebsocketError) {
    const t = this._localize;
    if (error.code === "unknown_command") {
      return html`<div class="notice" role="alert">
        <p>${t("card.not_installed")}</p>
        <a href=${INSTALL_URL} target="_blank" rel="noreferrer">${t("card.open_in_hacs")}</a>
      </div>`;
    }
    if (error.code === "not_loaded") {
      return html`<div class="notice" role="alert">
        <p>${t("card.not_set_up")}</p>
      </div>`;
    }
    return html`<div class="notice" role="alert">
      <p>${t("card.load_failed", { error: error.message || error.code })}</p>
    </div>`;
  }

  private _renderDialog() {
    const title = this._localize(this._editing ? "card.edit_schedule" : "card.schedule_action");
    return html`<dialog
      class=${this._phone ? "sheet" : "centred"}
      aria-label=${title}
      @pointerdown=${(event: Event) => {
        this._pressedBackdrop = event.target === event.currentTarget;
      }}
      @click=${(event: Event) => {
        if (this._pressedBackdrop && event.target === event.currentTarget) {
          this._closeForm();
        }
      }}
      @close=${this._closeForm}
    >
      <div class="body">
        ${
          this._phone
            ? nothing
            : html`<div class="dialog-header">
                <button
                  class="icon"
                  type="button"
                  aria-label=${this._localize("card.close")}
                  @click=${this._closeForm}
                >
                  <ha-svg-icon .path=${mdiClose}></ha-svg-icon>
                </button>
                <h2>${title}</h2>
              </div>`
        }
        <later-create-form
          .hass=${this.hass}
          .entity=${this._config?.entity ?? this._config?.entities?.[0]}
          .entities=${this._config?.entities}
          .schedule=${this._editing}
          .pending=${this._schedules ?? []}
          .lastActive=${this._lastActive}
          .clock=${clockOf(this.hass)}
          .touch=${this._phone}
          .submit=${this._submit}
          @closed=${this._formClosed}
        ></later-create-form>
      </div>
    </dialog>`;
  }

  private _renderEmpty() {
    return html`<div class="empty">
      <ha-svg-icon .path=${mdiTimerOutline}></ha-svg-icon>
      <p>${this._localize("card.nothing_scheduled")}</p>
    </div>`;
  }

  private _renderList(schedules: Schedule[]) {
    const clock = clockOf(this.hass);
    const repeats = schedules.some((schedule) => schedule.repeat);
    const groups = GROUPS.map((after) => {
      const group = schedules.filter((schedule) => schedule.repeat === after);
      if (group.length === 0) {
        return nothing;
      }
      const key = groupKey(after);
      const heading = this._localize(`repeat.${key}`);
      return html`${repeats ? html`<h2 class="group" data-part=${key}>${heading}</h2>` : nothing}
        <ul class="list" data-group=${key} aria-label=${repeats ? heading : nothing}>
          ${repeat(
            group,
            (schedule) => schedule.id,
            (schedule) => this._renderRow(schedule, clock)
          )}
        </ul>`;
    });
    return html`<div class="schedules">${groups}</div>`;
  }

  private _renderRow(schedule: Schedule, clock: Clock) {
    const t = this._localize;
    const runAt = new Date(schedule.run_at);
    const stateObj = schedule.entity_id ? this.hass.states[schedule.entity_id] : undefined;
    const { title, detail } = scheduleText(schedule, this._targetOf(schedule), clock, t);
    const leaving = !this._schedules?.some((pending) => pending.id === schedule.id);
    const outcome = leaving ? this._outcomes[schedule.id] : undefined;
    return html`<li
      class="row"
      data-id=${schedule.id}
      data-part=${schedule.id}
      data-outcome=${outcome ?? nothing}
      aria-hidden=${leaving ? "true" : nothing}
      ?inert=${leaving}
    >
      ${
        outcome
          ? html`<ha-svg-icon
              class="outcome"
              .path=${outcome === "ran" ? mdiCheck : mdiAlertCircleOutline}
            ></ha-svg-icon>`
          : stateObj
            ? html`<ha-state-icon .hass=${this.hass} .stateObj=${stateObj}></ha-state-icon>`
            : html`<ha-svg-icon .path=${mdiTimerSandComplete}></ha-svg-icon>`
      }
      <button
        class="open"
        type="button"
        aria-label=${t("card.edit_named", { name: schedule.name })}
        title=${t("card.edit")}
        @click=${() => this._openForm(schedule)}
      >
        <span class="text">
          <span class="name">${title}</span>
          ${detail ? html`<span class="secondary">${detail}</span>` : nothing}
        </span>
        <span class="due">
          <span class="clock">${timeOfDay(runAt, clock)}</span>
          <span class="secondary"
            >${
              this._waitsForTarget(schedule)
                ? t("time.waiting")
                : dueDayLabel(runAt, this._now, clock, t)
            }</span
          >
        </span>
      </button>
      <button
        class="icon"
        type="button"
        aria-label=${t("card.cancel_named", { name: schedule.name })}
        title=${t("card.cancel")}
        @click=${() => this._cancel(schedule.id)}
      >
        <ha-svg-icon .path=${mdiClose}></ha-svg-icon>
      </button>
    </li>`;
  }

  private _waitsForTarget({ id, entity_id: entityId, run_at: runAt }: Schedule): boolean {
    const pending = this._schedules?.some((schedule) => schedule.id === id);
    if (!pending || !entityId || new Date(runAt) > this._now) {
      return false;
    }
    const target = this.hass.states[entityId];
    return !target || target.state === "unavailable";
  }

  private _targetOf(schedule: Schedule): string | undefined {
    const entityId = schedule.entity_id ?? undefined;
    const name: unknown = entityId && this.hass.states[entityId]?.attributes.friendly_name;
    return typeof name === "string" ? name : entityId;
  }

  private _openForm = (schedule?: Schedule): void => {
    this._editing = schedule;
    this._creating = true;
  };

  private _formClosed = (event: Event): void => {
    if (event.target === event.currentTarget) {
      this._closeForm();
    }
  };

  private _closeForm = (): void => {
    if (this._dialog?.open) {
      this._dialog.close();
    }
    this._creating = false;
    this._editing = undefined;
  };

  private _submit = async (request: AddRequest): Promise<void> => {
    const editing = this._editing;
    try {
      if (editing) {
        await updateSchedule(this.hass, editing.id, request);
      } else {
        this._offerUndo(await addSchedule(this.hass, request));
      }
    } catch (error) {
      const fallback = editing
        ? this._localize("card.could_not_save", { name: editing.name })
        : this._localize("card.could_not_schedule");
      throw new Error(websocketError(error).message || fallback, { cause: error });
    }
  };

  private _offerUndo(schedule: Schedule): void {
    const t = this._localize;
    const clock = clockOf(this.hass);
    const what = [this._targetOf(schedule), actionSummary(schedule, t, clock.language)]
      .filter(Boolean)
      .join(": ");
    const detail = {
      message: `${what} · ${clockLabel(new Date(schedule.run_at), new Date(), clock)}`,
      duration: UNDO_MS,
      action: { text: t("card.undo"), action: () => void this._cancel(schedule.id) },
    };
    this.dispatchEvent(
      Object.assign(new Event("hass-notification", { bubbles: true, composed: true }), { detail })
    );
  }

  private async _cancel(scheduleId: string): Promise<void> {
    try {
      await cancelSchedule(this.hass, scheduleId);
    } catch (error) {
      // Already run or cancelled elsewhere: the subscription removes the row.
      console.warn(`Later: cancelling ${scheduleId} failed`, websocketError(error));
    }
  }

  static styles = css`
    ha-card {
      display: flex;
      flex-direction: column;
      height: 100%;
      box-sizing: border-box;
      overflow: hidden auto;
    }
    h1 {
      margin: 0;
      padding: 12px 16px 0;
      font-size: var(--ha-card-header-font-size, var(--ha-font-size-xl, 20px));
      font-weight: var(--ha-font-weight-normal, 400);
      color: var(--ha-card-header-color, var(--primary-text-color));
      line-height: 40px;
    }
    .content {
      display: flex;
      flex-direction: column;
      min-height: 0;
      padding: 8px 16px 16px;
    }
    .schedules {
      min-height: 48px;
      margin-right: -16px;
      padding-right: 16px;
      overflow: hidden auto;
    }
    button {
      font: inherit;
      cursor: pointer;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }
    .open,
    .icon {
      transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    .open:active {
      transform: scale(0.98);
    }
    .icon:active {
      transform: scale(0.94);
    }
    .icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      border: none;
      border-radius: 50%;
      background: none;
      color: var(--secondary-text-color);
      padding: 0;
      flex: none;
    }
    @media (hover: hover) {
      .icon:hover {
        background: var(--secondary-background-color, rgba(0, 0, 0, 0.06));
      }
    }
    .muted,
    .secondary {
      color: var(--secondary-text-color);
    }
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .group {
      margin: 16px 0 4px;
      font-size: var(--ha-font-size-s, 12px);
      font-weight: var(--ha-font-weight-medium, 500);
      line-height: 16px;
      color: var(--secondary-text-color);
      transition: margin-top 200ms cubic-bezier(0.25, 1, 0.5, 1);
    }
    .row[inert] {
      pointer-events: none;
    }
    .group:first-of-type {
      margin-top: 0;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 56px;
    }
    .row > .icon {
      margin-right: -8px;
    }
    .row + .row {
      border-top: 1px solid var(--divider-color, #e0e0e0);
    }
    .row > ha-svg-icon,
    .row > ha-state-icon {
      color: var(--state-icon-color, var(--secondary-text-color));
      flex: none;
    }
    .row > .outcome {
      color: var(--success-color, #43a047);
      animation: outcome 200ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    .row[data-outcome="failed"] > .outcome {
      color: var(--error-color, #db4437);
    }
    @keyframes outcome {
      from {
        opacity: 0;
        transform: scale(0.8);
      }
    }
    .open {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
      border: none;
      background: none;
      color: inherit;
      padding: 8px 0;
      border-radius: 8px;
      text-align: left;
    }
    .text,
    .due {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .text {
      flex: 1;
    }
    .due {
      align-items: flex-end;
      text-align: right;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .name,
    .secondary {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .secondary {
      font-size: var(--ha-font-size-s, 12px);
    }
    .empty {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 48px;
      color: var(--secondary-text-color);
    }
    .empty p {
      margin: 0;
    }
    .schedule {
      display: block;
      flex: none;
      margin-top: 8px;
    }
    dialog {
      box-sizing: border-box;
      padding: 0;
      border: none;
      overflow-y: auto;
      overscroll-behavior: contain;
      color: var(--primary-text-color);
      background: var(--ha-dialog-surface-background, var(--card-background-color, #fff));
    }
    dialog:focus {
      outline: none;
    }
    dialog::backdrop {
      background: rgba(0, 0, 0, 0.4);
    }
    .centred {
      width: 480px;
      max-height: calc(100vh - 48px);
      border-radius: var(--ha-border-radius-3xl, 24px);
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.24);
    }
    .centred .body {
      padding: 12px 24px 0;
    }
    .sheet {
      top: auto;
      right: 0;
      bottom: 0;
      left: 0;
      width: 100%;
      max-width: 480px;
      max-height: calc(100vh - 24px);
      max-height: calc(100dvh - 24px);
      margin: 0 auto;
      border-radius: 24px 24px 0 0;
      animation: rise 220ms cubic-bezier(0.32, 0.72, 0, 1);
    }
    .sheet .body {
      padding: 16px 16px 0;
    }
    @keyframes rise {
      from {
        transform: translateY(100%);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .sheet,
      .row > .outcome {
        animation: none;
      }
      .group {
        transition: none;
      }
      .open:active,
      .icon:active {
        transform: none;
      }
    }
    .dialog-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 12px -8px;
    }
    .dialog-header h2 {
      margin: 0;
      font-size: var(--ha-font-size-xl, 20px);
      font-weight: var(--ha-font-weight-normal, 400);
    }
    .notice {
      border-left: 4px solid var(--warning-color, #ffa600);
      padding: 4px 12px;
    }
    .notice p {
      margin: 0 0 8px;
    }
    .notice a {
      color: var(--primary-color);
    }
  `;
}

defineElement("later-card", LaterCard);

declare global {
  interface HTMLElementTagNameMap {
    "later-card": LaterCard;
  }
}
