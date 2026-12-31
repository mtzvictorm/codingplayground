import { createLessonBoard } from "../components/lessonBoard.js";
import { createElement } from "../createElement.js";

/** Shows what the site is, who it is for and who is behind it. */
export function showAboutPage(container) {
  container.replaceChildren(
    createElement("div", { className: "home wide" },
      createLessonBoard(
        createElement("h1", { textContent: "About Coding Playground" }),
        createParagraph("A free, welcoming place for students in grades 6 to 12 to learn to code by doing."),
      ),
      createElement("div", { className: "with-notes" }, createStory(), createNotes()),
    ),
  );
}

function createStory() {
  return createElement("div", { className: "story" },
    createHeading("Why it exists"),
    createParagraph("Coding Playground is a personal project. Its creator has teens at home and wanted to give them programming challenges they could solve on their own, a little at a time."),
    createParagraph("Other teens can use the same kind of practice, so the site is open to everyone. It's small today, and the hope is to see it grow."),
    createParagraph("Coding Playground is located in the United States."),

    createHeading("What you do here"),
    createParagraph("You pick a short challenge, write a few lines of C# and press Run. The site tells you right away which tests passed. If something goes wrong, it explains the problem in plain words."),
    createParagraph("There are 100 challenges about variables, strings, conditionals, loops and arrays. They go from easier to harder, and your level climbs from Bronze to Diamond."),
    createElement("p", {}, createElement("a", { href: "#/", className: "button", textContent: "See the challenges" })),

    createHeading("Meet the robot"),
    createParagraph("The robot teacher is a drawing, not an AI. It shows messages prepared ahead of time. It can't chat, and it doesn't send your code anywhere."),

    createHeading("Get in touch"),
    createElement("p", {},
      "Teachers and parents can ",
      createElement("a", { href: "#/feedback", textContent: "send feedback" }),
      ".",
    ),
  );
}

function createNotes() {
  return createElement("aside", { className: "notes" },
    createHeading("Good to know"),
    createParagraph("It's free, with nothing to install and no account to create."),
    createParagraph("We don't ask students for names or email addresses. Their code and progress stay in their own browser."),
    createParagraph("There are no ads and no tracking."),
    createElement("p", {}, createElement("a", { href: "#/parents-and-teachers", textContent: "More for parents and teachers" })),
  );
}

function createHeading(textContent) {
  return createElement("h2", { textContent });
}

function createParagraph(textContent) {
  return createElement("p", { textContent });
}
