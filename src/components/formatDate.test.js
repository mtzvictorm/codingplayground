import { expect, test } from "vitest";
import { formatDate } from "./formatDate.js";

test("writes a date in words, without changing the day", () => {
  expect(formatDate("2027-06-30")).toBe("June 30, 2027");
  expect(formatDate("2027-01-01")).toBe("January 1, 2027");
});
