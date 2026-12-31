import { createElement } from "../createElement.js";
import { getChallenges } from "../services/challenges.js";
import { isSolved } from "../services/progress.js";
import { createLevelBadge } from "./levelBadge.js";
import { createResultsTable } from "./resultsTable.js";

const STOPPED_MESSAGES = {
  timeout: "Your code ran for too long, so we stopped it. Check for a loop that never ends.",
  memory: "Your code used too much memory. Check for a loop that keeps adding to a list.",
  crash: "Your code stopped unexpectedly. Check for a method that keeps calling itself.",
};
const HIDDEN_TEST_ADVICE =
  "The examples work, but a hidden test doesn't. Reread the description and think about unusual inputs, such as 0 or an empty list.";

/** Shows what happened after the student pressed Run. */
export function showResults(container, { result, challenge, newLevel }) {
  container.dataset.status = result.status;
  container.replaceChildren(...createResults(result, challenge, newLevel));
}

/** Returns what a screen reader should say about the results: everything except the table, which is long. */
export function describeResults(container) {
  const parts = [...container.children].filter((part) => part.tagName !== "TABLE");
  return parts.map((part) => part.textContent).join(" ");
}

function createResults(result, challenge, newLevel) {
  const stoppedMessage = STOPPED_MESSAGES[result.status];
  if (stoppedMessage) {
    return [createSummary(stoppedMessage, false)];
  }
  if (result.status === "compile-error") {
    return [createSummary("C# couldn't understand your code yet.", false), createErrorList(result.errors)];
  }
  if (result.status === "passed") {
    return createPassedResults(result, challenge, newLevel);
  }
  return createFailedResults(result, challenge);
}

function createPassedResults({ tests }, challenge, newLevel) {
  const parts = [createSummary(`All ${tests.length} tests passed!`, true)];
  if (newLevel) {
    parts.push(createElement("p", { className: "levelup" }, "You reached ", createLevelBadge(newLevel)));
  }
  parts.push(createNextLink(challenge), createResultsTable(tests, challenge));
  return parts;
}

function createFailedResults({ tests }, challenge) {
  const parts = [...createFailedSummary(tests), createResultsTable(tests, challenge)];

  const onlyHiddenTestsFailed = tests.every((test) => test.passed || test.hidden);
  if (onlyHiddenTestsFailed) {
    parts.push(createElement("p", { textContent: HIDDEN_TEST_ADVICE }));
  }
  return parts;
}

function createFailedSummary(tests) {
  const passedCount = tests.filter((test) => test.passed).length;
  const errorCount = tests.filter((test) => test.error).length;
  const passedText = `${passedCount} of ${tests.length} tests passed`;
  if (errorCount === 0) {
    return [createSummary(passedText, false)];
  }

  const noun = errorCount === 1 ? "test" : "tests";
  return [
    createSummary(`Your code stopped with an error in ${errorCount} ${noun}`, false),
    createElement("p", { textContent: `${passedText}. The table shows what went wrong.` }),
  ];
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
