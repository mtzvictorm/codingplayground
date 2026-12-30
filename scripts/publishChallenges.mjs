// Reads the full challenges in solutions/ (never committed) and writes public/challenges/ without the answers.
// The first three tests stay visible. For the rest, the input is scrambled and the expected answer
// is replaced by a one-way fingerprint.
import { readFileSync, writeFileSync } from "node:fs";
import { categories } from "../src/services/challenges.js";
import { createFingerprint, scramble } from "../src/services/hiddenTests.js";
import { formatChallenges } from "./formatChallenges.mjs";

const VISIBLE_TEST_COUNT = 3;

for (const category of categories) {
  const challenges = JSON.parse(readFileSync(`solutions/${category.id}.json`, "utf8"));
  const publicChallenges = await Promise.all(challenges.map(removeAnswers));
  writeFileSync(`public/challenges/${category.id}.json`, formatChallenges(publicChallenges));
  console.log(`${category.name}: ${publicChallenges.length} challenges`);
}

async function removeAnswers({ solution, tests, ...details }) {
  const visibleTests = tests.slice(0, VISIBLE_TEST_COUNT);
  const hiddenTests = tests.slice(VISIBLE_TEST_COUNT).map((test) => hideTest(details.id, test));
  return { ...details, tests: [...visibleTests, ...(await Promise.all(hiddenTests))] };
}

async function hideTest(challengeId, { args, expected }) {
  return { hidden: scramble(args), check: await createFingerprint(challengeId, args, expected) };
}
