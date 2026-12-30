import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { createFingerprint, scramble, unscramble } from "./hiddenTests.js";
import { categories } from "./challenges.js";
import publishedChallengeIds from "./publishedChallengeIds.json";
import { getArgs } from "./studentProgram.js";

const VISIBLE_TEST_COUNT = 3;
const MIN_TEST_COUNT = 6;
const MAX_TEST_COUNT = 10;

const challengesByCategory = categories.map((category) => ({
  id: category.id,
  challenges: JSON.parse(readFileSync(`public/challenges/${category.id}.json`, "utf8")),
}));
const allChallenges = challengesByCategory.flatMap(({ challenges }) => challenges);

test("every challenge has its own id", () => {
  const uniqueIds = new Set(allChallenges.map((challenge) => challenge.id));
  expect(uniqueIds.size).toBe(allChallenges.length);
});

test("no published challenge id changes or disappears", () => {
  // Saved progress uses these ids. Add a new challenge's id to "published" in publishedChallengeIds.json.
  // If you take a challenge off the site on purpose, move its id to "removed".
  const currentIds = allChallenges.map((challenge) => challenge.id);
  expect(currentIds.toSorted()).toEqual(publishedChallengeIds.published.toSorted());
});

test("the id of a removed challenge is never used again", () => {
  const reusedIds = allChallenges.filter((challenge) => publishedChallengeIds.removed.includes(challenge.id));
  expect(reusedIds).toEqual([]);
});

test.each(challengesByCategory)("$id goes from easy to hard", ({ id, challenges }) => {
  const difficulties = challenges.map((challenge) => challenge.difficulty);

  expect(challenges.every((challenge) => challenge.category === id)).toBe(true);
  expect(difficulties.every((difficulty) => [1, 2, 3].includes(difficulty))).toBe(true);
  expect(difficulties).toEqual(difficulties.toSorted());
});

test.each(allChallenges)("$id shows three tests and hides the other answers", (challenge) => {
  const visibleTests = challenge.tests.slice(0, VISIBLE_TEST_COUNT);
  const hiddenTests = challenge.tests.slice(VISIBLE_TEST_COUNT);

  expect(challenge).not.toHaveProperty("solution");
  expect(challenge.starterCode).toContain(` ${challenge.methodName}(`);
  expect(challenge.starterCode).not.toContain("static");
  expect(visibleTests.every((visibleTest) => "expected" in visibleTest)).toBe(true);
  expect(hiddenTests.length).toBeGreaterThan(0);
  for (const hiddenTest of hiddenTests) {
    expect(Object.keys(hiddenTest).sort()).toEqual(["check", "hidden"]);
  }
});

test.each(allChallenges)("$id has 6 to 10 different tests", ({ tests }) => {
  const inputs = tests.map((challengeTest) => JSON.stringify(getArgs(challengeTest)));

  expect(tests.length).toBeGreaterThanOrEqual(MIN_TEST_COUNT);
  expect(tests.length).toBeLessThanOrEqual(MAX_TEST_COUNT);
  expect(new Set(inputs).size).toBe(tests.length);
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
