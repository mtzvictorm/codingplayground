import { createElement } from "../createElement.js";
import { formatCall, formatValue } from "./formatCall.js";

const COLUMN_TITLES = ["Test", "Expected", "Your result", "Passed?"];

/** Creates the table of tests. Hidden tests show only whether they passed, and any error. */
export function createResultsTable(tests, challenge) {
  const visibleTests = tests.filter((test) => !test.hidden);
  const hiddenTests = tests.filter((test) => test.hidden);

  const titleCells = COLUMN_TITLES.map((textContent) => createElement("th", { scope: "col", textContent }));
  const rows = [
    ...visibleTests.flatMap((test) => createVisibleRows(test, challenge)),
    ...hiddenTests.map((test, index) => createHiddenRow(test, index + 1)),
  ];

  return createElement("table", {},
    createElement("thead", {}, createElement("tr", {}, ...titleCells)),
    createElement("tbody", {}, ...rows),
  );
}

function createVisibleRows(test, challenge) {
  const testRow = createElement("tr", {},
    createCell(formatCall(challenge, test.args), "code"),
    createCell(formatValue(test.expected), "code"),
    createCell(test.error ?? formatValue(test.actual), "code"),
    createOutcomeCell(test),
  );
  if (!test.printed) {
    return [testRow];
  }

  const printedCell = createCell(`Printed: ${test.printed}`, "printed");
  printedCell.colSpan = COLUMN_TITLES.length;
  return [testRow, createElement("tr", {}, printedCell)];
}

function createHiddenRow(test, number) {
  const resultCell = test.error ? createCell(test.error, "code") : createCell("Hidden", "mute");

  return createElement("tr", {},
    createCell(`Hidden test ${number}`),
    createCell("Hidden", "mute"),
    resultCell,
    createOutcomeCell(test),
  );
}

function createOutcomeCell({ passed, error }) {
  if (passed) {
    return createCell("✓ Pass", "good");
  }
  return createCell(error ? "⚠ Error" : "✗ Fail", "bad");
}

function createCell(textContent, className = "") {
  return createElement("td", { className, textContent });
}
