// The day and night themes. A script in index.html picks the first theme before the page appears.
// After that, this file changes it. The colors are in src/styles/main.css.

const STORAGE_KEY = "coding-playground-theme"; // index.html uses the same key
const DAY = "day";
const NIGHT = "night";

const watchers = new Set();

/** Says whether the night theme is showing. */
export function isNightTheme() {
  return document.documentElement.dataset.theme === NIGHT;
}

/** Changes from day to night or back, and remembers the choice in this browser. */
export function switchTheme() {
  const newTheme = isNightTheme() ? DAY : NIGHT;
  showTheme(newTheme);

  try {
    localStorage.setItem(STORAGE_KEY, newTheme);
  } catch (error) {
    console.warn("The browser blocked saving the theme.", error);
  }
}

/** Calls onChange whenever the theme changes. Returns a function that stops the calls. */
export function watchTheme(onChange) {
  watchers.add(onChange);
  return () => watchers.delete(onChange);
}

/** Changes the theme when the device does, such as at sunset, until the student chooses one. */
export function followDeviceTheme() {
  const deviceNightMode = matchMedia("(prefers-color-scheme: dark)");
  deviceNightMode.addEventListener("change", () => {
    if (!hasSavedTheme()) {
      showTheme(deviceNightMode.matches ? NIGHT : DAY);
    }
  });
}

function showTheme(theme) {
  document.documentElement.dataset.theme = theme;
  watchers.forEach((onChange) => onChange());
}

function hasSavedTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch (error) {
    console.warn("The saved theme couldn't be read.", error);
    return false;
  }
}
