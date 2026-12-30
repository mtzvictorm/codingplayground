import { createElement } from "../createElement.js";
import { eraseProgress } from "../services/progress.js";

/** Creates the "Erase my progress" button, which asks the student to confirm first. */
export function createResetProgress(onErased) {
  const area = createElement("p", { className: "mute" });

  function showEraseButton() {
    area.replaceChildren(
      "Your progress is saved in this browser only. ",
      createLinkButton("Erase my progress", showConfirmation),
    );
  }

  function showConfirmation() {
    const confirmButton = createLinkButton("Yes, erase it", () => {
      eraseProgress();
      onErased();
    });
    confirmButton.classList.add("bad");

    area.replaceChildren(
      "Erase all your solved challenges and code? ",
      confirmButton,
      " ",
      createLinkButton("Keep it", showEraseButton),
    );
  }

  showEraseButton();
  return area;
}

function createLinkButton(textContent, onClick) {
  const button = createElement("button", { className: "link", textContent });
  button.addEventListener("click", onClick);
  return button;
}
