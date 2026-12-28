import { css, type CSSResultGroup, html } from "lit";
import { customElement, query, state } from "lit/decorators.js";
import { isPast, momentOf, nameOf, type Plan, planSummary } from "./devices";
import { dueLabel, PrototypeCard, untilLabel } from "./prototype-card";
import { nextWords, readSentence } from "./sentence";

const part = (label: string, value: string | undefined) =>
  html`<div class=${value ? "part" : "part missing"}><small>${label}</small>${value ?? "–"}</div>`;

@customElement("prototype-sentence-card")
export class SentenceCard extends PrototypeCard {
  @state() private _sentence = "";
  @query("input") private _input?: HTMLInputElement;

  private _plan(): Plan | undefined {
    const { entity, choice, temperature = 21, date, time } = readSentence(this._sentence);
    return entity && choice && date && time
      ? { entity, choice, temperature, date, time }
      : undefined;
  }

  private _submit = (event: Event) => {
    event.preventDefault();
    const plan = this._plan();
    if (plan && !isPast(plan.date, plan.time)) {
      this.add(plan);
      this._sentence = "";
      this._input?.blur();
    }
  };

  private _renderReading() {
    const { entity, choice, temperature = 21, date, time } = readSentence(this._sentence);
    const due = date && time ? momentOf(date, time) : undefined;
    return html`<div class="reading">
      ${part("Device", entity && nameOf(entity))}
      ${part("Action", choice && planSummary({ choice, temperature }))}
      ${part("When", due && dueLabel(due))}
    </div>`;
  }

  render() {
    const plan = this._plan();
    const past = plan ? isPast(plan.date, plan.time) : false;
    return html`<ha-card>
        <h1>Later</h1>
        <form @submit=${this._submit}>
          <input
            type="text"
            aria-label="What and when"
            placeholder="heating on tomorrow 5"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="done"
            .value=${this._sentence}
            @input=${() => {
              this._sentence = this._input?.value ?? "";
            }}
          />
          <div class="strip">
            ${nextWords(readSentence(this._sentence)).map(
              (word) =>
                html`<button
                  type="button"
                  @click=${() => {
                    this._sentence = `${this._sentence.trim()} ${word.toLowerCase()} `.trimStart();
                  }}
                >
                  ${word}
                </button>`
            )}
          </div>
          ${this._sentence ? this._renderReading() : ""}
          <button class="primary" ?disabled=${!plan || past}>
            ${
              past
                ? "That time has passed"
                : plan
                  ? `Schedule ${untilLabel(momentOf(plan.date, plan.time))}`
                  : "Schedule"
            }
          </button>
        </form>
        ${this.renderPending()}
      </ha-card>
      ${this.renderToast()}`;
  }

  static styles: CSSResultGroup = [
    PrototypeCard.styles,
    css`
      form {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 8px;
      }
      input {
        width: 100%;
        height: 52px;
        padding: 0 16px;
        border: 1px solid var(--divider-color);
        border-radius: 14px;
        background: var(--ha-color-form-background);
        font-size: 17px;
      }
      .strip {
        display: flex;
        gap: 8px;
        overflow-x: auto;
        margin: 0 -16px;
        padding: 0 16px;
        scrollbar-width: none;
      }
      .strip button {
        flex: none;
        height: 44px;
        padding: 0 16px;
        border-radius: 22px;
        background: var(--ha-color-fill-primary-normal-resting);
      }
      .reading {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .part {
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .missing {
        color: var(--secondary-text-color);
      }
    `,
  ];
}
