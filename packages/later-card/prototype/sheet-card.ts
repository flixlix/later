import { mdiClose, mdiPlus } from "@mdi/js";
import { css, type CSSResultGroup, html, type PropertyValues, type TemplateResult } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { nextFullHour } from "../src/time";
import { type PickedAction, renderActionPicker } from "./action-picker";
import {
  dateIn,
  dayLabel,
  DOMAINS,
  home,
  isPast,
  momentOf,
  nextDay,
  type Plan,
  planSummary,
  suggestedChoice,
  suggestedTemperature,
  TIME_ZONE,
  timeOf,
} from "./devices";
import { dueLabel, PrototypeCard, untilLabel } from "./prototype-card";
import { TimeFields } from "./time-fields";
import { TimeWheel } from "./time-wheel";

customElements.define("time-wheel", TimeWheel);
customElements.define("time-fields", TimeFields);

export type SheetCardConfig = { type: string; title?: string; entities?: string[] };

const NARROW = matchMedia("(max-width: 870px), (max-height: 500px)");

@customElement("prototype-sheet-card")
export class SheetCard extends PrototypeCard {
  @property({ attribute: false }) shownAs: "auto" | "phone" | "desktop" = "auto";
  @state() private _config: SheetCardConfig = { type: "custom:later-card" };
  @state() private _open = false;
  @state() private _entity = "";
  @state() private _picked?: PickedAction;
  @state() private _day?: number;
  @state() private _hour = 0;
  @state() private _minute = 0;
  @query("dialog") private _dialog?: HTMLDialogElement;
  @query("time-fields") private _fields?: TimeFields;

  public setConfig(config: SheetCardConfig): void {
    this._config = config;
  }

  public getCardSize(): number {
    return 3;
  }

  protected willUpdate(): void {
    home.states = this.hass.states;
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (this._open && this._dialog && !this._dialog.open) {
      this._dialog.showModal();
      this._fields?.start();
    }
  }

  private get _narrow(): boolean {
    return this.shownAs === "auto" ? NARROW.matches : this.shownAs === "phone";
  }

  private _pickEntity(entity: string) {
    this._entity = entity;
    this._picked = {
      choice: suggestedChoice(entity, this.schedules),
      temperature: suggestedTemperature(entity),
    };
  }

  private _firstEntity(): string {
    const all = Object.keys(this.hass.states);
    return (
      this._config.entities?.[0] ??
      all.find((entity) => DOMAINS.includes(entity.split(".")[0] ?? "")) ??
      ""
    );
  }

  private _show = () => {
    const allowed = this._config.entities;
    const keeps = this._entity && (!allowed || allowed.includes(this._entity));
    this._pickEntity(keeps ? this._entity : this._firstEntity());
    this._day = undefined;
    this._hour = Number(nextFullHour(new Date(), TIME_ZONE).time.slice(0, 2));
    this._minute = 0;
    this._open = true;
  };

  private _close = () => {
    this._dialog?.close();
    this._open = false;
  };

  private _plan(picked: PickedAction): Plan {
    const time = timeOf(this._hour, this._minute);
    return { entity: this._entity, ...picked, time, date: dateIn(this._day ?? nextDay(time)) };
  }

  private _confirm(plan: Plan) {
    if (!isPast(plan.date, plan.time)) {
      this.add(plan);
      this._close();
    }
  }

  private _renderPicker() {
    return html`<ha-entity-picker
      label="Entity"
      .hass=${this.hass}
      .value=${this._entity}
      .includeEntities=${this._config.entities}
      .includeDomains=${this._config.entities ? undefined : DOMAINS}
      .hideClearIcon=${true}
      ?narrow=${this._narrow}
      @value-changed=${(event: CustomEvent<{ value?: string }>) => {
        event.stopPropagation();
        if (event.detail.value) {
          this._pickEntity(event.detail.value);
        }
      }}
    ></ha-entity-picker>`;
  }

  private _renderDays(plan: Plan, count: number) {
    const day = this._day ?? nextDay(plan.time);
    return html`<div class="days" role="group" aria-label="Day">
      ${Array.from(
        { length: count },
        (_, offset) =>
          html`<button
            class="pill"
            aria-pressed=${offset === day ? "true" : "false"}
            @click=${() => {
              this._day = offset;
            }}
          >
            ${dayLabel(offset)}
          </button>`
      )}
    </div>`;
  }

  private _renderWheels() {
    return html`<div class="wheels">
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
    </div>`;
  }

  private _renderAction(picked: PickedAction) {
    return renderActionPicker(this._entity, picked, (next) => {
      this._picked = next;
    });
  }

  private _renderConfirm(plan: Plan, past: boolean) {
    const due = dueLabel(momentOf(plan.date, plan.time));
    return html`<button class="primary" ?disabled=${past} @click=${() => this._confirm(plan)}>
      ${past ? "That time has passed" : `${planSummary(plan)} · ${due}`}
    </button>`;
  }

  private _renderPhone(picked: PickedAction, plan: Plan, past: boolean): TemplateResult {
    return html`${this._renderPicker()} ${this._renderAction(picked)} ${this._renderWheels()}
    ${this._renderDays(plan, 7)} ${this._renderConfirm(plan, past)}`;
  }

  private _renderDesktop(picked: PickedAction, plan: Plan, past: boolean): TemplateResult {
    return html`<header>
        <button class="close" aria-label="Close" @click=${this._close}>
          <ha-svg-icon .path=${mdiClose}></ha-svg-icon>
        </button>
        <h2>Schedule an action</h2>
      </header>
      ${this._renderPicker()}
      <div class="columns">
        <section>
          <h3>Action</h3>
          ${this._renderAction(picked)}
        </section>
        <section>
          <h3>When</h3>
          <time-fields
            .hour=${this._hour}
            .minute=${this._minute}
            @picked=${(event: CustomEvent<{ hour: number; minute: number }>) => {
              this._hour = event.detail.hour;
              this._minute = event.detail.minute;
            }}
            @keydown=${(event: KeyboardEvent) => {
              if (event.key === "Enter") {
                this._confirm(plan);
              }
            }}
          ></time-fields>
          ${this._renderDays(plan, 5)}
        </section>
      </div>
      <footer>
        <small>${untilLabel(momentOf(plan.date, plan.time))}</small>
        ${this._renderConfirm(plan, past)}
      </footer>`;
  }

  private _renderDialog(picked: PickedAction) {
    const plan = this._plan(picked);
    const past = isPast(plan.date, plan.time);
    return html`<dialog
      class=${this._narrow ? "phone" : "desktop"}
      aria-label="Schedule an action"
      @click=${(event: MouseEvent) => {
        if (event.target === this._dialog) {
          this._close();
        }
      }}
      @close=${(event: Event) => {
        if (event.target === event.currentTarget) {
          this._open = false;
        }
      }}
    >
      <div class="body">
        ${
          this._narrow
            ? this._renderPhone(picked, plan, past)
            : this._renderDesktop(picked, plan, past)
        }
      </div>
    </dialog>`;
  }

  render() {
    return html`<ha-card>
        <h1>${this._config.title ?? "Later"}</h1>
        ${this.renderPending()}
        <button class="primary open" @click=${this._show}>
          <ha-svg-icon .path=${mdiPlus}></ha-svg-icon> Schedule
        </button>
      </ha-card>
      ${this._open && this._picked ? this._renderDialog(this._picked) : this.renderToast()}`;
  }

  static styles: CSSResultGroup = [
    PrototypeCard.styles,
    css`
      .open {
        margin-top: 8px;
      }
      dialog {
        padding: 0;
        border: none;
        color: var(--primary-text-color);
        background: var(--card-background-color);
      }
      dialog::backdrop {
        background: rgb(0 0 0 / 0.4);
      }
      .body {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .phone {
        inset: auto 0 0;
        width: 100%;
        max-width: 430px;
        max-height: 100dvh;
        margin: 0 auto;
        border-radius: 24px 24px 0 0;
        animation: rise 220ms cubic-bezier(0.32, 0.72, 0, 1);
      }
      .phone .body {
        padding: 16px 16px max(16px, env(safe-area-inset-bottom));
      }
      .desktop {
        width: 600px;
        max-width: calc(100vw - 32px);
        border-radius: 24px;
        box-shadow: var(--ha-box-shadow-l);
      }
      .desktop .body {
        gap: 20px;
        padding: 12px 24px 24px;
      }
      @keyframes rise {
        from {
          transform: translateY(100%);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .phone {
          animation: none;
        }
      }
      header {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-left: -12px;
        margin-bottom: -8px;
      }
      .close {
        width: 48px;
        height: 48px;
      }
      h2 {
        margin: 0;
        font-size: 20px;
        font-weight: 500;
      }
      h3 {
        margin: 0 0 8px;
        font-size: 14px;
        font-weight: 400;
      }
      .columns {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 24px;
      }
      .desktop .choices {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(76px, 1fr));
      }
      .desktop .days {
        flex-wrap: wrap;
        margin: 12px 0 0;
        padding: 0;
      }
      .desktop .pill {
        height: 32px;
        padding: 0 12px;
        font-size: 13px;
      }
      footer {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 16px;
      }
      footer .primary {
        width: auto;
        min-height: 40px;
        font-size: 14px;
        padding: 0 20px;
      }
      .days {
        display: flex;
        flex: none;
        gap: 8px;
        overflow-x: auto;
        margin: 0 -16px;
        padding: 2px 16px;
        scrollbar-width: none;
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
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font-size: 28px;
      }
    `,
  ];
}
