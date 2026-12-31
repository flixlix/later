import { expect, test } from "vite-plus/test";

import { yamlTokens } from "./yaml";

const kinds = (line: string) =>
  yamlTokens(line)
    .map(({ kind, text }) => [kind, text.trim()])
    .filter(([, text]) => text !== "");

test("a quoted time is a string, a number of minutes a literal", () => {
  expect(kinds('  at: "20:00"')).toEqual([
    ["key", "at"],
    ["punctuation", ":"],
    ["string", '"20:00"'],
  ]);
  expect(kinds("  in: 30")).toContainEqual(["literal", "30"]);
});

test("a list item with a key, and one without", () => {
  expect(kinds("  - action: later.add")).toEqual([
    ["punctuation", "-"],
    ["key", "action"],
    ["punctuation", ":"],
    ["plain", "later.add"],
  ]);
  expect(kinds("  - climate.office")).toEqual([
    ["punctuation", "-"],
    ["plain", "climate.office"],
  ]);
});

test("a comment after a value", () => {
  expect(kinds("id: 3f9a1c2e  # 8 hex characters")).toEqual([
    ["key", "id"],
    ["punctuation", ":"],
    ["plain", "3f9a1c2e"],
    ["comment", "# 8 hex characters"],
  ]);
});

test("colouring keeps every character", () => {
  const code = `- if: "{{ wait.trigger is not none }}"\n  then:\n\n      - data: {}  # none\n  odd "line" # here`;
  const tokens = yamlTokens(code);
  expect(tokens.map((token) => token.text).join("")).toBe(code);
  expect(tokens.every(({ start, text }) => code.startsWith(text, start))).toBe(true);
});
