import { setUpThemeButton } from "./components/themeButton.js";
import { createElement } from "./createElement.js";
import { startRouter } from "./router.js";
import { loadChallenges } from "./services/challenges.js";
import { startSendingProgress } from "./services/studentClass.js";

const LOAD_ERROR = "The challenges couldn't load. Check your internet connection, then refresh the page.";

setUpThemeButton();
startApp();

async function startApp() {
  try {
    await loadChallenges();
  } catch (error) {
    console.error(error);
    showLoadError();
    return;
  }

  startRouter();
  startSendingProgress(); // does nothing for students who aren't in a class
}

function showLoadError() {
  const message = createElement("p", { className: "home", role: "alert", textContent: LOAD_ERROR });
  document.getElementById("app").replaceChildren(message);
}
