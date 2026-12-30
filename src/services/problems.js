// Loads the problems from public/problems/. The site calls them "challenges" when it talks to students.
import { siteVersion } from "./siteUpdate.js";

/** The categories, in the order students see them. Each has a file such as public/problems/loops.json. */
export const categories = [
  { id: "variables", name: "Variables" },
  { id: "strings", name: "Strings" },
  { id: "conditionals", name: "Conditionals" },
  { id: "loops", name: "Loops" },
  { id: "arrays", name: "Arrays" },
];

let problems = [];

/** Loads every problem. Call this once, before showing any page. */
export async function loadProblems() {
  const problemLists = await Promise.all(categories.map(loadCategory));
  problems = problemLists.flat();
}

/** Returns every problem, in the order students see them. */
export function getProblems() {
  return problems;
}

/** Returns the problem with this id, if there is one. */
export function findProblem(problemId) {
  return problems.find((problem) => problem.id === problemId);
}

/** Returns the name students see for a category id, such as "Loops" for "loops". */
export function getCategoryName(categoryId) {
  return categories.find((category) => category.id === categoryId).name;
}

async function loadCategory(category) {
  // The version makes browsers load new files after an update.
  const response = await fetch(`./problems/${category.id}.json?v=${siteVersion}`);
  if (!response.ok) {
    throw new Error(`${category.id}.json couldn't load: ${response.status}`);
  }
  return response.json();
}
