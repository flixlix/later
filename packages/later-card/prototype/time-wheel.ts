import { css, html, LitElement, type PropertyValues } from "lit";
import { property, query } from "lit/decorators.js";

const ROW = 44;
const LAPS = 5;

export class TimeWheel extends LitElement {
  @property() label = "";
  @property({ type: Number }) count = 24;
  @property({ type: Number }) step = 1;
  @property({ type: Number }) value = 0;
  @query(".wheel") private _wheel?: HTMLElement;
  private _settle?: ReturnType<typeof setTimeout>;

  protected firstUpdated(): void {
    this._center();
  }

  protected updated(changed: PropertyValues<this>): void {
    if (changed.has("value") && changed.get("value") !== undefined && this._row() !== this._index) {
      this._center();
    }
  }

  private get _index(): number {
    return this.value / this.step;
  }

  private _row(): number {
    return Math.round((this._wheel?.scrollTop ?? 0) / ROW) % this.count;
  }

  private _center(): void {
    this._wheel?.scrollTo({ top: (Math.floor(LAPS / 2) * this.count + this._index) * ROW });
  }

  private _scrolled = () => {
    const picked = this._row() * this.step;
    if (picked !== this.value) {
      this.value = picked;
      this.dispatchEvent(new CustomEvent("picked", { detail: picked }));
    }
    clearTimeout(this._settle);
    this._settle = setTimeout(() => this._center(), 250);
  };

  private _spin(row: number) {
    this._wheel?.scrollTo({ top: row * ROW, behavior: "smooth" });
  }

  private _key = (event: KeyboardEvent) => {
    const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (by) {
      event.preventDefault();
      this._spin(Math.round((this._wheel?.scrollTop ?? 0) / ROW) + by);
    }
  };

  render() {
    return html`<div
      class="wheel"
      role="spinbutton"
      tabindex="0"
      aria-label=${this.label}
      aria-valuenow=${this.value}
      @scroll=${this._scrolled}
      @keydown=${this._key}
    >
      ${Array.from({ length: this.count * LAPS }, (_, row) => {
        const value = (row % this.count) * this.step;
        return html`<div class=${value === this.value ? "on" : ""} @click=${() => this._spin(row)}>
          ${String(value).padStart(2, "0")}
        </div>`;
      })}
    </div>`;
  }

  static styles = css`
    .wheel {
      height: ${ROW * 3}px;
      width: 88px;
      overflow-y: auto;
      overscroll-behavior: contain;
      scroll-snap-type: y mandatory;
      scrollbar-width: none;
      padding: ${ROW}px 0;
      box-sizing: border-box;
      mask-image: linear-gradient(transparent, #000 30%, #000 70%, transparent);
      -webkit-mask-image: linear-gradient(transparent, #000 30%, #000 70%, transparent);
    }
    .wheel::-webkit-scrollbar {
      display: none;
    }
    .wheel div {
      height: ${ROW}px;
      line-height: ${ROW}px;
      text-align: center;
      scroll-snap-align: center;
      font-variant-numeric: tabular-nums;
      color: var(--secondary-text-color);
      cursor: pointer;
    }
    .wheel .on {
      color: var(--primary-text-color);
      font-weight: 500;
      font-size: 32px;
    }
  `;
}
