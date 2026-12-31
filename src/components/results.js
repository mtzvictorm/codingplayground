import { createElement } from "../createElement.js";
import { getChallenges } from "../services/challenges.js";
import { isSolved } from "../services/progress.js";
import { createLevelBadge } from "./levelBadge.js";
import { createResultsTable } from "./resultsTable.js";
import { createRobotMessage } from "./robotMessage.js";

const STOPPED_MESSAGES = {
  timeout: "Your code ran for too long, so we stopped it. Check for a loop that never ends.",
  memory: "Your code used too much memory. Check for a loop that keeps adding to a list.",
  crash: "Your code stopped unexpectedly. Check for a method that keeps calling itself.",
};
const VISIBLE_TEST_ADVICE = "The table shows which tests to look at.";
const HIDDEN_TEST_ADVICE =
  "The examples work, but a hidden test doesn't. Reread the description and think about unusual inputs, such as 0 or an empty list.";

/** Shows the robot before the student presses Run for the first time. It changes nothing once there are results. */
export function showWaitingRobot(container, csharpStatusName) {
  const isAlreadyShown = container.dataset.waitingFor === csharpStatusName;
  if (container.dataset.status || isAlreadyShown) {
    return;
  }

  container.dataset.waitingFor = csharpStatusName;
  if (csharpStatusName === "failed") {
    container.replaceChildren(); // the text beside the Run button says what to do
    return;
  }

  const isReady = csharpStatusName === "ready";
  const message = isReady ? "Write your code, then press Run." : "You can read the challenge and type while C# gets ready.";
  container.replaceChildren(
    createRobotMessage(isReady ? "hello" : "loading", createElement("p", { textContent: message })),
  );
}

/** Shows what happened after the student pressed Run. */
export function showResults(container, { result, challenge, newLevel }) {
  container.dataset.status = result.status;

  const parts = [createRobotMessage(chooseFace(result.status), ...createMessage(result, challenge, newLevel))];
  if (result.tests) {
    parts.push(createResultsTable(result.tests, challenge));
  }
  container.replaceChildren(...parts);
}

/** Returns what a screen reader should say about the results: the robot's message, but not the table, which is long. */
export function describeResults(container) {
  const messageParts = [...container.querySelector(".bubble").children];
  return messageParts.map((part) => part.textContent).join(" ");
}

function chooseFace(status) {
  if (status === "passed") {
    return "happy";
  }
  if (status === "compile-error") {
    return "confused";
  }
  return STOPPED_MESSAGES[status] ? "endless" : "thinking";
}

function createMessage(result, challenge, newLevel) {
  const stoppedMessage = STOPPED_MESSAGES[result.status];
  if (stoppedMessage) {
    return [createSummary(stoppedMessage, false)];
  }
  if (result.status === "compile-error") {
    return [createSummary("C# couldn't understand your code yet.", false), createErrorList(result.errors)];
  }
  if (result.status === "passed") {
    return createPassedMessage(result, challenge, newLevel);
  }
  return createFailedMessage(result);
}

function createPassedMessage({ tests }, challenge, newLevel) {
  const parts = [createSummary(`All ${tests.length} tests passed!`, true)];
  if (newLevel) {
    parts.push(createElement("p", { className: "levelup" }, "You reached ", createLevelBadge(newLevel)));
  }
  parts.push(createNextLink(challenge));
  return parts;
}

function createFailedMessage({ tests }) {
  const passedCount = tests.filter((test) => test.passed).length;
  const errorCount = tests.filter((test) => test.error).length;
  const passedText = `${passedCount} of ${tests.length} tests passed`;
  const parts = [];

  if (errorCount > 0) {
    const noun = errorCount === 1 ? "test" : "tests";
    parts.push(
      createSummary(`Your code stopped with an error in ${errorCount} ${noun}`, false),
      createElement("p", { textContent: `${passedText}. The table shows what went wrong.` }),
    );
  } else {
    parts.push(createSummary(passedText, false));
  }

  const onlyHiddenTestsFailed = tests.every((test) => test.passed || test.hidden);
  if (onlyHiddenTestsFailed) {
    parts.push(createElement("p", { textContent: HIDDEN_TEST_ADVICE }));
  } else if (errorCount === 0) {
    parts.push(createElement("p", { textContent: VISIBLE_TEST_ADVICE }));
  }
  return parts;
}

function createSummary(textContent, isGood) {
  return createElement("p", { className: `summary ${isGood ? "good" : "bad"}`, textContent });
}

function createErrorList(errors) {
  const items = errors.map((error) => createElement("li", { textContent: describeError(error) }));
  return createElement("ul", {}, ...items);
}

function describeError({ line, explanation, original }) {
  const lineLabel = line ? `Line ${line}: ` : "";
  const message = explanation ? `${explanation} C# says: ${original}` : original;
  return lineLabel + message;
}

function createNextLink(challenge) {
  const next = findNextUnsolved(challenge);
  const link = next
    ? createElement("a", { href: `#/challenge/${next.id}`, className: "next", textContent: `Next: ${next.title} →` })
    : createElement("a", { href: "#/", textContent: "You solved every challenge! See your levels" });

  return createElement("p", {}, link);
}

// Looks after this challenge first, then goes back to the start of the list.
function findNextUnsolved(challenge) {
  const challenges = getChallenges();
  const position = challenges.indexOf(challenge);
  const laterChallenges = challenges.slice(position + 1);
  const earlierChallenges = challenges.slice(0, position);
  return [...laterChallenges, ...earlierChallenges].find(({ id }) => !isSolved(id));
}
