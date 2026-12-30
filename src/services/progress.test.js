import { beforeEach, expect, test, vi } from "vitest";

const STORAGE_KEY = "coding-playground";
let storedItems;

/** Loads a fresh copy of progress.js, as if the student had just opened the site. */
function openSite() {
  vi.resetModules();
  return import("./progress.js");
}

beforeEach(() => {
  storedItems = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key) => storedItems.get(key) ?? null,
    setItem: (key, value) => storedItems.set(key, value),
  });
});

test("solved challenges and code are still there after reopening the site", async () => {
  const firstVisit = await openSite();
  firstVisit.markSolved("dog-years");
  firstVisit.saveCode("dog-years", "return 7 * years;");

  const secondVisit = await openSite();
  expect(secondVisit.isSolved("dog-years")).toBe(true);
  expect(secondVisit.getSavedCode("dog-years")).toBe("return 7 * years;");
});

test("solving a challenge twice counts once", async () => {
  const progress = await openSite();
  progress.markSolved("dog-years");
  progress.markSolved("dog-years");

  expect(progress.countSolved([{ id: "dog-years" }, { id: "greeting" }])).toBe(1);
  expect(JSON.parse(storedItems.get(STORAGE_KEY)).solved).toEqual(["dog-years"]);
});

test("damaged saved data starts fresh instead of breaking the site", async () => {
  storedItems.set(STORAGE_KEY, "{broken");
  const progress = await openSite();

  expect(progress.isSolved("dog-years")).toBe(false);
});

test("the site knows when the browser blocks saving", async () => {
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => { throw new Error("Storage is blocked"); },
  });
  const progress = await openSite();
  progress.markSolved("dog-years");

  expect(progress.isSolved("dog-years")).toBe(true);
  expect(progress.isProgressSaved()).toBe(false);
});

test.each([
  [4, undefined, "Bronze"],
  [5, "Bronze", "Silver"],
  [99, "Platinum", "Diamond"],
  [100, "Diamond", undefined],
])("%i solved challenges: level is %s and next is %s", async (solvedCount, level, nextLevel) => {
  const progress = await openSite();

  expect(progress.getLevel(solvedCount)?.name).toBe(level);
  expect(progress.getNextLevel(solvedCount)?.name).toBe(nextLevel);
});
