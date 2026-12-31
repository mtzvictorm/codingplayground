// Talks to the class server, which is optional. Students never need it to practice.

// The published site has no class server yet, so the teacher pages and joining a class appear only while developing.
const SERVER_ADDRESS = import.meta.env.DEV ? "http://localhost:5080" : null;
const CONNECTION_ERROR = "The class server didn't answer. Check that it is running, then try again.";
const UNKNOWN_ERROR = "Something went wrong on the class server. Please try again.";

/** Says whether this version of the site has a class server. */
export const hasClassServer = SERVER_ADDRESS !== null;

/** Where the "Sign in with Google" button goes. */
export const signInAddress = `${SERVER_ADDRESS}/teacher/sign-in`;

/** Returns whether the teacher is signed in, and whether they may create classes. */
export function getTeacher() {
  return send("GET", "/teacher");
}

/** Sends the invite code. Throws an error with a message for the teacher if it is wrong. */
export function sendInviteCode(inviteCode) {
  return send("POST", "/teacher/invite", { inviteCode });
}

/** Signs the teacher out. */
export function signOut() {
  return send("POST", "/teacher/sign-out");
}

/** Returns the teacher's classes. */
export async function getClasses() {
  const { classes } = await send("GET", "/teacher/classes");
  return classes;
}

/** Creates a class. The answer includes the student codes, which the server can't show again. */
export function createClass(name, seatCount) {
  return send("POST", "/teacher/classes", { name, seatCount });
}

/** Returns a class, with the number of solved challenges for each seat and category. */
export function getClass(classId) {
  return send("GET", `/teacher/classes/${classId}`);
}

/** Changes the day a class is deleted. The date looks like "2027-06-30". */
export function setDeleteDate(classId, deleteOn) {
  return send("PUT", `/teacher/classes/${classId}/delete-date`, { deleteOn });
}

/** Deletes a class with its seats and progress. */
export function deleteClass(classId) {
  return send("DELETE", `/teacher/classes/${classId}`);
}

/** Returns every challenge a seat has tried. */
export function getSeat(classId, seatNumber) {
  return send("GET", `/teacher/classes/${classId}/seats/${seatNumber}`);
}

/** Gives a seat a new code. The answer includes the code, which the server can't show again. */
export function replaceCode(classId, seatNumber) {
  return send("POST", `/teacher/classes/${classId}/seats/${seatNumber}/code`);
}

/** Deletes a seat and its progress. */
export function deleteSeat(classId, seatNumber) {
  return send("DELETE", `/teacher/classes/${classId}/seats/${seatNumber}`);
}

/** Returns the progress saved for the seat this class code belongs to. */
export function getStudentProgress(classCode) {
  return send("GET", "/progress", undefined, classCode);
}

/** Saves a student's totals. The answer lists the ids of challenges the server doesn't know yet. */
export function saveStudentProgress(classCode, progress) {
  return send("PUT", "/progress", { progress }, classCode);
}

/**
 * Sends a request and returns the answer. Students send their class code, and teachers send their sign-in cookie.
 * Every error it throws has a message that a page can show, and the server's status number if there is one.
 */
async function send(method, path, content, classCode) {
  const response = await fetchFromServer(method, path, content, classCode);
  if (response.status === 204) {
    return null; // it worked, and there is nothing to return
  }
  if (response.ok) {
    return response.json();
  }
  throw Object.assign(new Error(await readErrorMessage(response)), { status: response.status });
}

async function fetchFromServer(method, path, content, classCode) {
  const headers = {};
  if (content) {
    headers["Content-Type"] = "application/json";
  }
  if (classCode) {
    headers["Student-Code"] = classCode;
  }

  try {
    return await fetch(SERVER_ADDRESS + path, {
      method,
      credentials: classCode ? "omit" : "include", // whether to send the sign-in cookie
      headers,
      body: content ? JSON.stringify(content) : undefined,
    });
  } catch (error) {
    throw new Error(CONNECTION_ERROR, { cause: error });
  }
}

async function readErrorMessage(response) {
  try {
    const { message } = await response.json();
    return message ?? UNKNOWN_ERROR;
  } catch (error) {
    console.error(`The class server answered ${response.status} without a message.`, error);
    return UNKNOWN_ERROR;
  }
}
