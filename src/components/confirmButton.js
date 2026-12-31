import { createElement } from "../createElement.js";
import { isButtonOff, setButtonOff } from "./buttonState.js";

/**
 * Creates a button that asks a question before it does something that can't be undone.
 * If onConfirm throws an error, its message appears next to the button.
 */
export function createConfirmButton({ buttonText, question, confirmText, onConfirm }) {
  const area = createElement("div", { className: "confirm" });

  function showButton() {
    const button = createButton(buttonText, showQuestion);
    area.replaceChildren(button);
    return button;
  }

  function showQuestion() {
    const errorMessage = createElement("span", { className: "bad", role: "alert" });
    const confirmButton = createButton(confirmText, async () => {
      if (isButtonOff(confirmButton)) {
        return;
      }

      setButtonOff(confirmButton, true);
      try {
        await onConfirm();
      } catch (error) {
        console.error(error);
        errorMessage.textContent = error.message;
        setButtonOff(confirmButton, false);
      }
    });
    confirmButton.classList.add("bad");
    const cancelButton = createButton("Cancel", () => showButton().focus());

    const questionText = createElement("p", { textContent: question, tabIndex: -1 });
    area.replaceChildren(
      questionText,
      createElement("div", { className: "bar" }, confirmButton, cancelButton, errorMessage),
    );
    questionText.focus();
  }

  showButton();
  return area;
}

function createButton(textContent, onClick) {
  const button = createElement("button", { textContent });
  button.addEventListener("click", onClick);
  return button;
}
