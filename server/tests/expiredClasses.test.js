import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import { START_LIMIT_MS, startServer, stopServer } from "./serverProgram.js";
import { eraseTestDatabase, runSql, testDatabaseArguments } from "./testDatabase.js";

const SERVER_ADDRESS = "http://localhost:5087";
const HALF_A_SECOND = String(0.5 / 3600); // in hours
const TODAY = "(now() AT TIME ZONE 'UTC')::date";
const COUNT_ROWS = `
  SELECT (SELECT count(*) FROM classes), (SELECT count(*) FROM seats), (SELECT count(*) FROM progress)`;

beforeAll(async () => {
  await eraseTestDatabase();
  await startAndStopServer(); // creates the tables
}, START_LIMIT_MS);

beforeEach(() => runSql(`
  DELETE FROM teachers;
  INSERT INTO teachers (google_subject) VALUES ('expired only'), ('expired and current');
  INSERT INTO classes (teacher_id, name, delete_on)
  SELECT teacher_id, name, ${TODAY} + days
  FROM teachers
  JOIN (VALUES
    ('expired only', 'Yesterday', -1),
    ('expired and current', 'Last month', -30),
    ('expired and current', 'Today', 0),
    ('expired and current', 'Tomorrow', 1)
  ) AS new_classes (google_subject, name, days) USING (google_subject);
  INSERT INTO seats (class_id, seat_number, code_hash) SELECT class_id, 1, sha256(name::bytea) FROM classes;
  INSERT INTO progress (seat_id, challenge_id, tries) SELECT seat_id, 'dog-years', 1 FROM seats`));

test("starting the server deletes only classes whose date has passed, with their seats and progress", async () => {
  await startAndStopServer();

  expect(await runSql("SELECT name FROM classes ORDER BY name")).toBe("Today\nTomorrow");
  expect(await runSql(COUNT_ROWS)).toBe("2|2|2");
});

test("a teacher whose last class expired is deleted too", async () => {
  await startAndStopServer();

  expect(await runSql("SELECT google_subject FROM teachers")).toBe("expired and current");
});

test("a server that keeps running deletes a class when its date passes", async () => {
  const serverProcess = await startServer(SERVER_ADDRESS, [...testDatabaseArguments, "--HoursBetweenDeletions", HALF_A_SECOND]);
  try {
    await runSql(`UPDATE classes SET delete_on = ${TODAY} - 1 WHERE name = 'Today'`);

    await vi.waitFor(async () => {
      expect(await runSql("SELECT name FROM classes")).toBe("Tomorrow");
    }, { timeout: 4000, interval: 200 });
  } finally {
    await stopServer(serverProcess);
  }
});

async function startAndStopServer() {
  const serverProcess = await startServer(SERVER_ADDRESS, testDatabaseArguments);
  await stopServer(serverProcess);
}
