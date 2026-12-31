import { createElement } from "../createElement.js";
import { createRobotMessage } from "./robotMessage.js";

/**
 * Replaces what a teacher page shows. The content needs an h1.
 * Moving the focus to the heading tells screen readers that the page changed.
 */
export function showStep(page, ...content) {
  page.replaceChildren(...content);
  focusHeading(page);
  window.scrollTo(0, 0);
}

/** Moves the focus to the page's h1. Does nothing while a page is loading and has no h1 yet. */
export function focusHeading(page) {
  const heading = page.querySelector("h1");
  if (!heading) {
    return;
  }

  heading.tabIndex = -1; // lets the page move the focus here, without adding a stop for the Tab key
  heading.focus({ preventScroll: true });
}

/** Says why a teacher page couldn't load, and offers to try again. */
export function showLoadError(page, error, onRetry) {
  console.error(error);
  const retryButton = createElement("button", { textContent: "Try again" });
  retryButton.addEventListener("click", onRetry);

  showStep(page,
    createRobotMessage("confused",
      createElement("h1", { textContent: "This page couldn't load" }),
      createElement("p", { textContent: error.message }),
    ),
    createElement("p", { className: "bar" }, retryButton, createElement("a", { href: "#/teacher", textContent: "All classes" })),
  );
}

/** Creates an empty teacher page and puts it on the screen. */
export function openTeacherPage(container) {
  // Later answers change only this element, so they can't replace another page the teacher has moved on to.
  const page = createElement("div", { className: "home wide" }, createElement("p", { textContent: "Loading…" }));
  container.replaceChildren(page);
  return page;
}
