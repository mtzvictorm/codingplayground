import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { Browser } from "./browser.js";
import { START_LIMIT_MS, startServer, stopServer } from "./serverProgram.js";
import { standInGoogleArguments, startStandInGoogle } from "./standInGoogle.js";
import { eraseTestDatabase, runSql, testDatabaseArguments } from "./testDatabase.js";

const SERVER_ADDRESS = "http://localhost:5086";
const CLASSES_ADDRESS = `${SERVER_ADDRESS}/teacher/classes`;
const INVITE_CODE = "test-invite-code";
const CODE_PATTERN = /^[2-9BCDFGHJKMNPQRSTVWXZ]{5}-[2-9BCDFGHJKMNPQRSTVWXZ]{5}$/;
const MAX_CLASSES = 20;

let standInGoogle;
let serverProcess;
let teacher;
let otherTeacher;

beforeAll(async () => {
  await eraseTestDatabase();
  standInGoogle = await startStandInGoogle();
  serverProcess = await startServer(SERVER_ADDRESS, [
    ...testDatabaseArguments, ...standInGoogleArguments, "--TeacherInviteCode", INVITE_CODE, "--WebsiteAddress", SERVER_ADDRESS,
  ]);
  teacher = await signInInvitedTeacher("1001");
  otherTeacher = await signInInvitedTeacher("2002");
}, START_LIMIT_MS);

afterAll(async () => {
  await stopServer(serverProcess);
  standInGoogle.close();
});

beforeEach(() => runSql("DELETE FROM teachers"));

test("a new class has a different working code for every seat", async () => {
  const newClass = await createClass(teacher, "  Period 3 ", 30);

  expect(newClass).toMatchObject({ name: "Period 3", deleteOn: getDateInMonths(12) });
  expect(newClass.seats.map((seat) => seat.seatNumber)).toEqual(Array.from({ length: 30 }, (_, index) => index + 1));
  expect(newClass.seats.every((seat) => CODE_PATTERN.test(seat.code))).toBe(true);
  expect(new Set(newClass.seats.map((seat) => seat.code)).size).toBe(30);
  expect(await getProgressStatus(newClass.seats[29].code)).toBe(200);
});

test("the list shows only the teacher's own classes, without codes", async () => {
  const first = await createClass(teacher, "Period 3", 2);
  const second = await createClass(teacher, "Period 5", 3);
  await createClass(otherTeacher, "Not yours", 4);

  expect(await getClasses(teacher)).toEqual([
    { classId: first.classId, name: "Period 3", seatCount: 2, deleteOn: first.deleteOn },
    { classId: second.classId, name: "Period 5", seatCount: 3, deleteOn: second.deleteOn },
  ]);
});

test("the class table counts solved challenges for every seat", async () => {
  const { classId } = await createClass(teacher, "Period 3", 3);
  await createClass(teacher, "Period 5", 1);
  await runSql(`
    INSERT INTO challenges VALUES ('left-the-site', 'loops', false) ON CONFLICT DO NOTHING;
    INSERT INTO progress
    SELECT seat_id, challenge_id, 2, solved_on
    FROM seats
    JOIN (VALUES
      (1, 'dog-years', date '2026-12-20'), (1, 'can-vote', NULL), (1, 'left-the-site', date '2026-12-20'),
      (2, 'can-vote', date '2026-12-21'), (2, 'dog-years', date '2026-12-22')
    ) AS saved (seat_number, challenge_id, solved_on) USING (seat_number)
    WHERE class_id = ${classId}`);

  const classTable = await getJson(teacher, `${CLASSES_ADDRESS}/${classId}`);

  const nothingSolved = { arrays: 0, conditionals: 0, loops: 0, strings: 0, variables: 0 };
  expect(classTable).toEqual({
    classId,
    name: "Period 3",
    deleteOn: getDateInMonths(12),
    challengesByCategory: { arrays: 20, conditionals: 20, loops: 20, strings: 20, variables: 20 },
    seats: [
      { seatNumber: 1, solvedByCategory: { ...nothingSolved, variables: 1 } },
      { seatNumber: 2, solvedByCategory: { ...nothingSolved, conditionals: 1, variables: 1 } },
      { seatNumber: 3, solvedByCategory: nothingSolved },
    ],
  });
  expect(await getJson(teacher, `${CLASSES_ADDRESS}/${classId}/seats/1`)).toEqual({
    seatNumber: 1,
    progress: [
      { challengeId: "can-vote", tries: 2, solvedOn: null },
      { challengeId: "dog-years", tries: 2, solvedOn: "2026-12-20" },
    ],
  });
  expect(await getJson(teacher, `${CLASSES_ADDRESS}/${classId}/seats/3`)).toEqual({ seatNumber: 3, progress: [] });
});

test("a teacher can't see another teacher's class or seat", async () => {
  const { classId } = await createClass(teacher, "Period 3", 2);
  await createClass(otherTeacher, "Period 1", 2);

  for (const address of [`${CLASSES_ADDRESS}/${classId}`, `${CLASSES_ADDRESS}/${classId}/seats/1`]) {
    expect((await teacher.fetch(address)).status).toBe(200);
    expect((await otherTeacher.fetch(address)).status).toBe(404);
    expect((await new Browser().fetch(address)).status).toBe(401);
  }
});

test("a teacher can't change anything in another teacher's class", async () => {
  const { classId, seats } = await createClass(teacher, "Period 3", 2);
  await createClass(otherTeacher, "Period 1", 2);
  const before = await getEverything();

  const requests = getChangeRequests(classId);
  for (const [method, address, body] of requests) {
    expect((await otherTeacher.send(method, address, body)).status).toBe(404);
  }

  expect(await getEverything()).toBe(before);
  expect(await getProgressStatus(seats[0].code)).toBe(200);
});

test("nothing works without signing in", async () => {
  const { classId } = await createClass(teacher, "Period 3", 2);
  const before = await getEverything();
  const visitor = new Browser();

  expect((await visitor.fetch(CLASSES_ADDRESS)).status).toBe(401);
  for (const [method, address, body] of [["POST", CLASSES_ADDRESS, { name: "Mine", seatCount: 1 }], ...getChangeRequests(classId)]) {
    expect((await visitor.send(method, address, body)).status).toBe(401);
  }

  expect(await getEverything()).toBe(before);
});

test("creating a class needs the invite code", async () => {
  standInGoogle.googleId = "3003";
  const uninvitedTeacher = new Browser();
  await uninvitedTeacher.signIn(SERVER_ADDRESS);

  const response = await uninvitedTeacher.send("POST", CLASSES_ADDRESS, { name: "Period 3", seatCount: 2 });

  expect(response.status).toBe(403);
  expect(await runSql("SELECT count(*) FROM teachers")).toBe("0");
});

test("deleting a class leaves nothing behind", async () => {
  const { classId, seats } = await createClass(teacher, "Period 3", 2);
  const keptClass = await createClass(teacher, "Period 5", 1);
  await addProgress(classId);

  expect((await teacher.fetch(`${CLASSES_ADDRESS}/${classId}`, { method: "DELETE" })).status).toBe(204);
  expect(await getProgressStatus(seats[0].code)).toBe(401);
  expect(await countRows()).toBe("1 teachers, 1 classes, 1 seats, 0 progress");

  // After the last class, there is no reason to keep the teacher's Google ID either.
  await teacher.fetch(`${CLASSES_ADDRESS}/${keptClass.classId}`, { method: "DELETE" });
  expect(await countRows()).toBe("0 teachers, 0 classes, 0 seats, 0 progress");
});

test("creating and deleting classes at the same moment never loses the new class", async () => {
  for (let round = 0; round < 10; round += 1) {
    const oldClass = await createClass(teacher, "Old", 1);

    const [newClass] = await Promise.all([
      createClass(teacher, "New", 1),
      teacher.fetch(`${CLASSES_ADDRESS}/${oldClass.classId}`, { method: "DELETE" }),
    ]);

    expect((await getClasses(teacher)).map(({ classId }) => classId)).toEqual([newClass.classId]);
    await teacher.fetch(`${CLASSES_ADDRESS}/${newClass.classId}`, { method: "DELETE" });
  }
});

test("a new code replaces the old one and keeps the progress", async () => {
  const { classId, seats } = await createClass(teacher, "Period 3", 2);
  await addProgress(classId);

  const response = await teacher.fetch(`${CLASSES_ADDRESS}/${classId}/seats/1/code`, { method: "POST" });
  const { seatNumber, code } = await response.json();

  expect(seatNumber).toBe(1);
  expect(code).toMatch(CODE_PATTERN);
  expect(await getProgressStatus(seats[0].code)).toBe(401);
  expect(await getProgressStatus(seats[1].code)).toBe(200);
  const saved = await fetch(`${SERVER_ADDRESS}/progress`, { headers: { "Student-Code": code } });
  expect((await saved.json()).progress).toEqual([{ challengeId: "dog-years", tries: 3, solvedOn: null }]);
});

test("deleting a seat removes only that seat", async () => {
  const { classId, seats } = await createClass(teacher, "Period 3", 2);
  await addProgress(classId);

  expect((await teacher.fetch(`${CLASSES_ADDRESS}/${classId}/seats/1`, { method: "DELETE" })).status).toBe(204);

  expect(await countRows()).toBe("1 teachers, 1 classes, 1 seats, 1 progress");
  expect(await getProgressStatus(seats[0].code)).toBe(401);
  expect(await getProgressStatus(seats[1].code)).toBe(200);
});

test("a teacher can choose a delete date up to 12 months away", async () => {
  const { classId } = await createClass(teacher, "Period 3", 1);
  const address = `${CLASSES_ADDRESS}/${classId}/delete-date`;

  expect((await teacher.send("PUT", address, { deleteOn: getDateInMonths(6) })).status).toBe(204);
  for (const deleteOn of [getDateInMonths(0), getDateInMonths(13), null]) {
    expect((await teacher.send("PUT", address, { deleteOn })).status).toBe(400);
  }

  expect((await getClasses(teacher))[0].deleteOn).toBe(getDateInMonths(6));
});

test.each([
  ["no name", { seatCount: 1 }],
  ["only spaces as a name", { name: "   ", seatCount: 1 }],
  ["a name over 40 characters", { name: "x".repeat(41), seatCount: 1 }],
  ["a hidden character in the name", { name: "Period\u0000 3", seatCount: 1 }],
  ["no seats", { name: "Period 3", seatCount: 0 }],
  ["too many seats", { name: "Period 3", seatCount: 61 }],
])("a class with %s is refused", async (_description, body) => {
  expect((await teacher.send("POST", CLASSES_ADDRESS, body)).status).toBe(400);
  expect(await countRows()).toBe("0 teachers, 0 classes, 0 seats, 0 progress");
});

test("a teacher can have up to 20 classes", async () => {
  for (let count = 0; count < MAX_CLASSES; count += 1) {
    await createClass(teacher, "Period 3", 1);
  }

  expect((await teacher.send("POST", CLASSES_ADDRESS, { name: "One more", seatCount: 1 })).status).toBe(409);
});

async function signInInvitedTeacher(googleId) {
  standInGoogle.googleId = googleId;
  const browser = new Browser();
  await browser.signIn(SERVER_ADDRESS);
  await browser.send("POST", `${SERVER_ADDRESS}/teacher/invite`, { inviteCode: INVITE_CODE });
  return browser;
}

async function createClass(browser, name, seatCount) {
  const response = await browser.send("POST", CLASSES_ADDRESS, { name, seatCount });
  expect(response.status).toBe(200);
  return response.json();
}

async function getClasses(browser) {
  return (await getJson(browser, CLASSES_ADDRESS)).classes;
}

async function getJson(browser, address) {
  const response = await browser.fetch(address);
  return response.json();
}

/** Every request that changes a class that already exists. */
function getChangeRequests(classId) {
  const classAddress = `${CLASSES_ADDRESS}/${classId}`;
  return [
    ["DELETE", classAddress],
    ["PUT", `${classAddress}/delete-date`, { deleteOn: getDateInMonths(6) }],
    ["POST", `${classAddress}/seats/1/code`],
    ["DELETE", `${classAddress}/seats/1`],
  ];
}

async function getProgressStatus(code) {
  const response = await fetch(`${SERVER_ADDRESS}/progress`, { headers: { "Student-Code": code } });
  return response.status;
}

/** Gives every seat in the class three tries at one challenge. */
function addProgress(classId) {
  return runSql(`INSERT INTO progress SELECT seat_id, 'dog-years', 3 FROM seats WHERE class_id = ${classId}`);
}

function countRows() {
  return runSql(`
    SELECT (SELECT count(*) FROM teachers) || ' teachers, ' || (SELECT count(*) FROM classes) || ' classes, '
      || (SELECT count(*) FROM seats) || ' seats, ' || (SELECT count(*) FROM progress) || ' progress'`);
}

/** Returns every class and seat as text, to check that nothing changed. */
function getEverything() {
  return runSql("SELECT * FROM classes JOIN seats USING (class_id) ORDER BY seat_id");
}

/** Returns a date such as "2026-12-30", counting from today. */
function getDateInMonths(months) {
  const today = new Date();
  const lastDayOfMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + months + 1, 0)).getUTCDate();
  const day = Math.min(today.getUTCDate(), lastDayOfMonth);
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + months, day)).toISOString().slice(0, 10);
}
