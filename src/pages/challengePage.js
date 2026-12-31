import { isButtonOff, setButtonOff } from "../components/buttonState.js";
import { openCategory } from "../components/categorySection.js";
import { formatCall, formatValue } from "../components/formatCall.js";
import { updateHeaderLevel } from "../components/headerLevel.js";
import { describeResults, showResults, showWaitingRobot } from "../components/results.js";
import { createElement } from "../createElement.js";
import { loadCsharp, watchCsharpStatus } from "../services/csharpRunner.js";
import { getCategoryName, getChallenges } from "../services/challenges.js";
import { countSolved, getLevel, getSavedCode, isProgressSaved, markSolved, saveCode } from "../services/progress.js";
import { runTests } from "../services/runTests.js";
import { checkForUpdate } from "../services/siteUpdate.js";
import { countRun } from "../services/studentClass.js";
import { isNightTheme, watchTheme } from "../services/theme.js";

const EXAMPLE_COUNT = 3;
const EDITOR_ERROR = "The editor couldn't load. Check your internet connection, then refresh the page.";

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

  let editor; // appears when its download finishes
  const editorBox = createElement("div", { id: "editor" },
    createElement("p", { className: "mute", textContent: "Loading the editor…" }),
  );

  const runButton = createElement("button", { id: "run" });
  const resetButton = createElement("button", { textContent: "Start over" });
  const statusText = createElement("span", { id: "status", className: "mute", role: "status" });
  const percentText = createElement("span", { className: "mute" }); // outside the status, so screen readers don't read every number
  const results = createElement("div", { id: "results" });
  const resultsAnnouncement = createElement("p", { className: "visually-hidden", role: "status" });

  function refresh() {
    setButtonOff(runButton, isRunning || !editor || csharpStatus.name !== "ready");
    setButtonOff(resetButton, !editor);
    runButton.textContent = isRunning ? "Running…" : "Run";
    showText(statusText, describeCsharpStatus(csharpStatus));
    percentText.textContent = describePercentLoaded(csharpStatus);
    showWaitingRobot(results, csharpStatus.name);
  }

  async function showEditor() {
    const createCodeEditor = await loadCodeEditor();
    if (refreshOpenPage !== refresh) {
      return; // the student has already left this page
    }
    if (!createCodeEditor) {
      editorBox.replaceChildren(createElement("p", { className: "bad", role: "alert", textContent: EDITOR_ERROR }));
      return;
    }

    editorBox.replaceChildren();
    editor = createCodeEditor(editorBox, {
      code: getSavedCode(challenge.id) ?? challenge.starterCode,
      isNight: isNightTheme(),
      onChange: (code) => saveCode(challenge.id, code),
    });
    refresh();
  }

  runButton.addEventListener("click", async () => {
    if (isButtonOff(runButton)) {
      return;
    }

    resultsAnnouncement.textContent = ""; // so the same result twice in a row is still read aloud
    const { result, newLevel } = await runAndSaveProgress(challenge, editor.getCode());
    const isStillOpen = refreshOpenPage === refresh;
    if (isStillOpen) {
      showResults(results, { result, challenge, newLevel });
      resultsAnnouncement.textContent = describeResults(results);
    }
  });
  resetButton.addEventListener("click", () => editor?.setCode(challenge.starterCode));
  const stopWatchingTheme = watchTheme(() => editor?.setNight(isNightTheme()));

  container.replaceChildren(
    createElement("div", { className: "challenge" },
      createInstructions(challenge),
      createElement("section", {},
        editorBox,
        createKeyboardTip(),
        createElement("div", { className: "bar" }, runButton, resetButton, statusText, percentText),
        resultsAnnouncement,
        results,
      ),
    ),
  );
  refreshOpenPage = refresh;
  refresh();
  showEditor();

  return () => {
    refreshOpenPage = undefined;
    stopWatchingTheme();
    editor?.close();
  };
}

/** Downloads the code editor the first time it is needed. Returns null if that fails. */
async function loadCodeEditor() {
  try {
    const { createCodeEditor } = await import("../components/codeEditor.js");
    return createCodeEditor;
  } catch (error) {
    console.error(error);
    // A page that stayed open during an update asks for an editor file that is gone. Refreshing gets the new one.
    await checkForUpdate(() => isProgressSaved() && !isRunning);
    return null;
  }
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

  return createElement("section", { className: "board" },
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

// Changing the text only when it is different stops screen readers from repeating it.
function showText(element, text) {
  if (element.textContent !== text) {
    element.textContent = text;
  }
}

function describeCsharpStatus({ name }) {
  if (name === "ready") {
    return "C# is ready";
  }
  if (name === "failed") {
    return "C# couldn't load. Refresh the page to try again.";
  }
  return "Getting C# ready…";
}

function describePercentLoaded({ name, loaded, total }) {
  if (name !== "loading" || !total) {
    return "";
  }

  const percentLoaded = Math.min(100, Math.round((100 * loaded) / total));
  return `${percentLoaded}%`;
}
