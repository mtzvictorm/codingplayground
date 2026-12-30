import { followDeviceTheme, isNightTheme, switchTheme, watchTheme } from "../services/theme.js";

/** Makes the button at the top of the page switch between the day and night themes. */
export function setUpThemeButton() {
  const button = document.getElementById("theme-button");

  function updateLabel() {
    button.textContent = isNightTheme() ? "Day theme" : "Night theme";
  }

  button.addEventListener("click", switchTheme);
  watchTheme(updateLabel);
  followDeviceTheme();
  updateLabel();
}
