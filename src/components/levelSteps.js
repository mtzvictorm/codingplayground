import { createElement } from "../createElement.js";
import { levels } from "../services/progress.js";
import { createLevelBadge } from "./levelBadge.js";

/** Creates the row of levels, from Bronze to Diamond, and marks the ones already reached. */
export function createLevelSteps(totalSolved) {
  const steps = levels.map((level) => {
    const isReached = totalSolved >= level.needed;
    return createElement("li", { className: isReached ? "reached" : "" },
      createLevelBadge(level),
      createElement("span", { textContent: isReached ? "Reached" : `${level.needed} solved` }),
    );
  });

  return createElement("ol", { className: "levels" }, ...steps);
}
