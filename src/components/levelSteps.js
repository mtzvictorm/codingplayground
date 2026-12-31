import { createElement } from "../createElement.js";
import { levels } from "../services/progress.js";

/** Creates the line of levels, from Bronze to Diamond, and fills it as far as the student has come. */
export function createLevelSteps(totalSolved) {
  const steps = levels.map((level, index) => {
    const previousNeeded = levels[index - 1]?.needed ?? 0;
    return createLevelStep(level, previousNeeded, totalSolved);
  });

  return createElement("ol", { className: "levels" }, ...steps);
}

function createLevelStep({ name, needed }, previousNeeded, totalSolved) {
  const isReached = totalSolved >= needed;
  const step = createElement("li", { className: isReached ? "reached" : "" },
    createElement("strong", { textContent: name }),
    createElement("span", { textContent: isReached ? "Reached" : `${needed} solved` }),
  );

  step.style.setProperty("--filled", `${getPercentFilled(previousNeeded, needed, totalSolved)}%`);
  return step;
}

function getPercentFilled(previousNeeded, needed, totalSolved) {
  const percent = (100 * (totalSolved - previousNeeded)) / (needed - previousNeeded);
  return Math.round(Math.min(100, Math.max(0, percent)));
}
