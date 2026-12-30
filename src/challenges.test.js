import { expect, test } from "vitest";
import { challenges } from "./challenges.js";
import { createFingerprint, scramble, unscramble } from "./services/hiddenTests.js";

const VISIBLE_TEST_COUNT = 3;

test("every challenge has its own id", () => {
  const uniqueIds = new Set(challenges.map((challenge) => challenge.id));
  expect(uniqueIds.size).toBe(challenges.length);
});

test.each(challenges)("$id shows three tests and hides the other answers", ({ tests }) => {
  const visibleTests = tests.slice(0, VISIBLE_TEST_COUNT);
  const hiddenTests = tests.slice(VISIBLE_TEST_COUNT);

  expect(visibleTests.every((visibleTest) => "expected" in visibleTest)).toBe(true);
  expect(hiddenTests.length).toBeGreaterThan(0);
  for (const hiddenTest of hiddenTests) {
    expect(Object.keys(hiddenTest).sort()).toEqual(["check", "hidden"]);
  }
});

test("scrambled inputs can be read back", () => {
  const testInputs = [[1, -2], "café", true, 98.6];
  expect(unscramble(scramble(testInputs))).toEqual(testInputs);
});

test("only the right answer matches a hidden test's fingerprint", async () => {
  const rightAnswer = await createFingerprint("dog-years", [4], 28);

  expect(await createFingerprint("dog-years", [4], 28)).toBe(rightAnswer);
  expect(await createFingerprint("dog-years", [4], 27)).not.toBe(rightAnswer);
});
