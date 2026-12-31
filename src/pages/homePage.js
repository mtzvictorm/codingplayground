import { createCategorySection } from "../components/categorySection.js";
import { updateHeaderLevel } from "../components/headerLevel.js";
import { createLevelSteps } from "../components/levelSteps.js";
import { focusHeading } from "../components/pageStep.js";
import { createResetProgress } from "../components/resetProgress.js";
import { createElement } from "../createElement.js";
import { categories, getChallenges } from "../services/challenges.js";
import { hasClassServer } from "../services/classServer.js";
import { countSolved, getNextLevel } from "../services/progress.js";
import { getSendingStatus, isInClass } from "../services/studentClass.js";

/** Shows the student's level and every challenge, grouped by category. */
export function showHomePage(container) {
  const challenges = getChallenges();
  const totalSolved = countSolved(challenges);

  const progressBar = createElement("progress", {
    max: challenges.length,
    value: totalSolved,
    ariaLabel: "Challenges solved",
  });
  const resetProgress = createResetProgress(() => {
    updateHeaderLevel();
    showHomePage(container);
    focusHeading(container);
    window.scrollTo(0, 0);
  });

  container.replaceChildren(
    createElement("div", { className: "home" },
      createElement("h1", { textContent: "Practice C#, one small challenge at a time" }),
      createElement("p", { textContent: describeNextLevel(totalSolved) }),
      progressBar,
      createLevelSteps(totalSolved),
      ...categories.map(createCategorySection),
      ...(hasClassServer ? [createClassLink()] : []),
      resetProgress,
    ),
  );
}

function createClassLink() {
  const link = createElement("a", { href: "#/join", textContent: describeClassLink() });
  return createElement("p", {}, link);
}

function describeClassLink() {
  if (!isInClass()) {
    return "Join a class";
  }
  return getSendingStatus() === "code-stopped" ? "Your class code stopped working" : "You're in a class";
}

function describeNextLevel(totalSolved) {
  const next = getNextLevel(totalSolved);
  if (!next) {
    return "You reached Diamond. You solved every challenge!";
  }

  const challengesLeft = next.needed - totalSolved;
  const noun = challengesLeft === 1 ? "challenge" : "challenges";
  return `Solve ${challengesLeft} more ${noun} to reach ${next.name}.`;
}
