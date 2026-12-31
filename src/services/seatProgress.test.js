import { expect, test, vi } from "vitest";
import { groupSeatProgress } from "./seatProgress.js";

vi.mock("./challenges.js", () => ({
  findChallenge: (id) => (id === "not-on-this-site" ? undefined : { id }),
}));

test("shows the hardest unsolved challenges and the newest solved ones first", () => {
  const { unsolved, solved } = groupSeatProgress([
    { challengeId: "a", tries: 2, solvedOn: null },
    { challengeId: "b", tries: 9, solvedOn: null },
    { challengeId: "c", tries: 1, solvedOn: "2026-12-30" },
    { challengeId: "d", tries: 4, solvedOn: "2027-01-02" },
    { challengeId: "not-on-this-site", tries: 4, solvedOn: null },
  ]);

  expect(unsolved.map((item) => item.challengeId)).toEqual(["b", "a"]);
  expect(solved.map((item) => item.challengeId)).toEqual(["d", "c"]);
});
