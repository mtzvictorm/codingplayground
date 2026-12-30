// Reads the full problems in solutions/ (never committed) and writes public/problems/ without the answers.
// The first three tests stay visible. For the rest, the input is scrambled and the expected answer
// is replaced by a one-way fingerprint.
import { readFileSync, writeFileSync } from "node:fs";
import { categories } from "../src/services/problems.js";
import { createFingerprint, scramble } from "../src/services/hiddenTests.js";
import { formatProblems } from "./formatProblems.mjs";

const VISIBLE_TEST_COUNT = 3;

for (const category of categories) {
  const problems = JSON.parse(readFileSync(`solutions/${category.id}.json`, "utf8"));
  const publicProblems = await Promise.all(problems.map(removeAnswers));
  writeFileSync(`public/problems/${category.id}.json`, formatProblems(publicProblems));
  console.log(`${category.name}: ${publicProblems.length} problems`);
}

async function removeAnswers({ solution, tests, ...details }) {
  const visibleTests = tests.slice(0, VISIBLE_TEST_COUNT);
  const hiddenTests = tests.slice(VISIBLE_TEST_COUNT).map((test) => hideTest(details.id, test));
  return { ...details, tests: [...visibleTests, ...(await Promise.all(hiddenTests))] };
}

async function hideTest(problemId, { args, expected }) {
  return { hidden: scramble(args), check: await createFingerprint(problemId, args, expected) };
}
