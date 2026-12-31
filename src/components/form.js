import { createElement } from "../createElement.js";
import { isButtonOff, setButtonOff } from "./buttonState.js";

/** Creates a label with its text box. */
export function createField(label, inputProperties) {
  return createElement("label", { className: "field" }, label, createElement("input", inputProperties));
}

/**
 * Creates a form with one button. While onSubmit works, the button is off, so a second click can't send it twice.
 * If onSubmit throws an error, the form shows its message.
 */
export function createForm(fields, buttonText, onSubmit) {
  const button = createElement("button", { className: "button", textContent: buttonText });
  const errorMessage = createElement("p", { className: "bad", role: "alert" });
  const form = createElement("form", { className: "form" }, ...fields, button, errorMessage);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isButtonOff(button)) {
      return;
    }

    setButtonOff(button, true);
    errorMessage.textContent = "";

    try {
      await onSubmit(new FormData(form));
    } catch (error) {
      console.error(error);
      errorMessage.textContent = error.message;
    } finally {
      setButtonOff(button, false);
    }
  });

  return form;
}
