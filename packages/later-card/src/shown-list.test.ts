import { describe, expect, test } from "vite-plus/test";
import { keepDeparted, partsOf } from "./shown-list";
import { schedule } from "./testing/fake-later";

const [a, b, c, d] = ["a", "b", "c", "d"].map((id) => schedule({ id })) as [
  ReturnType<typeof schedule>,
  ReturnType<typeof schedule>,
  ReturnType<typeof schedule>,
  ReturnType<typeof schedule>,
];
const ids = (list: { id: string }[]) => list.map(({ id }) => id).join("");

describe("keepDeparted", () => {
  test.each([
    ["the first", [a, b, c], [b, c], "abc"],
    ["one in the middle", [a, b, c], [a, c], "abc"],
    ["two in a row", [a, b, c], [c], "abc"],
    ["the only one", [a], [], "a"],
    ["one while another is added", [a, b], [a, d], "abd"],
  ])("keeps %s in place", (_, shown, next, expected) => {
    expect(ids(keepDeparted(shown, next))).toBe(expected);
  });
});

test("headings are part of the list only once a schedule repeats", () => {
  const daily = schedule({ id: "e", repeat: "daily" });
  expect([...partsOf([a, b])]).toEqual(["a", "b"]);
  expect([...partsOf([a, daily])]).toEqual(["once", "daily", "a", "e"]);
});
