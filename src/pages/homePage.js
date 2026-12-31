import { createCategorySection } from "../components/categorySection.js";
import { updateHeaderLevel } from "../components/headerLevel.js";
import { createLessonBoard } from "../components/lessonBoard.js";
import { createLevelSteps } from "../components/levelSteps.js";
import { focusHeading } from "../components/pageStep.js";
import { createResetProgress } from "../components/resetProgress.js";
import { createElement } from "../createElement.js";
import { categories, getChallenges } from "../services/challenges.js";
import { hasClassServer } from "../services/classServer.js";
import { countSolved, getNextLevel, isSolved } from "../services/progress.js";
import { getSendingStatus, isInClass } from "../services/studentClass.js";

/** Shows the student's level and every challenge, grouped by category. */
export function showHomePage(container) {
  const challenges = getChallenges();
  const totalSolved = countSolved(challenges);

  const resetProgress = createResetProgress(() => {
    updateHeaderLevel();
    showHomePage(container);
    focusHeading(container);
    window.scrollTo(0, 0);
  });

  container.replaceChildren(
    createElement("div", { className: "home challenge-list" },
      createWelcomeBoard(challenges, totalSolved),
      createLevelSteps(totalSolved),
      ...categories.map(createCategorySection),
      ...(hasClassServer ? [createClassLink()] : []),
      resetProgress,
    ),
  );
}

function createWelcomeBoard(challenges, totalSolved) {
  const heading = createElement("h1", { textContent: "Practice C#, one small challenge at a time" });
  const nextLevel = createElement("p", { textContent: describeNextLevel(totalSolved) });

  const nextChallenge = challenges.find(({ id }) => !isSolved(id));
  if (!nextChallenge) {
    return createLessonBoard(heading, nextLevel);
  }

  const startLink = createElement("a", {
    href: `#/challenge/${nextChallenge.id}`,
    className: "button",
    textContent: `Start: ${nextChallenge.title}`,
  });
  return createLessonBoard(heading, nextLevel, createElement("p", {}, startLink));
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
