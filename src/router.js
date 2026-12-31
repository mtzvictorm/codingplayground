import { updateHeaderLevel } from "./components/headerLevel.js";
import { showAboutPage } from "./pages/aboutPage.js";
import { showHomePage } from "./pages/homePage.js";
import { isCodeRunning, showChallengePage } from "./pages/challengePage.js";
import { showTeacherPage } from "./pages/teacherPage.js";
import { findChallenge } from "./services/challenges.js";
import { hasClassServer } from "./services/classServer.js";
import { isProgressSaved } from "./services/progress.js";
import { checkForUpdate } from "./services/siteUpdate.js";

const SITE_NAME = "Coding Playground";
const ABOUT_ADDRESS = "#/about";
const TEACHER_ADDRESS = "#/teacher";
const CHALLENGE_ADDRESS = /^#\/challenge\/([\w-]+)$/;

const pageContainer = document.getElementById("app");
const headerLevel = document.getElementById("level");
const footer = document.getElementById("footer");

let currentPageName;
let closeCurrentPage;

/** Shows the page for the current address, and changes it whenever the address changes. */
export function startRouter() {
  showCurrentPage();
  checkForUpdate(canRefreshSafely);

  window.addEventListener("hashchange", () => {
    showCurrentPage();
    checkForUpdate(canRefreshSafely);
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      checkForUpdate(canRefreshSafely);
    }
  });
}

/** Works out which page an address such as "#/challenge/dog-years" points to. */
export function findPage(address) {
  if (address === ABOUT_ADDRESS) {
    return { name: "about", title: `About | ${SITE_NAME}` };
  }

  if (address === TEACHER_ADDRESS && hasClassServer) {
    return { name: "teacher", title: `Your classes | ${SITE_NAME}` };
  }

  const challengeId = address.match(CHALLENGE_ADDRESS)?.[1];
  const challenge = findChallenge(challengeId);
  if (challenge) {
    return { name: "challenge", title: `${challenge.title} | ${SITE_NAME}`, challenge };
  }

  return { name: "home", title: SITE_NAME };
}

function showCurrentPage() {
  closeCurrentPage?.();
  closeCurrentPage = undefined;

  const page = findPage(location.hash);
  currentPageName = page.name;
  document.title = page.title;
  footer.hidden = page.name === "challenge"; // no donation link next to the challenges
  headerLevel.hidden = page.name === "teacher"; // levels are for students
  updateHeaderLevel();

  if (page.name === "challenge") {
    closeCurrentPage = showChallengePage(pageContainer, page.challenge);
  } else if (page.name === "about") {
    showAboutPage(pageContainer);
  } else if (page.name === "teacher") {
    showTeacherPage(pageContainer);
  } else {
    showHomePage(pageContainer);
  }

  window.scrollTo(0, 0);
}

// The site refreshes itself only on the challenge list, where it can't interrupt anyone's code.
function canRefreshSafely() {
  return currentPageName === "home" && !isCodeRunning() && isProgressSaved();
}
