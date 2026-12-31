import { useEffect, useState } from "react";

import { AUTHOR_URL, REPO_URL } from "../lib/site";
import { cx } from "./docs";

const SCENARIOS = [
  "the heater turns off even when you forget.",
  "the lights go out after you fall asleep.",
  "the office is warm before you get there.",
  "the blinds close while you're still out.",
  "the fan stops in 30 minutes, not tomorrow.",
  "the holiday lights come on without you.",
];

const SCENARIO_MS = 4000;

const LINK =
  "text-foreground after:bg-solar relative font-medium after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-right after:scale-x-0 after:transition-transform after:duration-300 after:ease-(--ease-out-strong) after:content-[''] hover:after:origin-left hover:after:scale-x-100 focus-visible:after:origin-left focus-visible:after:scale-x-100 motion-reduce:after:transition-none";

const FOOTER_LINKS = [
  { label: "MIT License", href: `${REPO_URL}/blob/main/LICENSE` },
  { label: "@flixlix", href: "https://github.com/flixlix" },
];

function useScenario(paused: boolean) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setCurrent((index) => (index + 1) % SCENARIOS.length);
      }
    }, SCENARIO_MS);
    return () => window.clearInterval(timer);
  }, [paused]);
  return current;
}

export function Footer() {
  const [paused, setPaused] = useState(false);
  const current = useScenario(paused);
  const previous = (current + SCENARIOS.length - 1) % SCENARIOS.length;

  return (
    <footer className="border-t px-4 py-6 md:px-8 lg:px-12">
      <div className="text-muted-foreground mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 text-xs">
        <p
          className="flex flex-wrap gap-x-[0.3em]"
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
        >
          <span>
            Made by{" "}
            <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
              Luca
            </a>
            , so
          </span>
          <span className="grid">
            {SCENARIOS.map((scenario, index) => (
              <span
                key={scenario}
                aria-hidden={index !== current}
                className={cx(
                  "col-start-1 row-start-1 transition-[opacity,transform] ease-(--ease-out-strong)",
                  index === current
                    ? "delay-100 duration-400"
                    : cx(
                        "pointer-events-none opacity-0 duration-200 select-none",
                        index === previous ? "-translate-y-1.5" : "translate-y-1.5"
                      )
                )}
              >
                {scenario}
              </span>
            ))}
          </span>
        </p>
        <p className="inline-flex gap-3">
          {FOOTER_LINKS.map(({ label, href }) => (
            <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={LINK}>
              {label}
            </a>
          ))}
        </p>
      </div>
    </footer>
  );
}
