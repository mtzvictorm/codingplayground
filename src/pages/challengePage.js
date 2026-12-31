import { openCategory } from "../components/categorySection.js";
import { createCodeEditor } from "../components/codeEditor.js";
import { formatCall, formatValue } from "../components/formatCall.js";
import { updateHeaderLevel } from "../components/headerLevel.js";
import { showResults } from "../components/results.js";
import { createElement } from "../createElement.js";
import { loadCsharp, watchCsharpStatus } from "../services/csharpRunner.js";
import { getCategoryName, getChallenges } from "../services/challenges.js";
import { countSolved, getLevel, getSavedCode, markSolved, saveCode } from "../services/progress.js";
import { runTests } from "../services/runTests.js";
import { countRun } from "../services/studentClass.js";

const EXAMPLE_COUNT = 3;

let csharpStatus = { name: "loading" };
let isRunning = false;
let refreshOpenPage; // updates the Run button of the challenge page that is open, if there is one

watchCsharpStatus((newStatus) => {
  csharpStatus = newStatus;
  document.body.dataset.runtime = newStatus.name;
  refreshOpenPage?.();
});

/** Says whether a student's code is running, even if they have left the challenge page. */
export function isCodeRunning() {
  return isRunning;
}

/** Shows one challenge with its editor. Returns a function that closes the page. */
export function showChallengePage(container, challenge) {
  openCategory(challenge.category); // so the student comes back to the same category
  loadCsharp(); // only here, so the other pages stay light

  const editorBox = createElement("div", { id: "editor" });
  const editor = createCodeEditor(editorBox, {
    code: getSavedCode(challenge.id) ?? challenge.starterCode,
    onChange: (code) => saveCode(challenge.id, code),
  });

  const runButton = createElement("button", { id: "run" });
  const resetButton = createElement("button", { textContent: "Start over" });
  const statusText = createElement("span", { id: "status", className: "mute", role: "status" });
  const results = createElement("div", { id: "results", ariaLive: "polite" });

  function refresh() {
    runButton.disabled = isRunning || csharpStatus.name !== "ready";
    runButton.textContent = isRunning ? "Running…" : "Run";
    statusText.textContent = describeCsharpStatus(csharpStatus);
  }

  runButton.addEventListener("click", async () => {
    const { result, newLevel } = await runAndSaveProgress(challenge, editor.getCode());
    const isStillOpen = refreshOpenPage === refresh;
    if (isStillOpen) {
      showResults(results, { result, challenge, newLevel });
    }
  });
  resetButton.addEventListener("click", () => editor.setCode(challenge.starterCode));

  container.replaceChildren(
    createElement("div", { className: "challenge" },
      createInstructions(challenge),
      createElement("section", {},
        editorBox,
        createKeyboardTip(),
        createElement("div", { className: "bar" }, runButton, resetButton, statusText),
        results,
      ),
    ),
  );
  refreshOpenPage = refresh;
  refresh();

  return () => {
    refreshOpenPage = undefined;
    editor.close();
  };
}

async function runAndSaveProgress(challenge, code) {
  isRunning = true;
  refreshOpenPage?.();
  const result = await runTests(challenge, code);
  isRunning = false;

  const levelBefore = getLevel(countSolved(getChallenges()));
  const hasPassed = result.status === "passed";
  if (hasPassed) {
    markSolved(challenge.id);
  }
  countRun(challenge.id, hasPassed); // does nothing for students who aren't in a class
  const levelAfter = getLevel(countSolved(getChallenges()));

  updateHeaderLevel();
  refreshOpenPage?.();
  return { result, newLevel: levelAfter === levelBefore ? null : levelAfter };
}

function createInstructions(challenge) {
  const examples = challenge.tests.slice(0, EXAMPLE_COUNT).map(({ args, expected }) =>
    createElement("li", { textContent: `${formatCall(challenge, args)} → ${formatValue(expected)}` }),
  );

  return createElement("section", {},
    createElement("a", { href: "#/", textContent: "← All challenges" }),
    createElement("div", { className: "mute category", textContent: getCategoryName(challenge.category) }),
    createElement("h1", { textContent: challenge.title }),
    createElement("p", { textContent: challenge.description }),
    createElement("h2", { textContent: "Examples" }),
    createElement("ul", { className: "code" }, ...examples),
    createElement("details", {},
      createElement("summary", { textContent: "Show a hint" }),
      createElement("p", { textContent: challenge.hint }),
    ),
  );
}

function createKeyboardTip() {
  return createElement("p", {
    id: "keyboard-tip",
    className: "mute",
    textContent: "Using a keyboard? Press Esc, then Tab, to leave the editor.",
  });
}

function describeCsharpStatus({ name, loaded, total }) {
  if (name === "ready") {
    return "C# is ready";
  }
  if (name === "failed") {
    return "C# couldn't load. Refresh the page to try again.";
  }
  if (!total) {
    return "Getting C# ready…";
  }

  const percentLoaded = Math.min(100, Math.round((100 * loaded) / total));
  return `Getting C# ready (${percentLoaded}%)…`;
}
