import { fakeHass } from "@later/shared/testing/fake-hass";
import { defineHaElements, haDashboardStyle } from "@later/shared/testing/ha-elements";
import { defineDocsHaElements } from "../../../apps/web/src/lib/ha-stand-ins";
import { LaterCard } from "../src/later-card";
import { DemoLater } from "./demo-later";
import { DEVICES, SERVICES, TIME_ZONE } from "./devices";
import { PrototypeBar } from "./prototype-bar";
import { ConfigPanel } from "./config-panel";
import { EntityPickerStandIn } from "./ha-entity-picker";
import { SheetCard } from "./sheet-card";

customElements.define("ha-entity-picker", EntityPickerStandIn);
defineDocsHaElements();
defineHaElements();

const todaysCard = () => {
  const card = new LaterCard();
  card.setConfig({ type: "custom:later-card" });
  return card;
};

let entities = [
  "climate.heating",
  "climate.office_ac",
  "switch.water_heater",
  "light.desk_lamp",
  "cover.garage_door",
];

const wide = matchMedia("(min-width: 871px)");
let layout: "phone" | "desktop" = wide.matches ? "desktop" : "phone";

const configOf = () => ({
  type: "custom:later-card",
  ...(entities.length ? { entities } : {}),
});

const sheetCard = () => {
  const card = new SheetCard();
  card.setConfig(configOf());
  card.shownAs = layout;
  return card;
};

const VARIANTS = [
  { key: "a", name: "A · Sheet", create: sheetCard },
  { key: "now", name: "Today's card", create: todaysCard },
];

const stage = document.querySelector<HTMLElement>("#stage");
const dashboard = document.querySelector<HTMLElement>("#dashboard");
const bar = document.querySelector("prototype-bar");
if (!stage || !dashboard || !(bar instanceof PrototypeBar)) {
  throw new Error("The prototype page is missing its stage or bar");
}

const dark = matchMedia("(prefers-color-scheme: dark)");
const paint = () => {
  dashboard.style.cssText = haDashboardStyle(dark.matches ? "dark" : "light");
};
paint();
dark.addEventListener("change", paint);

const current = () => {
  const found = VARIANTS.findIndex(({ key }) => key === location.hash.slice(1));
  return Math.max(found, 0);
};

const show = () => {
  const variant = VARIANTS[current()];
  if (!variant) {
    return;
  }
  const card = variant.create();
  card.hass = fakeHass({
    websocket: new DemoLater(),
    states: DEVICES,
    services: SERVICES,
    timeZone: TIME_ZONE,
  });
  const panel = new ConfigPanel();
  panel.entities = entities;
  panel.addEventListener("entities-changed", () => {
    entities = panel.entities;
    if (card instanceof SheetCard) {
      card.setConfig(configOf());
    }
  });
  dashboard.replaceChildren(card, ...(card instanceof SheetCard ? [panel] : []));
  document.body.dataset.layout = layout;
  bar.layout = layout;
  bar.name = variant.name;
  bar.reset();
};

const step = (by: number) => {
  const next = VARIANTS[(current() + by + VARIANTS.length) % VARIANTS.length];
  location.hash = next?.key ?? "a";
};

bar.step = step;
bar.switchLayout = () => {
  layout = layout === "phone" ? "desktop" : "phone";
  show();
};
wide.addEventListener("change", () => {
  layout = wide.matches ? "desktop" : "phone";
  show();
});
bar.watch(stage);
window.addEventListener("hashchange", show);
window.addEventListener("keydown", (event) => {
  const typing = event
    .composedPath()
    .some(
      (node) =>
        node instanceof HTMLInputElement ||
        node instanceof HTMLTextAreaElement ||
        node instanceof HTMLSelectElement
    );
  if (!typing && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
    step(event.key === "ArrowLeft" ? -1 : 1);
  }
});
show();
