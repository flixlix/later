import { afterEach, expect, test, vi } from "vite-plus/test";
import { defineElement } from "./define-element";

const native = window.customElements;

class ReplacementRegistry {
  private readonly elements = new Map<string, CustomElementConstructor>();

  define(tag: string, elementClass: CustomElementConstructor) {
    this.elements.set(tag, elementClass);
    if (!native.get(tag)) {
      native.define(tag, class extends HTMLElement {});
    }
  }

  get(tag: string) {
    return this.elements.get(tag);
  }

  whenDefined(tag: string) {
    return native.whenDefined(tag);
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("an element defined before Home Assistant replaces the registry is in the new one too", async () => {
  class EarlyCard extends HTMLElement {}
  defineElement("early-card", EarlyCard);
  expect(customElements.get("early-card")).toBe(EarlyCard);

  vi.stubGlobal("customElements", new ReplacementRegistry());
  expect(customElements.get("early-card")).toBeUndefined();
  customElements.define("home-assistant", class extends HTMLElement {});
  await customElements.whenDefined("home-assistant");

  expect(customElements.get("early-card")).toBe(EarlyCard);
});

test("a second copy of the card keeps the element that is already defined", () => {
  class FirstCopy extends HTMLElement {}
  class SecondCopy extends HTMLElement {}
  defineElement("twice-card", FirstCopy);

  defineElement("twice-card", SecondCopy);

  expect(customElements.get("twice-card")).toBe(FirstCopy);
});
