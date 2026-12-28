import { mdiClose } from "@mdi/js";
import { type HomeAssistant } from "custom-card-helpers";
import { css, type CSSResultGroup, html, LitElement, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import { clockLabel, relativeLabel } from "../src/time";
import { type AddRequest, type Schedule } from "../src/types";
import { localizer } from "../src/localize";
import { addSchedule, cancelSchedule, subscribeSchedules, updateSchedule } from "../src/websocket";
import { CLOCK, nameOf, type Plan, requestOf, scheduleSummary } from "./devices";

export const dueLabel = (moment: Date): string => clockLabel(moment, new Date(), CLOCK);

export const untilLabel = (moment: Date): string =>
  relativeLabel(moment, new Date(), CLOCK.language, localizer("en"));

export abstract class PrototypeCard extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @state() protected schedules: Schedule[] = [];
  @state() protected added?: Schedule;
  @state() protected failure?: string;

  private _toastTimer?: ReturnType<typeof setTimeout>;

  protected firstUpdated(): void {
    this._run(
      subscribeSchedules(this.hass, (event) => {
        this.schedules = event.schedules;
      })
    );
  }

  private _run(work: Promise<unknown>): void {
    work.catch((error: unknown) => {
      this.failure = error instanceof Error ? error.message : JSON.stringify(error);
    });
  }

  protected add(plan: Plan): void {
    this._run(this._save((request) => addSchedule(this.hass, request), plan));
  }

  protected change(schedule: Schedule, plan: Plan): void {
    this._run(this._save((request) => updateSchedule(this.hass, schedule.id, request), plan));
  }

  private async _save(send: (request: AddRequest) => Promise<Schedule>, plan: Plan) {
    this.failure = undefined;
    this.added = await send(requestOf(plan));
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.added = undefined;
    }, 8000);
  }

  private _cancel(schedule: Schedule): void {
    this._run(cancelSchedule(this.hass, schedule.id));
    this.added = undefined;
  }

  protected renderToast(extra: TemplateResult | typeof nothing = nothing) {
    if (this.failure) {
      return html`<div class="toast" role="alert">${this.failure}</div>`;
    }
    const { added } = this;
    if (!added) {
      return nothing;
    }
    const due = new Date(added.run_at);
    return html`<div class="toast" role="status">
      <div class="toast-line">
        <span
          ><b>${nameOf(added.entity_id ?? "")}: ${scheduleSummary(added)}</b><br />${dueLabel(due)},
          ${untilLabel(due)}</span
        >
        <button class="undo" @click=${() => this._cancel(added)}>Undo</button>
      </div>
      ${extra}
    </div>`;
  }

  protected renderPending() {
    if (!this.schedules.length) {
      return html`<p class="muted">Nothing scheduled</p>`;
    }
    return html`<ul>
      ${this.schedules.map((schedule) => {
        const due = new Date(schedule.run_at);
        const entity = schedule.entity_id ?? "";
        return html`<li>
          <ha-state-icon .stateObj=${this.hass.states[entity]}></ha-state-icon>
          <span class="grow">${nameOf(entity)}<small>${scheduleSummary(schedule)}</small></span>
          <span class="end">${dueLabel(due)}<small>${untilLabel(due)}</small></span>
          <button
            class="round"
            aria-label="Cancel ${nameOf(entity)}"
            @click=${() => this._cancel(schedule)}
          >
            <ha-svg-icon .path=${mdiClose}></ha-svg-icon>
          </button>
        </li>`;
      })}
    </ul>`;
  }

  static styles: CSSResultGroup = css`
    * {
      box-sizing: border-box;
    }
    button,
    input {
      font: inherit;
      color: inherit;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
    }
    button {
      border: none;
      background: none;
      padding: 0;
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
    }
    button:active {
      opacity: 0.6;
    }
    button:focus-visible,
    input:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    ha-card {
      padding: 12px 16px;
    }
    h1 {
      margin: 0;
      font-size: 20px;
      font-weight: 400;
      line-height: 40px;
    }
    small {
      display: block;
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .muted {
      color: var(--secondary-text-color);
      margin: 8px 0;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 52px;
    }
    li + li {
      border-top: 1px solid var(--divider-color);
    }
    .grow {
      flex: 1;
      min-width: 0;
    }
    .end {
      text-align: right;
    }
    .round {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      margin-right: -12px;
      color: var(--secondary-text-color);
    }
    .choices {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .choices button {
      flex: 1 0 64px;
      height: 56px;
      border-radius: 14px;
      background: var(--ha-color-fill-neutral-quiet-resting);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      font-size: 13px;
    }
    .choices [aria-pressed="true"] {
      background: var(--primary-color);
      color: #fff;
    }
    .temperature {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 8px;
    }
    .temperature span {
      text-align: center;
      font-size: 20px;
      font-variant-numeric: tabular-nums;
    }
    .temperature button {
      width: 56px;
      height: 44px;
      border-radius: 14px;
      font-size: 22px;
      background: var(--ha-color-fill-neutral-quiet-resting);
    }
    .primary {
      width: 100%;
      min-height: 52px;
      border-radius: 26px;
      font-size: 16px;
      font-weight: 500;
      background: var(--primary-color);
      color: #fff;
      padding: 0 16px;
    }
    .primary:disabled {
      opacity: 0.4;
    }
    .toast {
      position: fixed;
      z-index: 3;
      left: 12px;
      right: 12px;
      bottom: 12px;
      padding: 12px 16px;
      border-radius: 16px;
      background: #323232;
      color: #fff;
      font-size: 14px;
      box-shadow: 0 6px 24px rgb(0 0 0 / 0.3);
    }
    .toast-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .undo {
      height: 44px;
      padding: 0 8px;
      color: #6cd0f7;
      font-weight: 500;
    }
  `;
}
