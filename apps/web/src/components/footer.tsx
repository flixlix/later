import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";

import { trackEvent } from "../lib/analytics";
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

function useEscape(onEscape: () => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onEscape();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onEscape, enabled]);
}

function AuthorLink({ onFocusChange }: { onFocusChange: (focused: boolean) => void }) {
  const [dismissed, setDismissed] = useState(true);
  useEscape(() => setDismissed(true), !dismissed);

  return (
    <a
      href={AUTHOR_URL}
      onClick={() => trackEvent("Open link", { link: "luca-felix.com", from: "footer" })}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Luca"
      onPointerEnter={() => setDismissed(false)}
      onFocus={() => {
        setDismissed(false);
        onFocusChange(true);
      }}
      onBlur={() => onFocusChange(false)}
      className={cx(LINK, "group/author")}
    >
      Luca
      <span
        aria-hidden
        className={cx(
          "invisible absolute bottom-full -left-4 z-20 w-[min(18rem,calc(100vw-4.5rem))] origin-bottom-left translate-y-1 scale-[0.97] pb-2 opacity-0 transition-[opacity,transform,visibility] duration-150 ease-(--ease-out-strong) motion-reduce:transform-none",
          !dismissed &&
            "group-hover/author:visible group-hover/author:translate-y-0 group-hover/author:scale-100 group-hover/author:opacity-100 group-hover/author:delay-150 group-hover/author:duration-200 group-focus-visible/author:visible group-focus-visible/author:translate-y-0 group-focus-visible/author:scale-100 group-focus-visible/author:opacity-100"
        )}
      >
        <span className="bg-popover block rounded-xl border p-4 shadow-lg shadow-black/10 dark:shadow-black/40">
          <span className="flex items-center gap-3">
            <img
              src="/luca.webp"
              alt=""
              width={44}
              height={44}
              className="size-11 rounded-full border"
            />
            <span className="grid leading-snug">
              <span className="text-sm font-semibold">Luca Félix</span>
              <span className="text-muted-foreground font-normal">
                Design-minded product engineer
              </span>
            </span>
          </span>
          <span className="text-foreground/75 mt-3 block leading-relaxed font-normal text-pretty">
            I care about how things work just as much as how they look.
          </span>
          <span className="text-solar-ink mt-3 flex items-center gap-1">
            luca-felix.com
            <ArrowUpRight className="size-3.5 transition-transform duration-200 ease-(--ease-out-strong) group-hover/author:translate-x-0.5 group-hover/author:-translate-y-0.5 motion-reduce:transition-none" />
          </span>
        </span>
      </span>
    </a>
  );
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
            Made by <AuthorLink onFocusChange={setPaused} />, so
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
            <a
              key={href}
              href={href}
              onClick={() => trackEvent("Open link", { link: label, from: "footer" })}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK}
            >
              {label}
            </a>
          ))}
        </p>
      </div>
    </footer>
  );
}
