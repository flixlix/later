import { css, html, LitElement } from "lit";
import { property, queryAll } from "lit/decorators.js";

const two = (value: number): string => String(value).padStart(2, "0");

const withInput = (event: Event, act: (input: HTMLInputElement) => void): void => {
  if (event.target instanceof HTMLInputElement) {
    act(event.target);
  }
};

export class LaterTimeFields extends LitElement {
  @property({ type: Number }) public hour = 0;
  @property({ type: Number }) public minute = 0;
  @property() public hourLabel = "";
  @property() public minuteLabel = "";
  @queryAll("input") private _inputs!: NodeListOf<HTMLInputElement>;

  public async start(): Promise<void> {
    await this.updateComplete;
    this._inputs[0]?.focus();
  }

  protected shouldUpdate(): boolean {
    const typing = this.shadowRoot?.activeElement;
    return !(typing instanceof HTMLInputElement && typing.value.length < 2);
  }

  private _pick(hour: number, minute: number): void {
    this.hour = hour;
    this.minute = minute;
    this.dispatchEvent(new CustomEvent("picked", { detail: { hour, minute } }));
  }

  private _typed(input: HTMLInputElement, isHour: boolean): void {
    const digits = input.value.replace(/\D/g, "").slice(0, 2);
    input.value = digits;
    if (digits === "") {
      return;
    }
    const value = Math.min(Number(digits), isHour ? 23 : 59);
    this._pick(isHour ? value : this.hour, isHour ? this.minute : value);
    if (isHour && (digits.length === 2 || value > 2)) {
      this._inputs[1]?.focus();
    }
  }

  private _nudge(event: KeyboardEvent, isHour: boolean): void {
    const by = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
    if (by === 0) {
      return;
    }
    event.preventDefault();
    this._pick(
      isHour ? (this.hour + by + 24) % 24 : this.hour,
      isHour ? this.minute : (this.minute + by * 5 + 60) % 60
    );
  }

  private _field(value: number, isHour: boolean) {
    return html`<input
      type="text"
      inputmode="numeric"
      autocomplete="off"
      maxlength="2"
      aria-label=${isHour ? this.hourLabel : this.minuteLabel}
      .value=${two(value)}
      @focus=${(event: Event) => withInput(event, (input) => input.select())}
      @input=${(event: Event) => withInput(event, (input) => this._typed(input, isHour))}
      @blur=${(event: Event) =>
        withInput(event, (input) => {
          input.value = two(isHour ? this.hour : this.minute);
        })}
      @keydown=${(event: KeyboardEvent) => this._nudge(event, isHour)}
    />`;
  }

  protected render() {
    return html`${this._field(this.hour, true)}<span>:</span>${this._field(this.minute, false)}`;
  }

  static styles = css`
    :host {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 32px;
    }
    input {
      box-sizing: border-box;
      width: 84px;
      height: 64px;
      padding: 0;
      text-align: center;
      font: inherit;
      font-variant-numeric: tabular-nums;
      color: inherit;
      border: 2px solid transparent;
      border-radius: 12px;
      background: var(--ha-color-form-background, var(--secondary-background-color));
    }
    input:focus {
      outline: none;
      border-color: var(--primary-color);
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "later-time-fields": LaterTimeFields;
  }
}
