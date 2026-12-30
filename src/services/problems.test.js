import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { createFingerprint, scramble, unscramble } from "./hiddenTests.js";
import { categories } from "./problems.js";

const VISIBLE_TEST_COUNT = 3;

const problemsByCategory = categories.map((category) => ({
  id: category.id,
  problems: JSON.parse(readFileSync(`public/problems/${category.id}.json`, "utf8")),
}));
const allProblems = problemsByCategory.flatMap(({ problems }) => problems);

test("every problem has its own id", () => {
  const uniqueIds = new Set(allProblems.map((problem) => problem.id));
  expect(uniqueIds.size).toBe(allProblems.length);
});

test.each(problemsByCategory)("$id goes from easy to hard", ({ id, problems }) => {
  const difficulties = problems.map((problem) => problem.difficulty);

  expect(problems.every((problem) => problem.category === id)).toBe(true);
  expect(difficulties.every((difficulty) => [1, 2, 3].includes(difficulty))).toBe(true);
  expect(difficulties).toEqual(difficulties.toSorted());
});

test.each(allProblems)("$id shows three tests and hides the other answers", (problem) => {
  const visibleTests = problem.tests.slice(0, VISIBLE_TEST_COUNT);
  const hiddenTests = problem.tests.slice(VISIBLE_TEST_COUNT);

  expect(problem).not.toHaveProperty("solution");
  expect(problem.starterCode).toContain(` ${problem.methodName}(`);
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
