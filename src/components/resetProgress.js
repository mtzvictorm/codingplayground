import { createElement } from "../createElement.js";
import { eraseProgress } from "../services/progress.js";
import { isInClass, leaveClass } from "../services/studentClass.js";

/** Creates the "Erase my progress" button, which asks the student to confirm first. */
export function createResetProgress(onErased) {
  const area = createElement("p", { className: "mute" });

  function showEraseButton() {
    const eraseButton = createLinkButton("Erase my progress", showConfirmation);
    area.replaceChildren(
      isInClass() ? "Your progress is saved in this browser and shared with your teacher. " : "Your progress is saved in this browser only. ",
      eraseButton,
    );
    return eraseButton;
  }

  function showConfirmation() {
    const confirmButton = createLinkButton("Yes, erase it", () => {
      eraseProgress();
      leaveClass();
      onErased();
    });
    confirmButton.classList.add("bad");

    const question = createElement("span", { tabIndex: -1 },
      "Erase all your solved challenges and code? ",
      isInClass() ? "You will also leave your class, but your teacher keeps what was already sent. " : "",
    );
    area.replaceChildren(
      question,
      confirmButton,
      " ",
      createLinkButton("Keep it", () => showEraseButton().focus()),
    );
    question.focus();
  }

  showEraseButton();
  return area;
}

function createLinkButton(textContent, onClick) {
  const button = createElement("button", { className: "link", textContent });
  button.addEventListener("click", onClick);
  return button;
}
