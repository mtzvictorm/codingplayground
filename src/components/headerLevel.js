import { getChallenges } from "../services/challenges.js";
import { countSolved, getLevel } from "../services/progress.js";
import { createLevelBadge } from "./levelBadge.js";

/** Updates the level and the number of solved challenges at the top of every page. */
export function updateHeaderLevel() {
  const challenges = getChallenges();
  const totalSolved = countSolved(challenges);
  const headerLevel = document.getElementById("level");

  headerLevel.replaceChildren(
    createLevelBadge(getLevel(totalSolved)),
    ` ${totalSolved} of ${challenges.length} solved`,
  );
}
