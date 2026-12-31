import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { Browser } from "./browser.js";
import { START_LIMIT_MS, runServerCommand, startServer, stopServer } from "./serverProgram.js";
import { standInGoogleArguments, startStandInGoogle } from "./standInGoogle.js";
import { eraseTestDatabase, runSql, testDatabaseArguments } from "./testDatabase.js";

const SERVER_ADDRESS = "http://localhost:5084";
const INVITE_CODE = "test-invite-code";
const MAX_WRONG_CODES = 100;
const signInArguments = [...testDatabaseArguments, ...standInGoogleArguments, "--TeacherInviteCode", INVITE_CODE, "--WebsiteAddress", SERVER_ADDRESS];

let standInGoogle;
let serverProcess;

beforeAll(async () => {
  await eraseTestDatabase();
  standInGoogle = await startStandInGoogle();
  serverProcess = await startServer(SERVER_ADDRESS, signInArguments);
}, START_LIMIT_MS);

afterAll(async () => {
  await stopServer(serverProcess);
  standInGoogle.close();
});

beforeEach(() => {
  standInGoogle.googleId = "1001";
});

test("nobody is signed in at first", async () => {
  expect(await getTeacher(new Browser())).toEqual({ isSignedIn: false, isInvited: false });
});

test("a teacher signs in, enters the invite code and signs out", async () => {
  const browser = new Browser();

  const lastAddress = await browser.signIn(SERVER_ADDRESS);
  expect(lastAddress).toBe(`${SERVER_ADDRESS}/#/teacher`);
  expect(await getTeacher(browser)).toEqual({ isSignedIn: true, isInvited: false });

  expect((await sendInviteCode(browser, INVITE_CODE)).status).toBe(204);
  expect(await getTeacher(browser)).toEqual({ isSignedIn: true, isInvited: true });

  await browser.fetch(`${SERVER_ADDRESS}/teacher/sign-out`, { method: "POST" });
  expect(await getTeacher(browser)).toEqual({ isSignedIn: false, isInvited: false });
});

test("the server asks Google only for the ID number, and lets the teacher pick an account", async () => {
  await new Browser().signIn(SERVER_ADDRESS);

  const settings = standInGoogle.signInAddress.searchParams;
  expect(settings.get("scope")).toBe("openid");
  expect(settings.get("prompt")).toBe("select_account");
  expect(settings.get("redirect_uri")).toBe(`${SERVER_ADDRESS}/signin-google`);
});

test("signing in saves nothing in the database", async () => {
  const browser = new Browser();
  await browser.signIn(SERVER_ADDRESS);
  await sendInviteCode(browser, INVITE_CODE);

  expect(await runSql("SELECT count(*) FROM teachers")).toBe("0");
});

test("a teacher who already has a class doesn't need the invite code", async () => {
  await runSql("INSERT INTO teachers (google_subject) VALUES ('2002')");
  standInGoogle.googleId = "2002";
  const browser = new Browser();

  await browser.signIn(SERVER_ADDRESS);
  const teacher = await getTeacher(browser);
  await runSql("DELETE FROM teachers");

  expect(teacher).toEqual({ isSignedIn: true, isInvited: true });
});

test("a teacher who presses Cancel at Google comes back without signing in", async () => {
  standInGoogle.googleId = null;
  const browser = new Browser();

  const lastAddress = await browser.signIn(SERVER_ADDRESS);

  expect(lastAddress).toBe(`${SERVER_ADDRESS}/#/teacher`);
  expect(await getTeacher(browser)).toEqual({ isSignedIn: false, isInvited: false });
});

test("a return from Google that this browser didn't ask for is refused", async () => {
  const browser = new Browser();

  await browser.follow(`${SERVER_ADDRESS}/signin-google?code=code-for-1001&state=made-up`);

  expect(await getTeacher(browser)).toEqual({ isSignedIn: false, isInvited: false });
});

test("a changed cookie doesn't sign anyone in", async () => {
  const browser = new Browser();
  await browser.signIn(SERVER_ADDRESS);

  browser.cookies.set("Teacher", `${browser.cookies.get("Teacher").slice(0, -8)}AAAAAAAA`);

  expect(await getTeacher(browser)).toEqual({ isSignedIn: false, isInvited: false });
});

test("the invite code needs a sign-in first", async () => {
  expect((await sendInviteCode(new Browser(), INVITE_CODE)).status).toBe(401);
});

test("a wrong invite code is refused, and too many make the address wait", async () => {
  const browser = new Browser();
  await browser.signIn(SERVER_ADDRESS);
  const guesser = { "CF-Connecting-IP": "203.0.113.1" };

  for (let count = 0; count < MAX_WRONG_CODES; count += 1) {
    expect((await sendInviteCode(browser, "wrong-invite-code", guesser)).status).toBe(403);
  }

  expect((await sendInviteCode(browser, INVITE_CODE, guesser)).status).toBe(429);
  expect(await getTeacher(browser)).toEqual({ isSignedIn: true, isInvited: false });
});

test("page scripts can't read the sign-in cookie", async () => {
  const browser = new Browser();
  await browser.signIn(SERVER_ADDRESS);

  expect(browser.lastCookieText).toMatch(/^Teacher=.*samesite=lax.*httponly/i);
});

test("only the website's own pages can read the answers", async () => {
  const askFrom = (pageAddress) => fetch(`${SERVER_ADDRESS}/teacher`, { headers: { Origin: pageAddress } });

  expect((await askFrom(SERVER_ADDRESS)).headers.get("Access-Control-Allow-Origin")).toBe(SERVER_ADDRESS);
  expect((await askFrom("https://example.com")).headers.get("Access-Control-Allow-Origin")).toBeNull();
});

test("the server doesn't start with half of the sign-in settings", async () => {
  const withoutInviteCode = [...testDatabaseArguments, ...standInGoogleArguments, "--TeacherInviteCode", ""];
  const withoutWebsite = [...signInArguments, "--WebsiteAddress", ""];
  const withoutSecret = [...signInArguments, "--Google:ClientSecret", ""];

  expect(await runServerCommand("start", withoutInviteCode)).toBe(1);
  expect(await runServerCommand("start", withoutSecret)).toBe(1);
  expect(await runServerCommand("start", withoutWebsite)).toBe(1);
}, START_LIMIT_MS);

async function getTeacher(browser) {
  const response = await browser.fetch(`${SERVER_ADDRESS}/teacher`);
  return response.json();
}

function sendInviteCode(browser, inviteCode, extraHeaders = {}) {
  return browser.send("POST", `${SERVER_ADDRESS}/teacher/invite`, { inviteCode }, extraHeaders);
}
