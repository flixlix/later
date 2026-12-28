import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";

@customElement("prototype-bar")
export class PrototypeBar extends LitElement {
  @property() name = "";
  @property({ attribute: false }) step: (by: number) => void = () => undefined;
  @state() private _touches = 0;
  @state() private _keys = 0;
  @state() private _result?: string;
  @state() private _payload?: unknown;
  private _startedAt?: number;

  reset() {
    this._touches = 0;
    this._keys = 0;
    this._startedAt = undefined;
    this._result = undefined;
    this._payload = undefined;
  }

  watch(stage: HTMLElement) {
    stage.addEventListener("pointerdown", () => {
      this._start();
      this._touches += 1;
    });
    stage.addEventListener("input", () => {
      this._keys += 1;
    });
    window.addEventListener("later-sent", (event) => {
      this._payload = "detail" in event ? event.detail : undefined;
      if (this._startedAt === undefined || this._isUpdate()) {
        this._startedAt = undefined;
        return;
      }
      const seconds = ((performance.now() - this._startedAt) / 1000).toFixed(1);
      const typed = this._keys ? `, ${this._keys} edits` : "";
      this._result = `${seconds} s · ${this._touches} touches${typed}`;
      this._startedAt = undefined;
    });
  }

  private _isUpdate(): boolean {
    return JSON.stringify(this._payload).includes("later/update");
  }

  private _start() {
    if (this._startedAt === undefined) {
      this._startedAt = performance.now();
      this._touches = 0;
      this._keys = 0;
    }
  }

  render() {
    return html`${
        this._payload
          ? html`<details>
              <summary>Sent to Home Assistant</summary>
              <pre>${JSON.stringify(this._payload, null, 1)}</pre>
            </details>`
          : nothing
      }
      <nav>
        <button aria-label="Previous variant" @click=${() => this.step(-1)}>←</button>
        <div>
          <b>${this.name}</b>
          <span role="status">${this._result ?? "Try: heating on, tomorrow 05:00"}</span>
        </div>
        <button aria-label="Next variant" @click=${() => this.step(1)}>→</button>
      </nav>`;
  }

  static styles = css`
    :host {
      display: block;
      flex: none;
      background: #1c1c1e;
      color: #fff;
      font:
        14px/1.3 system-ui,
        sans-serif;
    }
    nav {
      display: flex;
      align-items: center;
      padding: 6px;
    }
    nav div {
      flex: 1;
      text-align: center;
    }
    span {
      display: block;
      color: #ffd60a;
      font-variant-numeric: tabular-nums;
    }
    button {
      width: 48px;
      height: 48px;
      border: none;
      border-radius: 24px;
      background: #3a3a3c;
      color: #fff;
      font-size: 20px;
      cursor: pointer;
      touch-action: manipulation;
    }
    details {
      padding: 6px 12px 0;
      font-size: 12px;
      color: #aeaeb2;
    }
    pre {
      margin: 4px 0;
      max-height: 140px;
      overflow: auto;
    }
  `;
}
