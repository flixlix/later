import { mdiPlus } from "@mdi/js";
import { css, type CSSResultGroup, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { nextFullHour } from "../src/time";
import { type PickedAction, renderActionPicker } from "./action-picker";
import {
  dateIn,
  dayLabel,
  DEVICES,
  isPast,
  momentOf,
  nameOf,
  nextDay,
  type Plan,
  planSummary,
  suggestedChoice,
  suggestedTemperature,
  TIME_ZONE,
  timeOf,
} from "./devices";
import { dueLabel, PrototypeCard, untilLabel } from "./prototype-card";
import { TimeWheel } from "./time-wheel";

customElements.define("time-wheel", TimeWheel);

@customElement("prototype-sheet-card")
export class SheetCard extends PrototypeCard {
  @state() private _open = false;
  @state() private _entity = "climate.heating";
  @state() private _picked?: PickedAction;
  @state() private _day?: number;
  @state() private _hour = 0;
  @state() private _minute = 0;

  private _pickEntity(entity: string) {
    this._entity = entity;
    this._picked = {
      choice: suggestedChoice(entity, this.schedules),
      temperature: suggestedTemperature(entity),
    };
  }

  private _show = () => {
    this._pickEntity(this._entity);
    this._day = undefined;
    this._hour = Number(nextFullHour(new Date(), TIME_ZONE).time.slice(0, 2));
    this._minute = 0;
    this._open = true;
  };

  private _plan(picked: PickedAction): Plan {
    const time = timeOf(this._hour, this._minute);
    return { entity: this._entity, ...picked, time, date: dateIn(this._day ?? nextDay(time)) };
  }

  private _renderDays(day: number) {
    return [0, 1, 2, 3, 4, 5, 6].map(
      (offset) =>
        html`<button
          class="pill"
          aria-pressed=${offset === day ? "true" : "false"}
          @click=${() => {
            this._day = offset;
          }}
        >
          ${dayLabel(offset)}
        </button>`
    );
  }

  private _renderSheet(picked: PickedAction) {
    const plan = this._plan(picked);
    const past = isPast(plan.date, plan.time);
    const moment = momentOf(plan.date, plan.time);
    const close = () => {
      this._open = false;
    };
    return html`<div class="scrim" @click=${close}></div>
      <div class="sheet" role="dialog" aria-label="Schedule an action">
        <div class="strip">
          ${Object.keys(DEVICES).map(
            (entity) =>
              html`<button
                class="pill"
                aria-pressed=${entity === this._entity ? "true" : "false"}
                @click=${() => this._pickEntity(entity)}
              >
                ${nameOf(entity)}
              </button>`
          )}
        </div>
        ${renderActionPicker(this._entity, picked, (next) => {
          this._picked = next;
        })}
        <div class="wheels">
          <time-wheel
            label="Hour"
            .count=${24}
            .step=${1}
            .value=${this._hour}
            @picked=${(event: CustomEvent<number>) => {
              this._hour = event.detail;
            }}
          ></time-wheel>
          <b>:</b>
          <time-wheel
            label="Minute"
            .count=${12}
            .step=${5}
            .value=${this._minute}
            @picked=${(event: CustomEvent<number>) => {
              this._minute = event.detail;
            }}
          ></time-wheel>
        </div>
        <div class="strip">${this._renderDays(this._day ?? nextDay(plan.time))}</div>
        <button
          class="primary"
          ?disabled=${past}
          @click=${() => {
            this.add(plan);
            close();
          }}
        >
          ${past ? "That time has passed" : `${planSummary(plan)} · ${dueLabel(moment)}`}
        </button>
        <small class="until">${past ? "Pick another day or time" : untilLabel(moment)}</small>
      </div>`;
  }

  render() {
    return html`<ha-card>
        <h1>Later</h1>
        ${this.renderPending()}
        <button class="primary open" @click=${this._show}>
          <ha-svg-icon .path=${mdiPlus}></ha-svg-icon> Schedule
        </button>
      </ha-card>
      ${this._open && this._picked ? this._renderSheet(this._picked) : this.renderToast()}`;
  }

  static styles: CSSResultGroup = [
    PrototypeCard.styles,
    css`
      .open {
        margin-top: 8px;
      }
      .scrim {
        position: fixed;
        inset: 0;
        z-index: 1;
        background: rgb(0 0 0 / 0.4);
      }
      .sheet {
        position: fixed;
        z-index: 2;
        inset: auto 0 0;
        max-height: 100%;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px 16px 12px;
        border-radius: 24px 24px 0 0;
        background: var(--card-background-color);
        animation: rise 220ms cubic-bezier(0.32, 0.72, 0, 1);
      }
      @keyframes rise {
        from {
          transform: translateY(100%);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .sheet {
          animation: none;
        }
      }
      .strip {
        display: flex;
        flex: none;
        gap: 8px;
        overflow-x: auto;
        margin: 0 -16px;
        padding: 2px 16px;
        scrollbar-width: none;
      }
      .choices {
        flex: none;
      }
      .temperature {
        margin-top: 0;
      }
      .pill {
        flex: none;
        height: 40px;
        padding: 0 14px;
        border-radius: 20px;
        border: 1px solid var(--divider-color);
      }
      .pill[aria-pressed="true"] {
        border-color: var(--primary-color);
        background: var(--ha-color-fill-primary-normal-resting);
        color: var(--ha-color-on-primary-normal);
        font-weight: 500;
      }
      .wheels {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font-size: 28px;
      }
      .primary {
        flex: none;
      }
      .until {
        text-align: center;
        margin-top: -4px;
      }
    `,
  ];
}
