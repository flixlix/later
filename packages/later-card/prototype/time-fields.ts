import { css, html, LitElement } from "lit";
import { property, queryAll } from "lit/decorators.js";

const two = (value: number) => String(value).padStart(2, "0");

export class TimeFields extends LitElement {
  @property({ type: Number }) hour = 0;
  @property({ type: Number }) minute = 0;
  @queryAll("input") private _inputs!: NodeListOf<HTMLInputElement>;

  public start(): void {
    void this.updateComplete.then(() => this._inputs[0]?.select());
  }

  private _pick(hour: number, minute: number) {
    this.hour = hour;
    this.minute = minute;
    this.dispatchEvent(new CustomEvent("picked", { detail: { hour, minute } }));
  }

  private _typed(input: HTMLInputElement, isHour: boolean) {
    const digits = input.value.replaceAll(/\D/g, "").slice(0, 2);
    const max = isHour ? 23 : 59;
    const value = Math.min(Number(digits), max);
    if (digits === "") {
      return;
    }
    this._pick(isHour ? value : this.hour, isHour ? this.minute : value);
    if (isHour && (digits.length === 2 || value > 2)) {
      this._inputs[1]?.select();
    }
  }

  private _nudge(event: KeyboardEvent, isHour: boolean) {
    const by = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (!by) {
      return;
    }
    event.preventDefault();
    const hour = isHour ? (this.hour + by + 24) % 24 : this.hour;
    const minute = isHour ? this.minute : (this.minute + by * 5 + 60) % 60;
    this._pick(hour, minute);
  }

  private _field(value: number, isHour: boolean) {
    return html`<input
      type="text"
      inputmode="numeric"
      maxlength="2"
      aria-label=${isHour ? "Hour" : "Minute"}
      .value=${two(value)}
      @focus=${(event: FocusEvent) => {
        if (event.target instanceof HTMLInputElement) {
          event.target.select();
        }
      }}
      @input=${(event: InputEvent) => {
        if (event.target instanceof HTMLInputElement) {
          this._typed(event.target, isHour);
        }
      }}
      @blur=${(event: FocusEvent) => {
        if (event.target instanceof HTMLInputElement) {
          event.target.value = two(isHour ? this.hour : this.minute);
        }
      }}
      @keydown=${(event: KeyboardEvent) => this._nudge(event, isHour)}
    />`;
  }

  protected shouldUpdate(): boolean {
    return !this._isTyping();
  }

  private _isTyping(): boolean {
    const focused = this.shadowRoot?.activeElement;
    return focused instanceof HTMLInputElement && focused.value.length === 1;
  }

  render() {
    return html`${this._field(this.hour, true)}<b>:</b>${this._field(this.minute, false)}`;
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
      text-align: center;
      font: inherit;
      font-variant-numeric: tabular-nums;
      color: inherit;
      border: 2px solid transparent;
      border-radius: 12px;
      background: var(--ha-color-form-background);
    }
    input:focus {
      outline: none;
      border-color: var(--primary-color);
    }
  `;
}
