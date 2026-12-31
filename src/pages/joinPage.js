import { createConfirmButton } from "../components/confirmButton.js";
import { createField, createForm } from "../components/form.js";
import { updateHeaderLevel } from "../components/headerLevel.js";
import { createLessonBoard } from "../components/lessonBoard.js";
import { showStep } from "../components/pageStep.js";
import { createElement } from "../createElement.js";
import { getChallenges } from "../services/challenges.js";
import { isSolved, markSolved } from "../services/progress.js";
import { getSendingStatus, isInClass, joinClass, leaveClass } from "../services/studentClass.js";

const WHAT_TEACHERS_SEE =
  "Your teacher can see your seat number, which challenges you try, how many tries you needed and the dates you solved them. Your C# code is never sent.";
const STATUS_MESSAGES = {
  sent: "✓ Your teacher has your latest progress.",
  waiting: "Some progress isn't sent yet. It's safe in this browser, and we'll send it later.",
  "code-stopped": "Your class code stopped working. Your progress is safe in this browser. Ask your teacher for a new code.",
};

/** Shows the form for joining a class, or the class the student is in. */
export function showJoinPage(container) {
  const page = createElement("div", { className: "home wide" });
  container.replaceChildren(page);
  showJoinOrClass(page);
}

function showJoinOrClass(page) {
  if (isInClass() && getSendingStatus() !== "code-stopped") {
    showClass(page);
  } else {
    showJoinForm(page);
  }
}

function showJoinForm(page) {
  const codeField = createField("Class code", {
    name: "classCode", required: true, autocomplete: "off", autocapitalize: "characters", autocorrect: false, spellcheck: false,
  });
  const earlierSolvedIds = getChallenges().map(({ id }) => id).filter(isSolved);
  const fields = earlierSolvedIds.length > 0 ? [codeField, createShareCheckbox(earlierSolvedIds.length)] : [codeField];

  const form = createForm(fields, "Join class", async (formData) => {
    const isSharing = formData.has("shareEarlier");
    const solvedIds = await joinClass(formData.get("classCode"), isSharing ? earlierSolvedIds : []);
    solvedIds.forEach(markSolved); // brings back progress from another computer
    updateHeaderLevel();
    showClass(page);
  });

  const introduction = isInClass()
    ? [createElement("p", { className: "bad", textContent: STATUS_MESSAGES["code-stopped"] })]
    : [createElement("p", { textContent: "Did your teacher give you a code? Type it here. You don't need a class to practice." })];
  showStep(page,
    createLessonBoard(createElement("h1", { textContent: "Join a class" }), ...introduction),
    createElement("p", { textContent: WHAT_TEACHERS_SEE }),
    form,
    ...(isInClass() ? [createLeaveButton(page)] : []),
    createChallengesLink(),
  );
}

function createShareCheckbox(solvedCount) {
  const text = solvedCount === 1
    ? "Also share the challenge I already solved"
    : `Also share the ${solvedCount} challenges I already solved`;
  return createElement("label", { className: "checkbox" },
    createElement("input", { type: "checkbox", name: "shareEarlier" }),
    text,
  );
}

function showClass(page) {
  showStep(page,
    createLessonBoard(
      createElement("h1", { textContent: "You're in a class" }),
      createElement("p", { textContent: STATUS_MESSAGES[getSendingStatus()] }),
    ),
    createElement("p", { textContent: WHAT_TEACHERS_SEE }),
    createElement("p", { textContent: "If you share this computer, leave the class when you finish, so nobody else adds to your progress." }),
    createLeaveButton(page),
    createChallengesLink(),
  );
}

function createLeaveButton(page) {
  return createConfirmButton({
    buttonText: "Leave class",
    question: "Leave this class? Your progress stays in this browser, and your teacher keeps what was already sent. You need your code to come back.",
    confirmText: "Yes, leave",
    onConfirm: async () => {
      leaveClass();
      showJoinOrClass(page);
    },
  });
}

function createChallengesLink() {
  return createElement("p", {}, createElement("a", { href: "#/", textContent: "← All challenges" }));
}
