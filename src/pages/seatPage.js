import { createConfirmButton } from "../components/confirmButton.js";
import { formatDate } from "../components/formatDate.js";
import { openTeacherPage, showLoadError, showStep } from "../components/pageStep.js";
import { createRobotMessage } from "../components/robotMessage.js";
import { createElement } from "../createElement.js";
import { getCategoryName, getChallenges } from "../services/challenges.js";
import { deleteSeat, getSeat, replaceCode } from "../services/classServer.js";
import { groupSeatProgress } from "../services/seatProgress.js";

/** Shows the challenges one seat has tried, with the number of tries and the dates. */
export function showSeatPage(container, classId, seatNumber) {
  loadSeat(openTeacherPage(container), classId, seatNumber);
}

async function loadSeat(page, classId, seatNumber) {
  try {
    const { progress } = await getSeat(classId, seatNumber);
    showSeat(page, classId, seatNumber, groupSeatProgress(progress));
  } catch (error) {
    showLoadError(page, error, () => loadSeat(page, classId, seatNumber));
  }
}

function showSeat(page, classId, seatNumber, { unsolved, solved }) {
  const classAddress = `#/teacher/class/${classId}`;
  const totalChallenges = getChallenges().length;
  const notStarted = totalChallenges - solved.length - unsolved.length;

  showStep(page,
    createElement("p", {}, createElement("a", { href: classAddress, textContent: "← Back to the class" })),
    createRobotMessage("hello",
      createElement("h1", { textContent: `Seat ${seatNumber}` }),
      createElement("p", {
        textContent: `${solved.length} of ${totalChallenges} solved, ${unsolved.length} tried but not solved, ${notStarted} not started.`,
      }),
    ),
    createElement("h2", { textContent: "Not solved yet" }),
    createProgressTable(unsolved, "No unsolved challenges."),
    createElement("h2", { textContent: "Solved" }),
    createProgressTable(solved, "Nothing solved yet."),
    createElement("h2", { textContent: "This seat" }),
    createNewCodeButton(classId, seatNumber),
    createConfirmButton({
      buttonText: "Delete this seat",
      question: `Delete seat ${seatNumber} and its progress? This can't be undone, and you can't add the seat again.`,
      confirmText: "Yes, delete it",
      onConfirm: async () => {
        await deleteSeat(classId, seatNumber);
        location.hash = classAddress;
      },
    }),
  );
}

function createProgressTable(items, emptyMessage) {
  if (items.length === 0) {
    return createElement("p", { className: "mute", textContent: emptyMessage });
  }

  const headings = ["Challenge", "Category", "Tries", "Solved on"].map((textContent) =>
    createElement("th", { scope: "col", textContent }),
  );
  return createElement("div", { className: "wide-table" },
    createElement("table", {},
      createElement("thead", {}, createElement("tr", {}, ...headings)),
      createElement("tbody", {}, ...items.map(createProgressRow)),
    ),
  );
}

function createProgressRow({ challenge, tries, solvedOn }) {
  return createElement("tr", {},
    createElement("td", {}, createElement("a", { href: `#/challenge/${challenge.id}`, textContent: challenge.title })),
    createElement("td", { textContent: getCategoryName(challenge.category) }),
    createElement("td", { textContent: tries === 0 ? "Unknown" : tries }), // solved before the student joined the class
    createElement("td", { textContent: solvedOn ? formatDate(solvedOn) : "Not yet" }),
  );
}

function createNewCodeButton(classId, seatNumber) {
  const area = createElement("div", {});
  area.append(createConfirmButton({
    buttonText: "Give this seat a new code",
    question: "The old code will stop working. The progress stays.",
    confirmText: "Make a new code",
    onConfirm: async () => {
      const { code } = await replaceCode(classId, seatNumber);
      const message = createElement("p", { tabIndex: -1 },
        `The new code for seat ${seatNumber} is `,
        createElement("strong", { className: "code new-code", textContent: code }),
        ". Write it down now, because it can't be shown again.",
      );
      area.replaceChildren(message);
      message.focus();
    },
  }));
  return area;
}
