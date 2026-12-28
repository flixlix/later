import { loadHaForm } from "@later/shared/ui-editor/load-ha-form";
import { defineElement } from "@later/shared/utils/define-element";
import { fireEvent, type HomeAssistant, type LovelaceCardEditor } from "custom-card-helpers";
import { LitElement, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { localizer } from "../localize";
import { type LaterCardConfig } from "../types";

const SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "entities", selector: { entity: { multiple: true } } },
  { name: "entity", selector: { entity: {} } },
];

export class LaterCardEditor extends LitElement implements LovelaceCardEditor {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @state() private _config?: LaterCardConfig;

  public setConfig(config: LaterCardConfig): void {
    this._config = config;
  }

  public connectedCallback(): void {
    super.connectedCallback();
    void loadHaForm().then(() => this.requestUpdate());
  }

  protected render() {
    if (!this.hass || !this._config) {
      return nothing;
    }
    return html`<ha-form
      .hass=${this.hass}
      .data=${this._config}
      .schema=${SCHEMA}
      .computeLabel=${this._computeLabel}
      @value-changed=${this._valueChanged}
    ></ha-form>`;
  }

  private _computeLabel = (schema: { name: string }): string => {
    const locale = this.hass.locale as Partial<HomeAssistant["locale"]> | undefined;
    return localizer(locale?.language ?? this.hass.language ?? "en")(`editor.${schema.name}`);
  };

  private _valueChanged = (event: CustomEvent<{ value: Record<string, unknown> }>): void => {
    const value = event.detail.value;
    const config: LaterCardConfig = { type: "custom:later-card", ...this._config };
    delete config.title;
    delete config.entity;
    delete config.entities;
    if (typeof value.title === "string" && value.title !== "") {
      config.title = value.title;
    }
    if (typeof value.entity === "string" && value.entity !== "") {
      config.entity = value.entity;
    }
    if (Array.isArray(value.entities) && value.entities.length > 0) {
      config.entities = value.entities.map(String);
    }
    this._config = config;
    fireEvent(this, "config-changed", { config });
  };
}

defineElement("later-card-editor", LaterCardEditor);
