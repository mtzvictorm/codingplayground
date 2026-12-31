import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { START_LIMIT_MS, runServerCommand, startServer, stopServer } from "./serverProgram.js";
import { standInGoogleArguments, startStandInGoogle } from "./standInGoogle.js";
import { eraseTestDatabase, runSql, testDatabaseArguments } from "./testDatabase.js";

const SERVER_ADDRESS = "http://localhost:5084";
const INVITE_CODE = "test-invite-code";
const MAX_WRONG_CODES = 100;
const signInArguments = [...testDatabaseArguments, ...standInGoogleArguments, "--TeacherInviteCode", INVITE_CODE];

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

  const lastAddress = await browser.signIn();
  expect(lastAddress).toBe(`${SERVER_ADDRESS}/teacher`);
  expect(await getTeacher(browser)).toEqual({ isSignedIn: true, isInvited: false });

  expect((await sendInviteCode(browser, INVITE_CODE)).status).toBe(204);
  expect(await getTeacher(browser)).toEqual({ isSignedIn: true, isInvited: true });

  await browser.fetch(`${SERVER_ADDRESS}/teacher/sign-out`, { method: "POST" });
  expect(await getTeacher(browser)).toEqual({ isSignedIn: false, isInvited: false });
});

test("the server asks Google only for the ID number, and lets the teacher pick an account", async () => {
  await new Browser().signIn();

  const settings = standInGoogle.signInAddress.searchParams;
  expect(settings.get("scope")).toBe("openid");
  expect(settings.get("prompt")).toBe("select_account");
  expect(settings.get("redirect_uri")).toBe(`${SERVER_ADDRESS}/signin-google`);
});

test("signing in saves nothing in the database", async () => {
  const browser = new Browser();
  await browser.signIn();
  await sendInviteCode(browser, INVITE_CODE);

  expect(await runSql("SELECT count(*) FROM teachers")).toBe("0");
});

test("a teacher who already has a class doesn't need the invite code", async () => {
  await runSql("INSERT INTO teachers (google_subject) VALUES ('2002')");
  standInGoogle.googleId = "2002";
  const browser = new Browser();

  await browser.signIn();
  const teacher = await getTeacher(browser);
  await runSql("DELETE FROM teachers");

  expect(teacher).toEqual({ isSignedIn: true, isInvited: true });
});

test("a teacher who presses Cancel at Google comes back without signing in", async () => {
  standInGoogle.googleId = null;
  const browser = new Browser();

  const lastAddress = await browser.signIn();

  expect(lastAddress).toBe(`${SERVER_ADDRESS}/teacher`);
  expect(await getTeacher(browser)).toEqual({ isSignedIn: false, isInvited: false });
});

test("a return from Google that this browser didn't ask for is refused", async () => {
  const browser = new Browser();

  await browser.follow(`${SERVER_ADDRESS}/signin-google?code=code-for-1001&state=made-up`);

  expect(await getTeacher(browser)).toEqual({ isSignedIn: false, isInvited: false });
});

test("a changed cookie doesn't sign anyone in", async () => {
  const browser = new Browser();
  await browser.signIn();

  browser.cookies.set("Teacher", `${browser.cookies.get("Teacher").slice(0, -8)}AAAAAAAA`);

  expect(await getTeacher(browser)).toEqual({ isSignedIn: false, isInvited: false });
});

test("the invite code needs a sign-in first", async () => {
  expect((await sendInviteCode(new Browser(), INVITE_CODE)).status).toBe(401);
});

test("a wrong invite code is refused, and too many make the address wait", async () => {
  const browser = new Browser();
  await browser.signIn();
  const guesser = { "CF-Connecting-IP": "203.0.113.1" };

  for (let count = 0; count < MAX_WRONG_CODES; count += 1) {
    expect((await sendInviteCode(browser, "wrong-invite-code", guesser)).status).toBe(403);
  }

  expect((await sendInviteCode(browser, INVITE_CODE, guesser)).status).toBe(429);
  expect(await getTeacher(browser)).toEqual({ isSignedIn: true, isInvited: false });
});

test("page scripts can't read the sign-in cookie", async () => {
  const browser = new Browser();
  await browser.signIn();

  expect(browser.lastCookieText).toMatch(/^Teacher=.*samesite=lax.*httponly/i);
});

test("the server doesn't start with half of the sign-in settings", async () => {
  const withoutInviteCode = [...testDatabaseArguments, ...standInGoogleArguments, "--TeacherInviteCode", ""];
  const withoutSecret = [...signInArguments, "--Google:ClientSecret", ""];

  expect(await runServerCommand("start", withoutInviteCode)).toBe(1);
  expect(await runServerCommand("start", withoutSecret)).toBe(1);
}, START_LIMIT_MS);

/** Keeps cookies and follows redirects, the way a real browser does. */
class Browser {
  cookies = new Map();
  lastCookieText = "";

  async fetch(address, options = {}) {
    const cookieText = [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    const response = await fetch(address, {
      ...options,
      headers: { ...options.headers, Cookie: cookieText },
      redirect: "manual",
    });

    for (const newCookie of response.headers.getSetCookie()) {
      const [, name, value] = newCookie.match(/^([^=]+)=([^;]*)/);
      this.lastCookieText = newCookie;
      if (value === "") {
        this.cookies.delete(name); // an empty value is how a server removes a cookie
      } else {
        this.cookies.set(name, value);
      }
    }
    return response;
  }

  /** Opens an address and follows every redirect. Returns the last address. */
  async follow(address) {
    const response = await this.fetch(address);
    const nextAddress = response.headers.get("Location");
    return nextAddress ? this.follow(new URL(nextAddress, address).href) : address;
  }

  signIn() {
    return this.follow(`${SERVER_ADDRESS}/teacher/sign-in`);
  }
}

async function getTeacher(browser) {
  const response = await browser.fetch(`${SERVER_ADDRESS}/teacher`);
  return response.json();
}

function sendInviteCode(browser, inviteCode, extraHeaders = {}) {
  return browser.fetch(`${SERVER_ADDRESS}/teacher/invite`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...extraHeaders },
    body: JSON.stringify({ inviteCode }),
  });
}
