import { type FakeWebsocket } from "@later/shared/testing/fake-hass";
import { useEffect, useRef, useState } from "react";

import { trackEvent } from "../lib/analytics";
import { DEMO_ENTITIES, DEMO_SERVICES } from "../lib/demo-integration";
import { DemoLater, dueInSeconds } from "../lib/demo-later";
import { useScheme } from "../lib/theme";
import { cx } from "./docs";

export type LiveCardConfig = {
  type: "custom:later-card";
  title?: string;
  entity?: string;
  entities?: string[];
};

const MINUTE = 60;
const HOUR = 60 * MINUTE;

const officeHeat = (temperature: number) => ({
  entity_id: "climate.office",
  service: "climate.set_temperature",
  data: { hvac_mode: "heat", temperature },
});

const pendingInHouse = () => [
  dueInSeconds({ entity_id: "switch.heater", action: "turn_off" }, 25 * MINUTE),
  dueInSeconds({ entity_id: "light.desk_lamp", action: "turn_off" }, 90 * MINUTE),
  dueInSeconds(officeHeat(17), 150 * MINUTE),
  dueInSeconds(
    { service: "script.holiday_lights", name: "Holiday lights", repeat: "daily" },
    13 * HOUR
  ),
];

const pendingHeating = () => [
  dueInSeconds({ entity_id: "switch.heater", action: "turn_off" }, 25 * MINUTE),
  dueInSeconds(officeHeat(17), 150 * MINUTE),
  dueInSeconds({ entity_id: "switch.heater", action: "turn_on", repeat: "daily" }, 12 * HOUR),
  dueInSeconds({ ...officeHeat(21), repeat: "daily" }, 13 * HOUR),
];

const CARD_ACTIONS: Record<string, string> = {
  "later/add": "schedule",
  "later/update": "edit",
  "later/cancel": "cancel",
};

const trackedWebsocket = (later: DemoLater): FakeWebsocket => ({
  async call(message) {
    const answer = await later.call(message);
    const action = CARD_ACTIONS[message.type];
    if (action) {
      trackEvent("Try the card", { action });
    }
    return answer;
  },
  subscribe: (callback, message) => later.subscribe(callback, message),
});

// Lit and the card only run in the browser; load them after hydration.
const loadCard = () =>
  Promise.all([
    import("../lib/ha-stand-ins"),
    import("@later/shared/testing/ha-elements"),
    import("@later/shared/testing/fake-hass"),
    import("later-card/source"),
  ]).then(([standIns, elements, { fakeHass }, { LaterCard }]) => {
    standIns.defineDocsHaElements();
    elements.defineHaElements();

    return (config: LiveCardConfig) => {
      const later = new DemoLater(config.entities ? pendingHeating() : pendingInHouse());
      later.lastActive = { "climate.office": { hvac_mode: "heat", temperature: 21 } };
      const card = new LaterCard();
      card.setConfig(config);
      card.hass = fakeHass({
        websocket: trackedWebsocket(later),
        states: DEMO_ENTITIES,
        services: DEMO_SERVICES,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      return { card, later, haDashboardStyle: elements.haDashboardStyle };
    };
  });

/**
 * The real Later card on a Home Assistant dashboard background, talking to an in-memory
 * integration: schedule, edit and cancel all work.
 */
export function LiveCard({
  config,
  className,
  onReady,
}: {
  config: LiveCardConfig;
  className?: string;
  onReady?: (later: DemoLater) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState<{
    card: HTMLElement;
    haDashboardStyle: (scheme: "light" | "dark") => string;
  }>();
  const [error, setError] = useState<string>();
  const scheme = useScheme();
  const { title, entity } = config;
  const entities = config.entities?.join(",");

  useEffect(() => {
    const abort = new AbortController();
    async function mount() {
      try {
        const create = await loadCard();
        if (!abort.signal.aborted) {
          const created = create({
            type: "custom:later-card",
            title,
            entity,
            entities: entities?.split(","),
          });
          abort.signal.addEventListener("abort", () => created.later.stop());
          setMounted(created);
          onReady?.(created.later);
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    }
    void mount();
    return () => abort.abort();
  }, [title, entity, entities, onReady]);

  useEffect(() => {
    if (mounted && host.current) {
      host.current.style.cssText = mounted.haDashboardStyle(scheme);
      host.current.replaceChildren(mounted.card);
    }
  }, [mounted, scheme]);

  return (
    <div className={cx("w-full max-w-[400px] min-w-0", className)}>
      <div
        ref={host}
        className="*:motion-safe:animate-appear min-h-[446px] rounded-2xl p-3 [overflow-anchor:none]"
      />
      {error ? (
        <p className="text-destructive mt-2 text-sm">The live card failed to load: {error}</p>
      ) : null}
    </div>
  );
}
