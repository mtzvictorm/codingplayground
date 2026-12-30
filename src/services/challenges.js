// Loads the challenges from public/challenges/.
import { siteVersion } from "./siteUpdate.js";

/** The categories, in the order students see them. Each has a file such as public/challenges/loops.json. */
export const categories = [
  { id: "variables", name: "Variables" },
  { id: "strings", name: "Strings" },
  { id: "conditionals", name: "Conditionals" },
  { id: "loops", name: "Loops" },
  { id: "arrays", name: "Arrays" },
];

let challenges = [];

/** Loads every challenge. Call this once, before showing any page. */
export async function loadChallenges() {
  const challengeLists = await Promise.all(categories.map(loadCategory));
  challenges = challengeLists.flat();
}

/** Returns every challenge, in the order students see them. */
export function getChallenges() {
  return challenges;
}

/** Returns the challenge with this id, if there is one. */
export function findChallenge(challengeId) {
  return challenges.find((challenge) => challenge.id === challengeId);
}

/** Returns the name students see for a category id, such as "Loops" for "loops". */
export function getCategoryName(categoryId) {
  return categories.find((category) => category.id === categoryId).name;
}

async function loadCategory(category) {
  // The version makes browsers load new files after an update.
  const response = await fetch(`./challenges/${category.id}.json?v=${siteVersion}`);
  if (!response.ok) {
    throw new Error(`${category.id}.json couldn't load: ${response.status}`);
  }
  return response.json();
}
