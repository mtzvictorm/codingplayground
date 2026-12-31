import { createLessonBoard } from "../components/lessonBoard.js";
import { createElement } from "../createElement.js";

const DONATION_ADDRESS = "https://ko-fi.com/codingplayground";

/** Shows who receives donations, what they pay for, and a link to the website that handles the payment. */
export function showDonatePage(container) {
  container.replaceChildren(
    createElement("div", { className: "home wide" },
      createLessonBoard(
        createElement("h1", { textContent: "Help keep Coding Playground free" }),
        createParagraph("Every challenge is free for every student. Donations are optional and don't unlock anything."),
        createElement("p", {}, createDonationLink()),
      ),
      createElement("div", { className: "with-notes" }, createDetails(), createNotes()),
    ),
  );
}

function createDonationLink() {
  return createElement("a", {
    href: DONATION_ADDRESS,
    className: "button",
    target: "_blank",
    rel: "noopener noreferrer",
    textContent: "Donate on Ko-fi",
  });
}

function createDetails() {
  return createElement("div", { className: "story" },
    createHeading("What your donation pays for"),
    createParagraph("Donations pay for hosting and infrastructure: the services that keep the site online."),

    createHeading("Who receives it"),
    createParagraph("The money goes to the person who created and runs Coding Playground. This is a personal project, not a registered charity, so donations aren't tax-deductible."),

    createHeading("Other ways to help"),
    createParagraph("Tell a teacher, a parent or a friend about the site. It costs nothing, and it helps more students start coding."),
    createElement("p", {},
      "If you're a teacher or a parent, you can also ",
      createElement("a", { href: "#/feedback", textContent: "tell us what would help" }),
      ".",
    ),
  );
}

function createNotes() {
  return createElement("aside", { className: "notes" },
    createHeading("Under 18?"),
    createParagraph("Please ask a parent or guardian before you donate."),
    createHeading("How paying works"),
    createParagraph("The button opens Ko-fi, a separate website that handles the payment and has its own privacy policy. This site never sees your card number."),
  );
}

function createHeading(textContent) {
  return createElement("h2", { textContent });
}

function createParagraph(textContent) {
  return createElement("p", { textContent });
}
