import { css, type CSSResultGroup, html, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import { type PickedAction, renderActionPicker } from "./action-picker";
import {
  dateIn,
  dayLabel,
  DEVICES,
  isPast,
  nameOf,
  type Plan,
  planSummary,
  suggestedChoice,
  suggestedTemperature,
  timeOf,
} from "./devices";
import { PrototypeCard } from "./prototype-card";

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const QUARTERS = [0, 15, 30, 45];

@customElement("prototype-grid-card")
export class GridCard extends PrototypeCard {
  @state() private _entity?: string;
  @state() private _picked?: PickedAction;
  @state() private _days = 2;
  @state() private _lastPlan?: Plan;

  private _toggle(entity: string) {
    this._entity = entity === this._entity ? undefined : entity;
    this._days = 2;
    this._picked = {
      choice: suggestedChoice(entity, this.schedules),
      temperature: suggestedTemperature(entity),
    };
  }

  private _schedule(plan: Plan) {
    this._lastPlan = plan;
    this.add(plan);
    this._entity = undefined;
  }

  private _renderDay(entity: string, picked: PickedAction, day: number) {
    const date = dateIn(day);
    const hours = HOURS.filter((hour) => !isPast(date, timeOf(hour, 0)));
    return hours.length
      ? html`<h2>${dayLabel(day)}</h2>
          <div class="hours">
            ${hours.map(
              (hour) =>
                html`<button
                  aria-label="${planSummary(picked)} ${dayLabel(day)} ${timeOf(hour, 0)}"
                  @click=${() => this._schedule({ entity, ...picked, date, time: timeOf(hour, 0) })}
                >
                  ${hour}
                </button>`
            )}
          </div>`
      : nothing;
  }

  private _renderPlanner(entity: string, picked: PickedAction) {
    return html`<div class="planner">
      ${renderActionPicker(entity, picked, (next) => {
        this._picked = next;
      })}
      <p class="lead">Tap an hour to <b>${planSummary(picked).toLowerCase()}</b></p>
      ${Array.from({ length: this._days }, (_, day) => this._renderDay(entity, picked, day))}
      <button
        class="more"
        @click=${() => {
          this._days += 1;
        }}
      >
        ${dayLabel(this._days)}…
      </button>
    </div>`;
  }

  private _renderQuarters() {
    const { added, _lastPlan: plan } = this;
    if (!added || !plan) {
      return nothing;
    }
    const hour = Number(plan.time.slice(0, 2));
    return html`<div class="quarters">
      ${QUARTERS.map((minute) => {
        const time = timeOf(hour, minute);
        return html`<button
          aria-pressed=${time === plan.time ? "true" : "false"}
          @click=${() => {
            this._lastPlan = { ...plan, time };
            this.change(added, this._lastPlan);
          }}
        >
          ${time}
        </button>`;
      })}
    </div>`;
  }

  private _renderDevice(entity: string) {
    const open = entity === this._entity;
    const pending = this.schedules.filter((schedule) => schedule.entity_id === entity).length;
    return html`<div class="device">
      <button
        class="tile"
        aria-expanded=${open ? "true" : "false"}
        @click=${() => this._toggle(entity)}
      >
        <ha-state-icon .stateObj=${this.hass.states[entity]}></ha-state-icon>
        <span class="grow"
          >${nameOf(entity)}<small
            >${this.hass.states[entity]?.state}${pending ? ` · ${pending} scheduled` : ""}</small
          ></span
        >
      </button>
      ${open && this._picked ? this._renderPlanner(entity, this._picked) : nothing}
    </div>`;
  }

  render() {
    return html`<ha-card>
        <h1>Later</h1>
        ${Object.keys(DEVICES).map((entity) => this._renderDevice(entity))}
        ${
          this.schedules.length
            ? html`<h2>Scheduled</h2>
                ${this.renderPending()}`
            : nothing
        }
      </ha-card>
      ${this.renderToast(this._renderQuarters())}`;
  }

  static styles: CSSResultGroup = [
    PrototypeCard.styles,
    css`
      h2 {
        margin: 12px 0 6px;
        font-size: 13px;
        font-weight: 500;
        color: var(--secondary-text-color);
      }
      .device + .device {
        border-top: 1px solid var(--divider-color);
      }
      .tile {
        width: 100%;
        min-height: 56px;
        display: flex;
        align-items: center;
        gap: 12px;
        text-align: left;
      }
      .tile small::first-letter {
        text-transform: uppercase;
      }
      .planner {
        padding: 4px 0 12px;
      }
      .lead {
        margin: 12px 0 0;
      }
      .hours {
        display: grid;
        grid-template-columns: repeat(6, minmax(0, 1fr));
        gap: 6px;
      }
      .hours button {
        height: 44px;
        border-radius: 10px;
        font-size: 17px;
        font-variant-numeric: tabular-nums;
        background: var(--ha-color-fill-primary-normal-resting);
        color: var(--primary-text-color);
      }
      .more {
        height: 44px;
        margin-top: 4px;
        color: var(--primary-color);
      }
      .quarters {
        display: flex;
        gap: 8px;
        margin-top: 8px;
      }
      .quarters button {
        flex: 1;
        height: 44px;
        border-radius: 10px;
        background: rgb(255 255 255 / 0.12);
      }
      .quarters [aria-pressed="true"] {
        background: #fff;
        color: #1c1c1e;
      }
    `,
  ];
}
