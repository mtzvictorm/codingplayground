import { createChoiceGroup } from "../components/choiceGroup.js";
import { createLessonBoard } from "../components/lessonBoard.js";
import { createElement } from "../createElement.js";
import { createEmailLink, FEEDBACK_ADDRESS, hasWrittenAnswer, writeFeedbackMessage } from "../services/feedbackMessage.js";

const ROLES = ["Teacher", "Club leader", "Parent or guardian", "Someone else"];
const GRADES = ["6 to 8", "9 to 12", "Other"];

/** Shows a form for teachers and parents. It puts their answers into an email, and never sends or saves them. */
export function showFeedbackPage(container) {
  container.replaceChildren(
    createElement("div", { className: "home wide" },
      createLessonBoard(
        createElement("h1", { textContent: "Tell us what would help" }),
        createElement("p", { textContent: "This page is for teachers and parents. Students, please ask a teacher or parent to send your idea." }),
      ),
      createElement("div", { className: "with-notes" }, createFeedbackForm(), createNotes()),
    ),
  );
}

function createFeedbackForm() {
  const worksWellBox = createTextBox("What works well?", "worksWell");
  const getsInTheWayBox = createTextBox("What gets in the way, or what is missing?", "getsInTheWay", "Please leave out students' names.");
  const copyButton = createElement("button", { type: "button", textContent: "Copy the message" });
  const statusText = createElement("p", { role: "status" });
  const copyArea = createElement("div");

  const form = createElement("form", { className: "feedback-form" },
    createChoiceGroup({ question: "I am a", type: "radio", name: "role", choices: ROLES }),
    createChoiceGroup({ question: "Grades I work with", type: "checkbox", name: "grades", choices: GRADES }),
    worksWellBox,
    getsInTheWayBox,
    createElement("div", { className: "bar" },
      createElement("button", { className: "button", textContent: "Open in my email app" }),
      copyButton,
    ),
    statusText,
    copyArea,
  );

  // Returns the message, or null after asking for an answer.
  function getMessage() {
    copyArea.replaceChildren();
    const answers = readAnswers(form);
    if (hasWrittenAnswer(answers)) {
      return writeFeedbackMessage(answers);
    }

    statusText.textContent = "Please answer at least one of the two written questions first.";
    worksWellBox.querySelector("textarea").focus();
    return null;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const message = getMessage();
    if (!message) {
      return;
    }

    const emailLink = createEmailLink(message);
    if (!emailLink) {
      statusText.textContent = `Your message is too long for this button. Copy it instead, then send it to ${FEEDBACK_ADDRESS}.`;
      return;
    }
    statusText.textContent = `If your email app didn't open, copy the message and send it to ${FEEDBACK_ADDRESS}.`;
    location.href = emailLink;
  });

  copyButton.addEventListener("click", async () => {
    const message = getMessage();
    if (!message) {
      return;
    }

    try {
      await navigator.clipboard.writeText(message);
      statusText.textContent = `Copied. Paste it into an email to ${FEEDBACK_ADDRESS}.`;
    } catch (error) {
      console.warn("The message couldn't be copied.", error);
      statusText.textContent = `This browser didn't allow copying. Copy the text below yourself, then send it to ${FEEDBACK_ADDRESS}.`;
      copyArea.replaceChildren(createMessageToCopy(message));
    }
  });

  return form;
}

function readAnswers(form) {
  const formData = new FormData(form);
  return {
    role: formData.get("role"),
    grades: formData.getAll("grades"),
    worksWell: formData.get("worksWell"),
    getsInTheWay: formData.get("getsInTheWay"),
  };
}

function createTextBox(question, name, hint) {
  const hintText = hint ? [createElement("span", { className: "mute", textContent: hint })] : [];
  return createElement("label", { className: "field" },
    createElement("span", { className: "question", textContent: question }),
    ...hintText,
    createElement("textarea", { name, rows: 4 }),
  );
}

function createMessageToCopy(message) {
  return createElement("textarea", { readOnly: true, rows: 10, value: message, ariaLabel: "Your message" });
}

function createNotes() {
  return createElement("aside", { className: "notes" },
    createElement("h2", { textContent: "How this works" }),
    createElement("p", { textContent: "This page doesn't send or save anything. It puts your answers into an email, and you decide whether to send it." }),
    createElement("p", { textContent: "If you send it, we see your email address and use it only to reply." }),
    createElement("p", { textContent: `No email app on this computer? Copy the message and send it to ${FEEDBACK_ADDRESS}.` }),
  );
}
