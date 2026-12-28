import { css, html, LitElement } from "lit";
import { customElement, property } from "lit/decorators.js";
import { DEVICES } from "./devices";

@customElement("config-panel")
export class ConfigPanel extends LitElement {
  @property({ attribute: false }) entities: string[] = [];

  private _toggle(entity: string) {
    this.entities = this.entities.includes(entity)
      ? this.entities.filter((listed) => listed !== entity)
      : [...this.entities, entity];
    this.dispatchEvent(new CustomEvent("entities-changed", { detail: this.entities }));
  }

  render() {
    const listed = this.entities.map((entity) => `\n  - ${entity}`).join("");
    const yaml = `type: custom:later-card${listed ? `\nentities:${listed}` : ""}`;
    return html`<ha-card>
      <h2>Card config</h2>
      <pre>${yaml}</pre>
      <p>
        ${listed ? "The first entity is preselected." : "Without entities, the picker lists all."}
      </p>
      ${Object.keys(DEVICES).map(
        (entity) =>
          html`<label
            ><input
              type="checkbox"
              .checked=${this.entities.includes(entity)}
              @change=${() => this._toggle(entity)}
            />${entity}</label
          >`
      )}
    </ha-card>`;
  }

  static styles = css`
    ha-card {
      padding: 12px 16px;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 16px;
      font-weight: 500;
    }
    pre {
      margin: 0;
      padding: 10px 12px;
      overflow-x: auto;
      border-radius: 8px;
      font-size: 13px;
      background: var(--ha-color-form-background);
    }
    p {
      margin: 8px 0;
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    label {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 40px;
    }
    input {
      width: 18px;
      height: 18px;
      accent-color: var(--primary-color);
    }
  `;
}
