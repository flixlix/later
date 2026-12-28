import { type HomeAssistant } from "custom-card-helpers";
import { haValueChanged } from "@later/shared/testing/ha-events";
import { expect, test } from "vite-plus/test";
import { LaterCardEditor } from "./ui-editor";

const edit = async (value: Record<string, unknown>, options: object = {}) => {
  const editor = new LaterCardEditor();
  editor.hass = {} as HomeAssistant;
  editor.setConfig({ type: "custom:later-card", title: "Old", ...options });
  document.body.append(editor);
  await editor.updateComplete;
  const changes: unknown[] = [];
  editor.addEventListener("config-changed", (event) => {
    changes.push((event as CustomEvent<{ config: unknown }>).detail.config);
  });
  editor.shadowRoot?.querySelector("ha-form")?.dispatchEvent(haValueChanged(value));
  editor.remove();
  return changes;
};

test("writes the title and default entity the form reports", async () => {
  expect(
    await edit({ type: "custom:later-card", title: "Heating", entity: "switch.heater" })
  ).toEqual([{ type: "custom:later-card", title: "Heating", entity: "switch.heater" }]);
});

test("writes the entities to choose from, and drops an empty list", async () => {
  const type = "custom:later-card";

  expect(await edit({ type, entities: ["climate.office", "switch.heater"] })).toEqual([
    { type, entities: ["climate.office", "switch.heater"] },
  ]);
  expect(await edit({ type, entities: [] })).toEqual([{ type }]);
});

test("drops cleared fields instead of writing empty strings", async () => {
  expect(await edit({ type: "custom:later-card", title: "", entity: "" })).toEqual([
    { type: "custom:later-card" },
  ]);
});

test("keeps what the Visibility and Layout tabs set", async () => {
  const options = {
    grid_options: { columns: 6, rows: 4 },
    visibility: [{ condition: "state", entity: "switch.heater", state: "on" }],
  };

  expect(await edit({ type: "custom:later-card", title: "Heating" }, options)).toEqual([
    { type: "custom:later-card", title: "Heating", ...options },
  ]);
});
