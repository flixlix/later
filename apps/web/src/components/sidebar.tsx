import { Link, useRouterState } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BookOpen,
  Coffee,
  Download,
  Monitor,
  Moon,
  Scale,
  SlidersHorizontal,
  Sun,
  Wand2,
} from "lucide-react";
import { type ComponentType } from "react";

import { type DocsPage, PAGES, REPO_URL } from "../lib/site";
import { useSidebarCollapsed } from "../lib/sidebar";
import { trackEvent } from "../lib/analytics";
import { type ThemeMode, setThemeMode, useThemeMode } from "../lib/theme";
import { GithubIcon, cx } from "./docs";

const ICONS: Record<DocsPage["path"], ComponentType<{ className?: string }>> = {
  "/": BookOpen,
  "/installation": Download,
  "/configuration": SlidersHorizontal,
  "/examples": Wand2,
  "/comparison": Scale,
};

const ITEM =
  "flex h-8 items-center gap-2 overflow-hidden rounded-md px-2 text-sm whitespace-nowrap transition-colors [&>svg]:size-4 [&>svg]:shrink-0";

export function Logo() {
  return (
    <Link
      to="/"
      className="flex items-center gap-2.5 overflow-hidden rounded-md p-1 transition-[padding] duration-200 ease-(--ease-out-strong) rail:p-0 motion-reduce:transition-none"
    >
      <img src="/favicon.svg" alt="" className="size-8 shrink-0 rounded-lg" />
      <span className="grid leading-tight">
        <span className="font-semibold tracking-[-0.01em]">Later</span>
        <span className="text-muted-foreground text-xs whitespace-nowrap">
          Remembers to turn it off.
        </span>
      </span>
    </Link>
  );
}

/** The site's navigation: on wide screens beside the page, on phones in a drawer. */
export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const collapsed = useSidebarCollapsed();
  return (
    <div className="flex h-full flex-col">
      <div className="p-2">
        <Logo />
      </div>
      <nav aria-label="Docs" className="flex-1 overflow-x-hidden overflow-y-auto p-2">
        <p className="text-muted-foreground px-2 pb-1 text-xs font-medium whitespace-nowrap transition-opacity duration-200 rail:opacity-0">
          Docs
        </p>
        <ul className="space-y-0.5">
          {PAGES.map((page) => {
            const Icon = ICONS[page.path];
            const active = pathname === page.path;
            return (
              <li key={page.path}>
                <Link
                  to={page.path}
                  title={collapsed ? page.label : undefined}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    ITEM,
                    active
                      ? "bg-accent text-foreground font-medium"
                      : "text-foreground/80 hover:bg-accent/60 [&>svg]:text-muted-foreground"
                  )}
                >
                  <Icon />
                  {page.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="text-muted-foreground px-2 pt-5 pb-1 text-xs font-medium whitespace-nowrap transition-opacity duration-200 rail:opacity-0">
          Project
        </p>
        <ul className="space-y-0.5">
          <li>
            <a
              href={REPO_URL}
              onClick={() => trackEvent("Open link", { link: "github", from: "sidebar" })}
              title={collapsed ? "Source on GitHub" : undefined}
              target="_blank"
              rel="noopener noreferrer"
              className={cx(
                ITEM,
                "text-foreground/80 hover:bg-accent/60 [&>svg]:text-muted-foreground"
              )}
            >
              <GithubIcon />
              <span className="flex-1">Source on GitHub</span>
              <ArrowUpRight aria-label="opens in a new tab" className="size-3.5!" />
            </a>
          </li>
          <li>
            <a
              href="https://cards.flixlix.com"
              onClick={() => trackEvent("Open link", { link: "flixlix-cards", from: "sidebar" })}
              title={collapsed ? "flixlix-cards" : undefined}
              target="_blank"
              rel="noopener noreferrer"
              className={cx(
                ITEM,
                "text-foreground/80 hover:bg-accent/60 [&>svg]:text-muted-foreground"
              )}
            >
              <BookOpen />
              <span className="flex-1">flixlix-cards</span>
              <ArrowUpRight aria-label="opens in a new tab" className="size-3.5!" />
            </a>
          </li>
        </ul>
      </nav>
      <div className="flex items-center justify-between gap-2 border-t p-2 rail:flex-col rail:items-start">
        <a
          href="https://ko-fi.com/flixlix"
          onClick={() => trackEvent("Open link", { link: "ko-fi", from: "sidebar" })}
          title={collapsed ? "Buy me a coffee" : undefined}
          target="_blank"
          rel="noopener noreferrer"
          className={cx(
            ITEM,
            "text-muted-foreground hover:text-foreground hover:bg-accent/60 rail:w-full"
          )}
        >
          <Coffee className="text-solar-ink" />
          Buy me a coffee
        </a>
        <ThemeToggle />
      </div>
    </div>
  );
}

const MODES: { mode: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { mode: "light", label: "Light", Icon: Sun },
  { mode: "dark", label: "Dark", Icon: Moon },
  { mode: "auto", label: "System", Icon: Monitor },
];

function ThemeToggle() {
  const current = useThemeMode();
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="bg-background inline-flex items-center gap-0.5 rounded-full border p-1 rail:flex-col rail:p-[3px]"
    >
      {MODES.map(({ mode, label, Icon }) => (
        <label
          key={mode}
          title={label}
          className={cx(
            "has-focus-visible:ring-ring/50 size-6 shrink-0 cursor-pointer rounded-full p-1.5 transition-colors has-focus-visible:ring-3",
            current === mode
              ? "bg-accent text-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <input
            type="radio"
            name="theme"
            aria-label={label}
            checked={current === mode}
            onChange={() => setThemeMode(mode)}
            className="sr-only"
          />
          <Icon className="size-full" />
        </label>
      ))}
    </div>
  );
}
