import { createElement } from "../createElement.js";

/** Creates the list of student codes for a new class, with room to write names on the printed page. */
export function createStudentCodes({ name, seats }, onDone) {
  const printButton = createElement("button", { className: "button", textContent: "Print the codes" });
  printButton.addEventListener("click", () => window.print());

  const doneButton = createElement("button", { textContent: "I saved the codes" });
  doneButton.addEventListener("click", onDone);

  return createElement("div", {},
    createElement("h1", { textContent: `Student codes for ${name}`, tabIndex: -1 }),
    createElement("p", { className: "no-print" },
      createElement("strong", { textContent: "Print or copy these codes now. " }),
      "They can't be shown again. If a student loses a code, you can give that seat a new one.",
    ),
    createElement("p", {
      textContent: "Write each student's name on paper only, and keep the page private. Never type a student's name into this site.",
    }),
    createElement("p", { className: "bar no-print" }, printButton, doneButton),
    createElement("table", { className: "codes" },
      createElement("thead", {},
        createElement("tr", {}, createHeading("Seat"), createHeading("Code"), createHeading("Student (on paper)")),
      ),
      createElement("tbody", {}, ...seats.map(createSeatRow)),
    ),
  );
}

function createHeading(textContent) {
  return createElement("th", { scope: "col", textContent });
}

function createSeatRow({ seatNumber, code }) {
  return createElement("tr", {},
    createElement("td", { textContent: seatNumber }),
    createElement("td", { className: "code", textContent: code }),
    createElement("td"),
  );
}
