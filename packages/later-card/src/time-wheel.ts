import { css, html, LitElement, type PropertyValues } from "lit";
import { property, query } from "lit/decorators.js";

const ROW = 44;
const LAPS = 5;
const SETTLE_MS = 250;

export class LaterTimeWheel extends LitElement {
  @property() public label = "";
  @property({ attribute: false }) public values: number[] = [];
  @property({ type: Number }) public value = 0;
  @property({ attribute: false }) public format = (value: number): string =>
    String(value).padStart(2, "0");
  @query(".wheel") private _wheel?: HTMLElement;
  private _settle?: ReturnType<typeof setTimeout>;

  public disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this._settle);
  }

  protected firstUpdated(): void {
    this._center();
  }

  protected updated(changed: PropertyValues<this>): void {
    if (changed.has("values") || (changed.has("value") && this._valueInView() !== this.value)) {
      this._center();
    }
  }

  private _row(): number {
    return Math.round((this._wheel?.scrollTop ?? 0) / ROW);
  }

  private _valueInView(): number | undefined {
    return this.values[this._row() % this.values.length];
  }

  private _center(): void {
    const row = Math.floor(LAPS / 2) * this.values.length + this.values.indexOf(this.value);
    this._wheel?.scrollTo({ top: row * ROW });
  }

  private _scrolled = (): void => {
    const value = this._valueInView();
    if (value !== undefined && value !== this.value) {
      this.value = value;
      this.dispatchEvent(new CustomEvent("picked", { detail: value }));
    }
    clearTimeout(this._settle);
    this._settle = setTimeout(() => this._center(), SETTLE_MS);
  };

  private _spin(row: number): void {
    this._wheel?.scrollTo({ top: row * ROW, behavior: "smooth" });
  }

  private _keydown = (event: KeyboardEvent): void => {
    const by = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (by !== 0) {
      event.preventDefault();
      this._spin(this._row() + by);
    }
  };

  protected render() {
    return html`<div
      class="wheel"
      role="spinbutton"
      tabindex="0"
      aria-label=${this.label}
      aria-valuenow=${this.value}
      aria-valuetext=${this.format(this.value)}
      @scroll=${this._scrolled}
      @keydown=${this._keydown}
    >
      ${Array.from({ length: LAPS }, (_, lap) =>
        this.values.map(
          (value, index) =>
            html`<div
              class="value ${value === this.value ? "picked" : ""}"
              @click=${() => this._spin(lap * this.values.length + index)}
            >
              ${this.format(value)}
            </div>`
        )
      )}
    </div>`;
  }

  static styles = css`
    .wheel {
      box-sizing: border-box;
      width: 96px;
      height: ${ROW * 3}px;
      padding: ${ROW}px 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      scroll-snap-type: y mandatory;
      scrollbar-width: none;
      border-radius: 12px;
      -webkit-mask-image: linear-gradient(transparent, #000 30%, #000 70%, transparent);
      mask-image: linear-gradient(transparent, #000 30%, #000 70%, transparent);
    }
    .wheel::-webkit-scrollbar {
      display: none;
    }
    .wheel:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }
    .value {
      height: ${ROW}px;
      line-height: ${ROW}px;
      text-align: center;
      white-space: nowrap;
      scroll-snap-align: center;
      font-size: 24px;
      font-variant-numeric: tabular-nums;
      color: var(--secondary-text-color);
      cursor: pointer;
    }
    .picked {
      color: var(--primary-text-color);
      font-weight: var(--ha-font-weight-medium, 500);
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "later-time-wheel": LaterTimeWheel;
  }
}
