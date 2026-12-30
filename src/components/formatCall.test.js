import { expect, test } from "vitest";
import { formatCall, formatValue } from "./formatCall.js";

test.each([
  [3, "3"],
  [true, "true"],
  ["cat", '"cat"'],
  [[1, 2], "[1, 2]"],
  [[], "[]"],
  [undefined, ""],
])("formatValue(%j) is %s", (value, expected) => {
  expect(formatValue(value)).toBe(expected);
});

test("formatCall writes the method call", () => {
  expect(formatCall({ methodName: "Repeat" }, ["ha", 2])).toBe('Repeat("ha", 2)');
});
