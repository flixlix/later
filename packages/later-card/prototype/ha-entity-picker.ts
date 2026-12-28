import { mdiClose, mdiMagnify, mdiMenuDown } from "@mdi/js";
import { type HomeAssistant } from "custom-card-helpers";
import { type HassEntity } from "home-assistant-js-websocket";
import { css, html, LitElement, nothing } from "lit";
import { property, query, state } from "lit/decorators.js";

const TYPES: Record<string, string> = {
  climate: "Climate",
  cover: "Cover",
  fan: "Fan",
  light: "Light",
  switch: "Switch",
};

const domainOf = (entity: HassEntity) => entity.entity_id.split(".")[0] ?? "";
const nameOf = (entity: HassEntity) => entity.attributes.friendly_name ?? entity.entity_id;

export class EntityPickerStandIn extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property() value = "";
  @property() label = "Entity";
  @property({ attribute: false }) includeEntities?: string[];
  @property({ attribute: false }) includeDomains?: string[];
  @property({ type: Boolean, attribute: "hide-clear-icon" }) hideClearIcon = false;
  @property({ type: Boolean, reflect: true }) narrow = false;
  @state() private _search = "";
  @query("dialog") private _dialog?: HTMLDialogElement;
  @query(".field") private _fieldElement?: HTMLElement;
  @query("input") private _input?: HTMLInputElement;

  private _entities(): HassEntity[] {
    const { includeEntities, includeDomains } = this;
    const words = this._search.toLowerCase().split(" ").filter(Boolean);
    return Object.values(this.hass?.states ?? {})
      .filter((entity) => !includeEntities || includeEntities.includes(entity.entity_id))
      .filter((entity) => !includeDomains || includeDomains.includes(domainOf(entity)))
      .filter((entity) => {
        const text = `${nameOf(entity)} ${entity.entity_id}`.toLowerCase();
        return words.every((word) => text.includes(word));
      })
      .toSorted((a, b) => nameOf(a).localeCompare(nameOf(b)));
  }

  private _open = () => {
    const { _dialog: dialog, _fieldElement: field } = this;
    if (!dialog || !field) {
      return;
    }
    this._search = "";
    const { left, bottom, width } = field.getBoundingClientRect();
    const height = Math.min(400, innerHeight - bottom - 12);
    dialog.style.cssText = this.narrow
      ? ""
      : `left:${left}px;top:${bottom}px;width:${width}px;height:${height}px`;
    dialog.showModal();
    this._input?.focus();
  };

  private _pick(value: string) {
    this._dialog?.close();
    this.dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));
  }

  private _renderItem(entity: HassEntity) {
    return html`<button
      type="button"
      class="item"
      aria-current=${entity.entity_id === this.value ? "true" : "false"}
      @click=${() => this._pick(entity.entity_id)}
    >
      <ha-state-icon .stateObj=${entity}></ha-state-icon>
      <span class="name">${nameOf(entity)}</span>
      <span class="type">${TYPES[domainOf(entity)] ?? domainOf(entity)}</span>
    </button>`;
  }

  render() {
    const selected = this.hass?.states[this.value];
    const entities = this._entities();
    return html`<div class="label">${this.label}</div>
      <button type="button" class="field" aria-haspopup="listbox" @click=${this._open}>
        ${
          selected
            ? html`<ha-state-icon .stateObj=${selected}></ha-state-icon
                ><span class="name">${nameOf(selected)}</span>`
            : html`<span class="name">Select an entity</span>`
        }
        ${
          selected && !this.hideClearIcon
            ? html`<ha-svg-icon .path=${mdiClose}></ha-svg-icon>`
            : nothing
        }
        <ha-svg-icon .path=${mdiMenuDown}></ha-svg-icon>
      </button>
      <dialog
        aria-label=${this.label}
        @click=${(event: MouseEvent) => {
          if (event.target === this._dialog) {
            this._dialog?.close();
          }
        }}
        @close=${(event: Event) => event.stopPropagation()}
        @cancel=${(event: Event) => event.stopPropagation()}
      >
        <div class="search">
          <ha-svg-icon .path=${mdiMagnify}></ha-svg-icon>
          <input
            type="text"
            placeholder="Search"
            aria-label="Search"
            .value=${this._search}
            @input=${() => {
              this._search = this._input?.value ?? "";
            }}
            @keydown=${(event: KeyboardEvent) => {
              const first = entities[0];
              if (event.key === "Enter" && first) {
                event.preventDefault();
                this._pick(first.entity_id);
              }
            }}
          />
        </div>
        <div class="list">
          ${entities.map((entity) => this._renderItem(entity))}
          ${entities.length ? nothing : html`<p>No matching entities found</p>`}
        </div>
      </dialog>`;
  }

  static styles = css`
    * {
      box-sizing: border-box;
    }
    :host {
      display: block;
    }
    button {
      font: inherit;
      font-size: 14px;
      color: inherit;
      border: none;
      background: none;
      text-align: left;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    .label {
      font-size: 14px;
      margin-bottom: 8px;
    }
    .field {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      height: 56px;
      padding: 0 12px 0 20px;
      border-radius: 4px 4px 0 0;
      background: var(--ha-color-form-background);
      border-bottom: 1px solid var(--ha-color-border-neutral-loud);
    }
    .field:hover {
      background: var(--ha-color-form-background-hover);
    }
    .name {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    dialog {
      position: fixed;
      margin: 0;
      padding: 0;
      max-width: none;
      max-height: none;
      overflow: hidden;
      border: 1px solid var(--divider-color);
      border-radius: 0 0 8px 8px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      box-shadow: var(--ha-box-shadow-l);
    }
    dialog[open] {
      display: flex;
      flex-direction: column;
    }
    dialog::backdrop {
      background: transparent;
    }
    :host([narrow]) dialog {
      inset: auto 0 0;
      width: 100%;
      max-width: 430px;
      margin: 0 auto;
      height: calc(100dvh - 48px);
      border: none;
      border-radius: 28px 28px 0 0;
    }
    :host([narrow]) dialog::backdrop {
      background: rgb(0 0 0 / 0.32);
    }
    .search {
      flex: none;
      display: flex;
      align-items: center;
      gap: 8px;
      height: 40px;
      margin: 16px 12px 12px;
      padding: 0 10px;
      border: 1px solid var(--primary-color);
      border-radius: 8px;
      --mdc-icon-size: 18px;
    }
    input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 16px;
    }
    .list {
      flex: 1;
      overflow-y: auto;
      overscroll-behavior: contain;
      border-top: 1px solid var(--divider-color);
    }
    .item {
      display: flex;
      align-items: center;
      gap: 20px;
      width: 100%;
      height: 57px;
      padding: 0 16px 0 20px;
      border-bottom: 1px solid var(--divider-color);
    }
    .item:hover {
      background: var(--ha-color-fill-neutral-quiet-resting);
    }
    .item[aria-current="true"] {
      background: var(--ha-color-fill-primary-quiet-resting);
    }
    .type {
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    p {
      padding: 0 20px;
    }
  `;
}
