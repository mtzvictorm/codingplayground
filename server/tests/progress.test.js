import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { START_LIMIT_MS, runServerCommand, startServer, stopServer } from "./serverProgram.js";
import { eraseTestDatabase, runSql, testDatabaseArguments } from "./testDatabase.js";

const SERVER_ADDRESS = "http://localhost:5083";
const EMPTY_SEAT_CODE = "PRACTICE-1";
const FINISHED_SEAT_CODE = "PRACTICE-2";
const WRONG_CODE = "WRONG-CODE";
const MAX_WRONG_CODES = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

let serverProcess;

beforeAll(async () => {
  await eraseTestDatabase();
  await runServerCommand("add-made-up-classes", testDatabaseArguments);
  serverProcess = await startServer(SERVER_ADDRESS, testDatabaseArguments);
}, START_LIMIT_MS);

afterAll(() => stopServer(serverProcess));

beforeEach(() => runSql("DELETE FROM progress USING seats WHERE seats.seat_id = progress.seat_id AND seat_number = 1"));

test("saved progress comes back with the same code", async () => {
  const progress = [
    { challengeId: "can-vote", tries: 3, solvedOn: null },
    { challengeId: "dog-years", tries: 7, solvedOn: "2026-12-30" },
  ];

  const response = await saveProgress(progress);

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ unknownChallengeIds: [] });
  expect(await getSavedProgress()).toEqual(progress);
});

test("a code works in small letters and without the dash", async () => {
  const response = await getProgress("practice2");

  expect(response.status).toBe(200);
  expect((await response.json()).progress).toHaveLength(100);
});

test("saves can repeat and arrive in any order", async () => {
  const saves = [
    { challengeId: "dog-years", tries: 3, solvedOn: null },
    { challengeId: "dog-years", tries: 5, solvedOn: "2026-12-20" },
    { challengeId: "dog-years", tries: 6, solvedOn: "2026-12-22" },
  ];

  for (const save of [...saves, ...saves.toReversed()]) {
    await saveProgress([save]);
  }

  expect(await getSavedProgress()).toEqual([{ challengeId: "dog-years", tries: 6, solvedOn: "2026-12-20" }]);
});

test("many saves at the same moment keep the highest number of tries", async () => {
  const tries = Array.from({ length: 50 }, (_, index) => index + 1);

  await Promise.all(tries.map((count) => saveProgress([{ challengeId: "dog-years", tries: count, solvedOn: null }])));

  expect(await getSavedProgress()).toEqual([{ challengeId: "dog-years", tries: 50, solvedOn: null }]);
});

test("one student's save doesn't change another student's progress", async () => {
  const progressBefore = await getSavedProgress(FINISHED_SEAT_CODE);

  await saveProgress([{ challengeId: "dog-years", tries: 999, solvedOn: null }]);

  expect(await getSavedProgress(FINISHED_SEAT_CODE)).toEqual(progressBefore);
});

test("an unknown challenge is reported, and the others are still saved", async () => {
  const knownChallenge = { challengeId: "dog-years", tries: 1, solvedOn: null };

  const response = await saveProgress([{ challengeId: "brand-new", tries: 1, solvedOn: null }, knownChallenge]);

  expect(await response.json()).toEqual({ unknownChallengeIds: ["brand-new"] });
  expect(await getSavedProgress()).toEqual([knownChallenge]);
});

test.each([
  ["tries below 0", { challengeId: "dog-years", tries: -1, solvedOn: null }],
  ["too many tries", { challengeId: "dog-years", tries: 10_000, solvedOn: null }],
  ["a date in the future", { challengeId: "dog-years", tries: 1, solvedOn: getDateInDays(3) }],
  ["a date that doesn't exist", { challengeId: "dog-years", tries: 1, solvedOn: "2026-02-30" }],
  ["a strange challenge id", { challengeId: "dog years; DROP TABLE seats", tries: 1, solvedOn: null }],
  ["no challenge id", { tries: 1, solvedOn: null }],
  ["an empty item", null],
])("%s is refused", async (_description, item) => {
  const response = await saveProgress([item]);

  expect(response.status).toBe(400);
  expect(await getSavedProgress()).toEqual([]);
});

test("tomorrow's date is allowed, because of time zones", async () => {
  const response = await saveProgress([{ challengeId: "dog-years", tries: 1, solvedOn: getDateInDays(1) }]);

  expect(response.status).toBe(200);
});

test("a wrong or missing code can't read or save anything", async () => {
  const progress = [{ challengeId: "dog-years", tries: 1, solvedOn: null }];

  expect((await getProgress(WRONG_CODE)).status).toBe(401);
  expect((await saveProgress(progress, WRONG_CODE)).status).toBe(401);
  expect((await fetch(`${SERVER_ADDRESS}/progress`)).status).toBe(401);
});

test("too many wrong codes make one address wait, but not the others", async () => {
  const guesser = { "CF-Connecting-IP": "203.0.113.1" };
  const classroom = { "CF-Connecting-IP": "203.0.113.2" };

  for (let count = 0; count < MAX_WRONG_CODES; count += 1) {
    expect((await getProgress(WRONG_CODE, guesser)).status).toBe(401);
  }

  expect((await getProgress(FINISHED_SEAT_CODE, guesser)).status).toBe(429);
  expect((await getProgress(FINISHED_SEAT_CODE, classroom)).status).toBe(200);
});

test("the database never holds a student code", async () => {
  const seatsWithPlainCode = await runSql(
    "SELECT count(*) FROM seats WHERE position('PRACTICE'::bytea IN code_hash) > 0 OR code_hash = sha256('PRACTICE1')",
  );

  expect(seatsWithPlainCode).toBe("0");
});

function getProgress(code, extraHeaders = {}) {
  return fetch(`${SERVER_ADDRESS}/progress`, { headers: { "Student-Code": code, ...extraHeaders } });
}

async function getSavedProgress(code = EMPTY_SEAT_CODE) {
  const response = await getProgress(code);
  return (await response.json()).progress;
}

function saveProgress(progress, code = EMPTY_SEAT_CODE) {
  return fetch(`${SERVER_ADDRESS}/progress`, {
    method: "PUT",
    headers: { "Student-Code": code, "Content-Type": "application/json" },
    body: JSON.stringify({ progress }),
  });
}

/** Returns a date such as "2026-12-30", counting from today. */
function getDateInDays(days) {
  return new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);
}
