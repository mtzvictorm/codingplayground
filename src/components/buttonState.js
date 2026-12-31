// Turns buttons on and off without the "disabled" property. The browser takes the keyboard focus away from
// a disabled button, so someone who uses a keyboard would lose their place on the page.

/** Turns a button off or on. Its click handler has to check isButtonOff() first. */
export function setButtonOff(button, isOff) {
  button.setAttribute("aria-disabled", String(isOff));
}

/** Says whether a button is off, so a click on it should do nothing. */
export function isButtonOff(button) {
  return button.getAttribute("aria-disabled") === "true";
}
