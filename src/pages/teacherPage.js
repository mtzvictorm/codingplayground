import { formatDate } from "../components/formatDate.js";
import { openTeacherPage, showLoadError, showStep } from "../components/pageStep.js";
import { createStudentCodes } from "../components/studentCodes.js";
import { createField, createForm } from "../components/form.js";
import { createLessonBoard } from "../components/lessonBoard.js";
import { createElement } from "../createElement.js";
import { createClass, getClasses, getTeacher, sendInviteCode, signInAddress, signOut } from "../services/classServer.js";

const MAX_NAME_LENGTH = 40; // the class server has the same limits
const MAX_SEATS = 60;
const USUAL_SEATS = 30;

/** Shows what the teacher needs next: sign in, enter the invite code, or see their classes. */
export function showTeacherPage(container) {
  showNextStep(openTeacherPage(container));
}

async function showNextStep(page) {
  try {
    const { isSignedIn, isInvited } = await getTeacher();
    if (!isSignedIn) {
      showSignIn(page);
    } else if (!isInvited) {
      showInviteForm(page);
    } else {
      showClasses(page, await getClasses());
    }
  } catch (error) {
    showLoadError(page, error, () => showNextStep(page));
  }
}

function showSignIn(page) {
  showStep(page,
    createLessonBoard(
      createElement("h1", { textContent: "See how your class is doing" }),
      createElement("p", {
        textContent: "Create a class, give each student a code, and see which challenges they have solved. Students can also practice without a class.",
      }),
      createElement("p", {},
        createElement("a", { className: "button", href: signInAddress, textContent: "Sign in with Google" }),
      ),
    ),
    createElement("p", {
      className: "mute",
      textContent: "We ask Google only for your account's ID number, never your name or email. It is saved when you create a class, and erased when you delete your last one.",
    }),
  );
}

function showInviteForm(page) {
  const inviteField = createField("Invite code", {
    // Capital and small letters matter in this code, so a tablet must not change them.
    name: "inviteCode", required: true, autocomplete: "off", autocapitalize: "none", autocorrect: false, spellcheck: false,
  });

  showStep(page,
    createLessonBoard(
      createElement("h1", { textContent: "Enter your invite code" }),
      createElement("p", { textContent: "You need this code only once, before you create your first class." }),
    ),
    createForm([inviteField], "Continue", async (formData) => {
      await sendInviteCode(formData.get("inviteCode"));
      await showNextStep(page);
    }),
    createSignOut(page),
  );
}

function showClasses(page, classes) {
  const hasClasses = classes.length > 0;
  const introduction = hasClasses
    ? "Choose a class to see which challenges your students have solved."
    : "You don't have any classes yet. Create your first one below.";
  const classList = hasClasses
    ? [createElement("ul", { className: "list class-list" }, ...classes.map(createClassItem))]
    : [];

  showStep(page,
    createLessonBoard(
      createElement("h1", { textContent: "Your classes" }),
      createElement("p", { textContent: introduction }),
    ),
    ...classList,
    createElement("h2", { textContent: "Create a class" }),
    createNewClassForm(page),
    createSignOut(page),
  );
}

function createClassItem({ classId, name, seatCount, deleteOn }) {
  const seats = seatCount === 1 ? "1 seat" : `${seatCount} seats`;
  return createElement("li", {},
    createElement("a", { href: `#/teacher/class/${classId}` },
      createElement("strong", { textContent: name }),
      createElement("span", { className: "mute", textContent: `${seats}, will be deleted on ${formatDate(deleteOn)}` }),
    ),
  );
}

function createNewClassForm(page) {
  const nameField = createField("Class name, such as Period 3", {
    name: "name", required: true, maxLength: MAX_NAME_LENGTH, autocomplete: "off",
  });
  const seatField = createField("Number of students", {
    name: "seatCount", type: "number", required: true, min: 1, max: MAX_SEATS, value: USUAL_SEATS,
  });

  return createForm([nameField, seatField], "Create class", async (formData) => {
    const newClass = await createClass(formData.get("name"), Number(formData.get("seatCount")));
    showStep(page, createStudentCodes(newClass, () => showNextStep(page)));
  });
}

function createSignOut(page) {
  const button = createElement("button", { className: "link", textContent: "Sign out" });
  button.addEventListener("click", async () => {
    try {
      await signOut();
      await showNextStep(page);
    } catch (error) {
      showLoadError(page, error, () => showNextStep(page));
    }
  });
  return createElement("p", {}, button);
}
