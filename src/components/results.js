import { createElement } from "../createElement.js";
import { getProblems } from "../services/problems.js";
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
export function showResults(container, { result, problem, newLevel }) {
  container.dataset.status = result.status;
  container.replaceChildren(...createResults(result, problem, newLevel));
}

function createResults(result, problem, newLevel) {
  const stoppedMessage = STOPPED_MESSAGES[result.status];
  if (stoppedMessage) {
    return [createSummary(stoppedMessage, false)];
  }
  if (result.status === "compile-error") {
    return [createSummary("C# couldn't understand your code yet.", false), createErrorList(result.errors)];
  }
  if (result.status === "passed") {
    return createPassedResults(result, problem, newLevel);
  }
  return createFailedResults(result, problem);
}

function createPassedResults({ tests }, problem, newLevel) {
  const parts = [createSummary(`All ${tests.length} tests passed!`, true)];
  if (newLevel) {
    parts.push(createElement("p", { className: "levelup" }, "You reached ", createLevelBadge(newLevel)));
  }
  parts.push(createNextLink(problem), createResultsTable(tests, problem));
  return parts;
}

function createFailedResults({ tests }, problem) {
  const passedCount = tests.filter((test) => test.passed).length;
  const parts = [
    createSummary(`${passedCount} of ${tests.length} tests passed`, false),
    createResultsTable(tests, problem),
  ];

  const onlyHiddenTestsFailed = tests.every((test) => test.passed || test.hidden);
  if (onlyHiddenTestsFailed) {
    parts.push(createElement("p", { textContent: HIDDEN_TEST_ADVICE }));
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

function describeError(error) {
  if (error.line) {
    return `Line ${error.line}: ${error.message}`;
  }
  return `${error.message} C# says: ${error.original}`;
}

function createNextLink(problem) {
  const next = findNextUnsolved(problem);
  const link = next
    ? createElement("a", { href: `#/challenge/${next.id}`, className: "next", textContent: `Next: ${next.title} →` })
    : createElement("a", { href: "#/", textContent: "You solved every challenge! See your levels" });

  return createElement("p", {}, link);
}

// Looks after this challenge first, then goes back to the start of the list.
function findNextUnsolved(problem) {
  const problems = getProblems();
  const position = problems.indexOf(problem);
  const laterProblems = problems.slice(position + 1);
  const earlierProblems = problems.slice(0, position);
  return [...laterProblems, ...earlierProblems].find(({ id }) => !isSolved(id));
}
