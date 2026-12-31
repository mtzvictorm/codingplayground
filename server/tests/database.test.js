import { beforeAll, describe, expect, test } from "vitest";
import { START_LIMIT_MS, runServerCommand, startServer, stopServer } from "./serverProgram.js";
import { eraseTestDatabase, runSql, testDatabaseArguments } from "./testDatabase.js";

const SERVER_ADDRESS = "http://localhost:5082";
const ADD_MADE_UP_CLASSES = "add-made-up-classes";
const COUNT_ROWS = `
  SELECT (SELECT count(*) FROM classes), (SELECT count(*) FROM seats), (SELECT count(*) FROM progress)`;

beforeAll(async () => {
  await eraseTestDatabase();
  await startAndStopServer();
  await runServerCommand(ADD_MADE_UP_CLASSES, testDatabaseArguments);
}, START_LIMIT_MS);

test("starting creates the five tables and the list of finished migrations", async () => {
  const tables = await runSql("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename");

  expect(tables.split("\n")).toEqual([
    "challenges", "classes", "progress", "schema_migrations", "seats", "teachers",
  ]);
});

test("starting again keeps the data and runs no migration twice", async () => {
  const rowsBefore = await runSql(COUNT_ROWS);

  await startAndStopServer();

  expect(await runSql(COUNT_ROWS)).toBe(rowsBefore);
  expect(await runSql("SELECT version FROM schema_migrations")).toBe("1");
}, START_LIMIT_MS);

test("the database lists all 100 challenges, 20 in each category", async () => {
  const categories = await runSql("SELECT category, count(*) FROM challenges WHERE is_active GROUP BY category ORDER BY category");

  expect(categories.split("\n")).toEqual([
    "arrays|20", "conditionals|20", "loops|20", "strings|20", "variables|20",
  ]);
});

test("a challenge that left the site is marked as removed, and its progress stays", async () => {
  await runSql("INSERT INTO challenges (challenge_id, category) VALUES ('old-challenge', 'loops')");
  await runSql("INSERT INTO progress SELECT min(seat_id), 'old-challenge', 3, NULL FROM seats");

  await startAndStopServer();

  expect(await runSql("SELECT challenge_id FROM challenges WHERE NOT is_active")).toBe("old-challenge");
  expect(await runSql("SELECT tries FROM progress WHERE challenge_id = 'old-challenge'")).toBe("3");
}, START_LIMIT_MS);

test("a challenge that comes back to the site is active again", async () => {
  await runSql("UPDATE challenges SET is_active = false WHERE challenge_id = 'dog-years'");

  await startAndStopServer();

  expect(await runSql("SELECT is_active FROM challenges WHERE challenge_id = 'dog-years'")).toBe("t");
}, START_LIMIT_MS);

test("adding the made-up classes twice doesn't make duplicates", async () => {
  const exitCode = await runServerCommand(ADD_MADE_UP_CLASSES, testDatabaseArguments);

  expect(exitCode).toBe(0);
  expect(await runSql(COUNT_ROWS)).toBe("2|60|2972");
}, START_LIMIT_MS);

test("the made-up classes go to a teacher who has signed in, and leave that teacher's own class alone", async () => {
  await runSql(`
    INSERT INTO teachers (google_subject) VALUES ('1001');
    INSERT INTO classes (teacher_id, name, delete_on) SELECT teacher_id, 'Mine', '2030-01-01' FROM teachers WHERE google_subject = '1001'`);

  await runServerCommand(ADD_MADE_UP_CLASSES, testDatabaseArguments);

  const classes = await runSql("SELECT google_subject, name FROM classes JOIN teachers USING (teacher_id) ORDER BY class_id");
  await runSql("DELETE FROM classes WHERE name = 'Mine'"); // the tests below expect only the made-up classes
  expect(classes.split("\n")).toEqual(["1001|Mine", "1001|Made-up period 3", "1001|Made-up period 5"]);
}, START_LIMIT_MS);

test("made-up classes are refused outside development", async () => {
  const exitCode = await runServerCommand(ADD_MADE_UP_CLASSES, [...testDatabaseArguments, "--environment", "Production"]);

  expect(exitCode).toBe(1);
}, START_LIMIT_MS);

describe("the database refuses", () => {
  const aClass = "(SELECT min(class_id) FROM classes)";
  const aSeat = "(SELECT min(seat_id) FROM seats)"; // seat 1, which has no progress
  const aTeacher = "(SELECT min(teacher_id) FROM teachers)";
  const aHash = "sha256('new')";

  test.each([
    ["a class without a teacher", `INSERT INTO classes (teacher_id, name, delete_on) VALUES (0, 'A', '2030-01-01')`, "foreign key constraint"],
    ["a class with an empty name", `INSERT INTO classes (teacher_id, name, delete_on) VALUES (${aTeacher}, '', '2030-01-01')`, "classes_name_check"],
    ["a class name over 40 letters", `INSERT INTO classes (teacher_id, name, delete_on) VALUES (${aTeacher}, repeat('a', 41), '2030-01-01')`, "classes_name_check"],
    ["the same seat number twice in a class", `INSERT INTO seats (class_id, seat_number, code_hash) VALUES (${aClass}, 1, ${aHash})`, "seats_class_id_seat_number_key"],
    ["seat number 61", `INSERT INTO seats (class_id, seat_number, code_hash) VALUES (${aClass}, 61, ${aHash})`, "seats_seat_number_check"],
    ["the same code for two seats", `INSERT INTO seats (class_id, seat_number, code_hash) SELECT ${aClass}, 31, min(code_hash::text)::bytea FROM seats`, "seats_code_hash_key"],
    ["a code that isn't scrambled", `INSERT INTO seats (class_id, seat_number, code_hash) VALUES (${aClass}, 31, 'K7M4Q-9XTRW')`, "seats_code_hash_check"],
    ["progress for an unknown challenge", `INSERT INTO progress VALUES (${aSeat}, 'not-a-challenge', 1, NULL)`, "foreign key constraint"],
    ["a number of tries below 0", `INSERT INTO progress VALUES (${aSeat}, 'dog-years', -1, NULL)`, "progress_tries_check"],
    ["a date that doesn't exist", `INSERT INTO progress VALUES (${aSeat}, 'dog-years', 1, '2027-02-30')`, "out of range"],
    ["the same challenge twice for a seat", `INSERT INTO progress SELECT * FROM progress LIMIT 1`, "progress_pkey"],
  ])("%s", async (_description, sql, brokenRule) => {
    await expect(runSql(sql)).rejects.toThrow(brokenRule);
  });
});

test("deleting a teacher deletes their classes, seats and progress", async () => {
  await runSql("DELETE FROM teachers");

  expect(await runSql(COUNT_ROWS)).toBe("0|0|0");
});

async function startAndStopServer() {
  const serverProcess = await startServer(SERVER_ADDRESS, testDatabaseArguments);
  await stopServer(serverProcess);
}
