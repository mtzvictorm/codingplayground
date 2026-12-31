import { createElement } from "../createElement.js";
import { categories } from "../services/challenges.js";

/** Creates the table with a row for each seat and the number of solved challenges in each category. */
export function createClassTable({ classId, challengesByCategory, seats }) {
  const totalChallenges = sum(Object.values(challengesByCategory));
  const headings = [
    createHeading("Seat"),
    ...categories.map(({ id, name }) => createHeading(name, challengesByCategory[id])),
    createHeading("Total", totalChallenges),
  ];

  // On a phone the table is wider than the screen. tabIndex lets keyboard users scroll it sideways.
  return createElement("div", { className: "wide-table class-table", tabIndex: 0, role: "group", ariaLabel: "Solved challenges" },
    createElement("table", {},
      createElement("thead", {}, createElement("tr", {}, ...headings)),
      createElement("tbody", {}, ...seats.map((seat) => createSeatRow(classId, seat))),
    ),
  );
}

function createHeading(name, challengeCount) {
  const heading = createElement("th", { scope: "col", textContent: name });
  if (challengeCount !== undefined) {
    heading.append(createElement("span", { className: "out-of", textContent: `of ${challengeCount}` }));
  }
  return heading;
}

function createSeatRow(classId, { seatNumber, solvedByCategory }) {
  const seatLink = createElement("a", {
    href: `#/teacher/class/${classId}/seat/${seatNumber}`,
    textContent: `Seat ${seatNumber}`,
  });

  return createElement("tr", {},
    createElement("th", { scope: "row" }, seatLink),
    ...categories.map(({ id }) => createNumberCell(solvedByCategory[id])),
    createNumberCell(sum(Object.values(solvedByCategory))),
  );
}

// Zeros are lighter, so the numbers that changed stand out.
function createNumberCell(number) {
  return createElement("td", { className: number === 0 ? "mute" : "", textContent: number });
}

function sum(numbers) {
  return numbers.reduce((total, number) => total + number, 0);
}
