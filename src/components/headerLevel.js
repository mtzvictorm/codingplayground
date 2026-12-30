import { challenges } from "../challenges.js";
import { levelFor, solvedCount } from "../progress.js";
import { createLevelBadge } from "./levelBadge.js";

/** Updates the level and the number of solved challenges at the top of every page. */
export function updateHeaderLevel() {
  const totalSolved = solvedCount(challenges);
  const headerLevel = document.getElementById("level");

  headerLevel.replaceChildren(
    createLevelBadge(levelFor(totalSolved)),
    ` ${totalSolved} of ${challenges.length} solved`,
  );
}
