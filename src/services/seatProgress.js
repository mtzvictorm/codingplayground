import { findChallenge } from "./challenges.js";

/**
 * Splits a seat's progress into the challenges the student is still working on, with the most tries first,
 * and the ones they solved, with the newest first.
 */
export function groupSeatProgress(progress) {
  const items = progress
    .map((item) => ({ ...item, challenge: findChallenge(item.challengeId) }))
    .filter((item) => item.challenge); // skips a challenge this version of the site doesn't have

  return {
    unsolved: items.filter((item) => !item.solvedOn).sort((first, second) => second.tries - first.tries),
    solved: items.filter((item) => item.solvedOn).sort((first, second) => second.solvedOn.localeCompare(first.solvedOn)),
  };
}
