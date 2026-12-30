import { getProblems } from "../services/problems.js";
import { countSolved, getLevel } from "../services/progress.js";
import { createLevelBadge } from "./levelBadge.js";

/** Updates the level and the number of solved challenges at the top of every page. */
export function updateHeaderLevel() {
  const problems = getProblems();
  const totalSolved = countSolved(problems);
  const headerLevel = document.getElementById("level");

  headerLevel.replaceChildren(
    createLevelBadge(getLevel(totalSolved)),
    ` ${totalSolved} of ${problems.length} solved`,
  );
}
