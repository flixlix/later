import { Lightbulb, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { trackEvent } from "../lib/analytics";
import { type DemoLater, dueInSeconds } from "../lib/demo-later";
import { BUTTON_OUTLINE, cx } from "./docs";
import { LiveCard } from "./live-card";

const LIGHT = "light.living_room";
const LIGHT_OFF = { entity_id: LIGHT, action: "turn_off" };
const SECONDS = 20;

type Schedule = DemoLater["schedules"][number];
type Watched = { state: "pending" | "ran" | "cancelled"; schedule: Schedule };

const turnsLightOff = ({ entity_id: entity, service }: Schedule) =>
  entity === LIGHT && service === "light.turn_off";

const secondsUntil = (runAt: string) =>
  Math.max(0, Math.ceil((new Date(runAt).getTime() - Date.now()) / 1000));

function useSeconds(runAt: string | undefined) {
  const [seconds, setSeconds] = useState<number>();
  useEffect(() => {
    if (!runAt) {
      return undefined;
    }
    const update = () => setSeconds(secondsUntil(runAt));
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [runAt]);
  return seconds;
}

/** Starts one schedule once the card is on screen, and follows it until it ran or is cancelled. */
function useWatchedSchedule(later: DemoLater | undefined, visible: boolean) {
  const [watched, setWatched] = useState<Watched>();
  const watchedId = useRef<string>(undefined);

  function start() {
    if (later) {
      const schedule = dueInSeconds(LIGHT_OFF, SECONDS);
      watchedId.current = schedule.id;
      later.save(schedule);
    }
  }

  useEffect(() => {
    if (!later || !visible) {
      return undefined;
    }
    const schedule = dueInSeconds(LIGHT_OFF, SECONDS);
    watchedId.current = schedule.id;
    const unwatch = later.watch((event) => {
      if ("schedule" in event && event.schedule.id === watchedId.current) {
        const state = event.type === "ran" || event.type === "cancelled" ? event.type : "pending";
        setWatched({ state, schedule: event.schedule });
      }
    });
    later.save(schedule);
    return unwatch;
  }, [later, visible]);

  return { watched, start };
}

function useOnScreen() {
  const element = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setOnScreen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    if (element.current) {
      observer.observe(element.current);
    }
    return () => observer.disconnect();
  }, []);
  return { element, onScreen };
}

/** The live card with a schedule that is due in seconds, and the light it turns off. */
export function WatchItRun({ className }: { className?: string }) {
  const [later, setLater] = useState<DemoLater>();
  const { element, onScreen } = useOnScreen();
  const { watched, start } = useWatchedSchedule(later, onScreen);
  const pending = watched?.state === "pending" ? watched.schedule : undefined;
  const seconds = useSeconds(pending?.run_at);
  const lit = !(watched?.state === "ran" && turnsLightOff(watched.schedule));

  return (
    <div ref={element} className={cx("w-full max-w-[400px]", className)}>
      <LiveCard
        config={{ type: "custom:later-card", entity: "switch.heater" }}
        className="[&>div]:min-h-[505px]"
        onReady={setLater}
      />
      <div className="bg-card mx-3 mt-1 flex h-14 items-center gap-3 rounded-xl border px-3 text-sm">
        <span
          className={cx(
            "grid size-8 shrink-0 place-items-center rounded-full transition-[color,background-color,box-shadow] duration-500",
            lit
              ? "bg-amber-400/20 text-amber-500 shadow-[0_0_20px] shadow-amber-400/50"
              : "bg-muted text-muted-foreground"
          )}
        >
          <Lightbulb aria-hidden className={cx("size-4", lit && "fill-current")} />
        </span>
        <output className="min-w-0 flex-1 leading-snug">
          {pending ? (
            turnsLightOff(pending) && seconds !== undefined && seconds <= SECONDS ? (
              <>
                Living room turns off in{" "}
                <span aria-hidden className="font-medium tabular-nums">
                  {seconds} s
                </span>
                <span className="sr-only">a few seconds</span>
              </>
            ) : (
              pending.name
            )
          ) : watched?.state === "ran" ? (
            "It ran, and it's gone."
          ) : watched ? (
            "Cancelled, so nothing happens."
          ) : (
            "Living room is on."
          )}
        </output>
        {watched && !pending ? (
          <button
            type="button"
            onClick={() => {
              trackEvent("Replay the demo");
              start();
            }}
            className={cx(BUTTON_OUTLINE, "motion-safe:animate-appear h-8 px-2.5")}
          >
            <RotateCcw aria-hidden /> Again
          </button>
        ) : null}
      </div>
    </div>
  );
}
