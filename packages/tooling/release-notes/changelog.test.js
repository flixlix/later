import { afterEach, expect, it, vi } from "vite-plus/test";
import changelog, { formatReleaseLine } from "./changelog.js";

const PULL = "[#450](https://github.com/flixlix/later/pull/450)";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("labels the line with its category and links its pull request", () => {
  expect(
    formatReleaseLine({
      summary: "fix: the pending list shows the due time again.\n",
      pull: PULL,
      author: { login: "flixlix", link: "[@flixlix](https://github.com/flixlix)" },
      maintainers: ["flixlix"],
    })
  ).toBe(`\n\n- **Fix:** The pending list shows the due time again. (${PULL})`);
});

it("thanks contributors who are not maintainers", () => {
  expect(
    formatReleaseLine({
      summary: "feat: structured names.",
      pull: PULL,
      author: { login: "bramkragten", link: "[@bramkragten](https://github.com/bramkragten)" },
      maintainers: ["flixlix"],
    })
  ).toBe(
    `\n\n- **New:** Structured names. (${PULL}, thanks [@bramkragten](https://github.com/bramkragten))`
  );
});

it("leaves a summary without a type unlabelled and indents its other lines", () => {
  expect(formatReleaseLine({ summary: "Car.\n\nTwo lists." })).toBe("\n\n- Car.\n\n  Two lists.");
});

it("credits the pull request and author GitHub reports for the changeset's commit", async () => {
  vi.stubEnv("GITHUB_TOKEN", "test");
  vi.stubGlobal("fetch", async () =>
    Response.json({
      data: {
        repo__0: {
          commit__1207821: {
            commitUrl: "https://github.com/flixlix/later/commit/1207821",
            associatedPullRequests: {
              nodes: [
                {
                  number: 450,
                  url: "https://github.com/flixlix/later/pull/450",
                  mergedAt: "2026-12-28T22:59:49Z",
                  author: { login: "bramkragten", url: "https://github.com/bramkragten" },
                },
              ],
            },
          },
        },
      },
    })
  );
  expect(
    await changelog.getReleaseLine(
      { summary: "feat: structured names.", commit: "1207821" },
      "patch",
      { repo: "flixlix/later", maintainers: ["flixlix"] }
    )
  ).toBe(
    `\n\n- **New:** Structured names. (${PULL}, thanks [@bramkragten](https://github.com/bramkragten))`
  );
});
