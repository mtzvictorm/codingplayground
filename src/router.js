import { updateHeaderLevel } from "./components/headerLevel.js";
import { focusHeading } from "./components/pageStep.js";
import { showAboutPage } from "./pages/aboutPage.js";
import { showDonatePage } from "./pages/donatePage.js";
import { showFeedbackPage } from "./pages/feedbackPage.js";
import { showHomePage } from "./pages/homePage.js";
import { showClassPage } from "./pages/classPage.js";
import { isCodeRunning, showChallengePage } from "./pages/challengePage.js";
import { showJoinPage } from "./pages/joinPage.js";
import { showParentsPage } from "./pages/parentsPage.js";
import { showSeatPage } from "./pages/seatPage.js";
import { showTeacherPage } from "./pages/teacherPage.js";
import { findChallenge } from "./services/challenges.js";
import { hasClassServer } from "./services/classServer.js";
import { isProgressSaved } from "./services/progress.js";
import { checkForUpdate } from "./services/siteUpdate.js";

const SITE_NAME = "Coding Playground";
const ABOUT_ADDRESS = "#/about";
const PARENTS_ADDRESS = "#/parents-and-teachers";
const FEEDBACK_PAGE_ADDRESS = "#/feedback";
const DONATE_ADDRESS = "#/donate";
const JOIN_ADDRESS = "#/join";
const TEACHER_ADDRESS = "#/teacher";
const CLASS_ADDRESS = /^#\/teacher\/class\/(\d+)$/;
const SEAT_ADDRESS = /^#\/teacher\/class\/(\d+)\/seat\/(\d+)$/;
const CHALLENGE_ADDRESS = /^#\/challenge\/([\w-]+)$/;

// The address of the menu link for each page that has one.
const MENU_ADDRESSES = { home: "#/", about: ABOUT_ADDRESS, feedback: FEEDBACK_PAGE_ADDRESS, donate: DONATE_ADDRESS };

const pageContainer = document.getElementById("app");
const headerLevel = document.getElementById("level");
const menu = document.getElementById("menu");
const footer = document.getElementById("footer");

let currentPageName;
let closeCurrentPage;

/** Shows the page for the current address, and changes it whenever the address changes. */
export function startRouter() {
  showCurrentPage();
  checkForUpdate(canRefreshSafely);

  window.addEventListener("hashchange", () => {
    showCurrentPage();
    focusHeading(pageContainer); // tells screen readers that the page changed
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

  if (address === PARENTS_ADDRESS) {
    return { name: "parents", title: `For parents and teachers | ${SITE_NAME}` };
  }

  if (address === FEEDBACK_PAGE_ADDRESS) {
    return { name: "feedback", title: `Feedback | ${SITE_NAME}` };
  }

  if (address === DONATE_ADDRESS) {
    return { name: "donate", title: `Donate | ${SITE_NAME}` };
  }

  if (address === JOIN_ADDRESS && hasClassServer) {
    return { name: "join", title: `Join a class | ${SITE_NAME}` };
  }

  const teacherPage = hasClassServer ? findTeacherPage(address) : null;
  if (teacherPage) {
    return teacherPage;
  }

  const challengeId = address.match(CHALLENGE_ADDRESS)?.[1];
  const challenge = findChallenge(challengeId);
  if (challenge) {
    return { name: "challenge", title: `${challenge.title} | ${SITE_NAME}`, challenge };
  }

  return { name: "home", title: SITE_NAME };
}

function findTeacherPage(address) {
  if (address === TEACHER_ADDRESS) {
    return { name: "teacher", title: `Your classes | ${SITE_NAME}`, isForTeachers: true };
  }

  const classId = address.match(CLASS_ADDRESS)?.[1];
  if (classId) {
    return { name: "class", title: `Class | ${SITE_NAME}`, isForTeachers: true, classId };
  }

  const seat = address.match(SEAT_ADDRESS);
  if (seat) {
    const [, seatClassId, seatNumber] = seat;
    return { name: "seat", title: `Seat ${seatNumber} | ${SITE_NAME}`, isForTeachers: true, classId: seatClassId, seatNumber };
  }
  return null;
}

function showCurrentPage() {
  closeCurrentPage?.();
  closeCurrentPage = undefined;

  const page = findPage(location.hash);
  currentPageName = page.name;
  document.title = page.title;
  footer.hidden = page.name === "challenge"; // no donation link next to the challenges
  menu.hidden = page.name === "challenge"; // so students can focus on the challenge
  markCurrentMenuLink(page.name);
  headerLevel.hidden = page.isForTeachers === true; // levels are for students
  updateHeaderLevel();

  if (page.name === "challenge") {
    closeCurrentPage = showChallengePage(pageContainer, page.challenge);
  } else if (page.name === "about") {
    showAboutPage(pageContainer);
  } else if (page.name === "parents") {
    showParentsPage(pageContainer);
  } else if (page.name === "feedback") {
    showFeedbackPage(pageContainer);
  } else if (page.name === "donate") {
    showDonatePage(pageContainer);
  } else if (page.name === "join") {
    showJoinPage(pageContainer);
  } else if (page.name === "teacher") {
    showTeacherPage(pageContainer);
  } else if (page.name === "class") {
    showClassPage(pageContainer, page.classId);
  } else if (page.name === "seat") {
    showSeatPage(pageContainer, page.classId, page.seatNumber);
  } else {
    showHomePage(pageContainer);
  }

  window.scrollTo(0, 0);
}

// Underlines the menu link of the open page, and tells screen readers which one it is.
function markCurrentMenuLink(pageName) {
  for (const link of menu.querySelectorAll("a")) {
    if (link.getAttribute("href") === MENU_ADDRESSES[pageName]) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }
}

// The site refreshes itself only on the challenge list, where it can't interrupt anyone's code.
function canRefreshSafely() {
  return currentPageName === "home" && !isCodeRunning() && isProgressSaved();
}
