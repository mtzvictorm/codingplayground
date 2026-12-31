import { beforeEach, expect, test, vi } from "vitest";

const STORAGE_KEY = "coding-playground-class";
const CLASS_CODE = "K7M4Q-9XTRW";

let storedItems;
let server; // a small stand-in for the class server

/** Loads a fresh copy of studentClass.js, as if the student had just opened the site. */
function openSite() {
  vi.resetModules();
  return import("./studentClass.js");
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 31, 20, 0), toFake: ["Date"] });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  storedItems = new Map();
  server = { isOn: true, codes: [CLASS_CODE], progress: [], unknownIds: [], requests: [] };

  vi.stubGlobal("window", { addEventListener: () => {} });
  vi.stubGlobal("localStorage", {
    getItem: (key) => storedItems.get(key) ?? null,
    setItem: (key, value) => storedItems.set(key, value),
    removeItem: (key) => storedItems.delete(key),
  });
  vi.stubGlobal("fetch", async (address, { method, headers, body }) => {
    if (!server.isOn) {
      throw new TypeError("Failed to fetch");
    }
    const content = body ? JSON.parse(body) : undefined;
    server.requests.push({ address, method, headers, content });
    if (!server.codes.includes(headers["Student-Code"])) {
      return Response.json({ message: "This code doesn't work." }, { status: 401 });
    }
    return Response.json(method === "GET" ? { progress: server.progress } : { unknownChallengeIds: server.unknownIds });
  });
});

test("without a class, nothing is saved or sent", async () => {
  const site = await openSite();
  site.startSendingProgress();
  site.countRun("dog-years", true);

  expect(site.isInClass()).toBe(false);
  expect(server.requests).toEqual([]);
  expect(storedItems.size).toBe(0);
});

test("each run is counted and sent until the challenge is solved", async () => {
  const site = await openSite();
  await site.joinClass(" k7m4q-9xtrw ", []);

  for (const hasPassed of [false, true, false]) {
    site.countRun("dog-years", hasPassed);
    await waitUntilSent(site);
  }

  expect(getSentProgress()).toEqual([
    [{ challengeId: "dog-years", tries: 1, solvedOn: null }],
    [{ challengeId: "dog-years", tries: 2, solvedOn: "2026-12-31" }],
  ]);
});

test("only the class code, challenge ids, tries and dates are sent", async () => {
  const site = await openSite();
  await site.joinClass(CLASS_CODE, []);
  site.countRun("dog-years", true);
  await waitUntilSent(site);

  const { headers, content } = server.requests.at(-1);
  expect(Object.keys(headers).sort()).toEqual(["Content-Type", "Student-Code"]);
  expect(content).toEqual({ progress: [{ challengeId: "dog-years", tries: 1, solvedOn: "2026-12-31" }] });
});

test("progress made while the server is off is sent the next time the site opens", async () => {
  const firstVisit = await openSite();
  await firstVisit.joinClass(CLASS_CODE, []);
  server.isOn = false;
  firstVisit.countRun("dog-years", false);
  firstVisit.countRun("dog-years", true);
  firstVisit.countRun("greeting", false);
  await settle();
  expect(firstVisit.getSendingStatus()).toBe("waiting");

  server.isOn = true;
  const secondVisit = await openSite();
  secondVisit.startSendingProgress();
  await waitUntilSent(secondVisit);

  expect(getSentProgress()).toEqual([[
    { challengeId: "dog-years", tries: 2, solvedOn: "2026-12-31" },
    { challengeId: "greeting", tries: 1, solvedOn: null },
  ]]);
});

test("runs made during a send are sent right after it", async () => {
  const site = await openSite();
  await site.joinClass(CLASS_CODE, []);
  site.countRun("dog-years", false);
  site.countRun("dog-years", false);
  await waitUntilSent(site);

  expect(getSentProgress().at(-1)).toEqual([{ challengeId: "dog-years", tries: 2, solvedOn: null }]);
});

test("a challenge the server doesn't know yet is kept for later, without asking again and again", async () => {
  const site = await openSite();
  await site.joinClass(CLASS_CODE, []);
  server.unknownIds = ["brand-new"];
  site.countRun("brand-new", true);
  await settle();

  expect(getSentProgress()).toHaveLength(1);
  expect(site.getSendingStatus()).toBe("waiting");
});

test("sending doesn't repeat forever when the browser stops saving", async () => {
  const site = await openSite();
  await site.joinClass(CLASS_CODE, []);
  site.countRun("dog-years", false);
  localStorage.setItem = () => { throw new Error("Storage is full"); };
  await settle();

  expect(getSentProgress()).toHaveLength(1);
});

test("challenges solved before joining are sent only when the student agrees", async () => {
  server.progress = [{ challengeId: "greeting", tries: 4, solvedOn: "2026-12-01" }];
  const site = await openSite();

  await site.joinClass(CLASS_CODE, []);
  expect(getSentProgress()).toEqual([]);

  const solvedIds = await site.joinClass(CLASS_CODE, ["dog-years", "greeting"]);
  expect(getSentProgress()).toEqual([[{ challengeId: "dog-years", tries: 0, solvedOn: "2026-12-31" }]]);
  expect(solvedIds.sort()).toEqual(["dog-years", "greeting"]);
});

test("a wrong code doesn't join a class", async () => {
  const site = await openSite();

  await expect(site.joinClass("WRONG-CODE", [])).rejects.toThrow("This code doesn't work.");
  await expect(site.joinClass("çode", [])).rejects.toThrow("This code doesn't work.");
  expect(site.isInClass()).toBe(false);
});

test("sending stops when the code stops working", async () => {
  const site = await openSite();
  await site.joinClass(CLASS_CODE, []);
  server.codes = [];
  site.countRun("dog-years", false);
  await settle();
  const requestCount = server.requests.length;

  site.countRun("dog-years", false);
  await settle();

  expect(site.getSendingStatus()).toBe("code-stopped");
  expect(server.requests).toHaveLength(requestCount);
});

test("after leaving the class, nothing more is sent", async () => {
  const site = await openSite();
  await site.joinClass(CLASS_CODE, []);
  site.leaveClass();
  const requestCount = server.requests.length;

  site.countRun("dog-years", true);
  await settle();

  expect(site.isInClass()).toBe(false);
  expect(storedItems.has(STORAGE_KEY)).toBe(false);
  expect(server.requests).toHaveLength(requestCount);
});

function getSentProgress() {
  return server.requests.filter(({ method }) => method === "PUT").map(({ content }) => content.progress);
}

function waitUntilSent(site) {
  return vi.waitFor(() => expect(site.getSendingStatus()).toBe("sent"));
}

/** Waits long enough for every answer from the stand-in server. */
function settle() {
  return new Promise((resolve) => {
    setTimeout(resolve, 20);
  });
}
