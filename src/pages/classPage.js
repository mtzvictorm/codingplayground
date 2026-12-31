import { createClassTable } from "../components/classTable.js";
import { createConfirmButton } from "../components/confirmButton.js";
import { formatDate } from "../components/formatDate.js";
import { openTeacherPage, showLoadError, showStep } from "../components/pageStep.js";
import { createField, createForm } from "../components/form.js";
import { createRobotMessage } from "../components/robotMessage.js";
import { createElement } from "../createElement.js";
import { deleteClass, getClass, setDeleteDate } from "../services/classServer.js";

/** Shows how many challenges each seat in a class has solved. */
export function showClassPage(container, classId) {
  loadClass(openTeacherPage(container), classId);
}

async function loadClass(page, classId) {
  try {
    showClass(page, await getClass(classId));
  } catch (error) {
    showLoadError(page, error, () => loadClass(page, classId));
  }
}

function showClass(page, teacherClass) {
  const refreshButton = createElement("button", { textContent: "Refresh" });
  refreshButton.addEventListener("click", () => loadClass(page, teacherClass.classId));

  showStep(page,
    createElement("p", {}, createElement("a", { href: "#/teacher", textContent: "← All classes" })),
    createRobotMessage("hello",
      createElement("h1", { textContent: teacherClass.name }),
      createElement("p", { textContent: "These numbers show solved challenges. Choose a seat to see tries and dates." }),
    ),
    createElement("p", {
      className: "mute",
      textContent: "This is for practice, not grades. The checking happens in the student's browser and could be bypassed.",
    }),
    createClassTable(teacherClass),
    createElement("p", {}, refreshButton),
    createElement("h2", { textContent: "When this class is deleted" }),
    createDeleteDateForm(page, teacherClass),
    createElement("h2", { textContent: "Delete it now" }),
    createConfirmButton({
      buttonText: "Delete this class",
      question: `Delete ${teacherClass.name}, with every seat and all its progress? This can't be undone.`,
      confirmText: "Yes, delete it",
      onConfirm: async () => {
        await deleteClass(teacherClass.classId);
        location.hash = "#/teacher";
      },
    }),
  );
}

function createDeleteDateForm(page, { classId, deleteOn }) {
  const dateField = createField("Delete on", {
    name: "deleteOn", type: "date", required: true, value: deleteOn, min: getDate({ days: 1 }), max: getDate({ years: 1 }),
  });

  return createElement("div", {},
    createElement("p", {
      textContent: `This class and its progress will be deleted on ${formatDate(deleteOn)}. You can choose a date up to one year from today.`,
    }),
    createForm([dateField], "Save date", async (formData) => {
      await setDeleteDate(classId, formData.get("deleteOn"));
      await loadClass(page, classId);
    }),
  );
}

/** Returns a date such as "2027-06-30", counting from today. */
function getDate({ days = 0, years = 0 }) {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() + years);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
