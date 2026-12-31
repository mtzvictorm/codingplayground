// For students who join a class. Everyone else can use the whole site, and nothing here sends anything for them.
import { getStudentProgress, hasClassServer, saveStudentProgress } from "./classServer.js";

const STORAGE_KEY = "coding-playground-class";
const CLASS_CODE_PATTERN = /^[A-Z0-9 -]{1,20}$/;
const MAX_TRIES = 9999; // the class server has the same limit
const WRONG_CODE_STATUS = 401;
const WRONG_CODE_ERROR = "This code doesn't work. Check it, or ask your teacher for a new one.";
const STORAGE_ERROR = "This browser doesn't let the site save anything, so you can't join a class here.";

let isSending = false;

/** Says whether the student has joined a class in this browser. */
export function isInClass() {
  return readClass() !== null;
}

/**
 * Says how sending to the teacher is going: "sent", "waiting" if some progress isn't sent yet,
 * or "code-stopped" if the teacher replaced the code or deleted the seat.
 */
export function getSendingStatus() {
  const { hasCodeStopped, challenges } = readClass();
  if (hasCodeStopped) {
    return "code-stopped";
  }
  return Object.values(challenges).every((challenge) => challenge.isSent) ? "sent" : "waiting";
}

/**
 * Joins the class this code belongs to, and returns the ids of the challenges the seat has already solved.
 * earlierSolvedIds are challenges solved before joining. Pass them only if the student agrees to share them.
 */
export async function joinClass(typedCode, earlierSolvedIds) {
  const classCode = typedCode.trim().toUpperCase();
  if (!CLASS_CODE_PATTERN.test(classCode)) {
    throw new Error(WRONG_CODE_ERROR);
  }
  const { progress } = await getStudentProgress(classCode);

  const challenges = {};
  for (const { challengeId, tries, solvedOn } of progress) {
    challenges[challengeId] = { tries, solvedOn, isSent: true };
  }
  for (const challengeId of earlierSolvedIds) {
    if (!challenges[challengeId]?.solvedOn) {
      // Nobody counted the tries before the student joined, so 0 means "unknown".
      const tries = challenges[challengeId]?.tries ?? 0;
      challenges[challengeId] = { tries, solvedOn: getToday(), isSent: false };
    }
  }

  if (!saveClass({ classCode, hasCodeStopped: false, challenges })) {
    throw new Error(STORAGE_ERROR);
  }
  await sendProgress();
  return Object.keys(challenges).filter((challengeId) => challenges[challengeId].solvedOn);
}

/** Leaves the class. Nothing more is sent, and the teacher keeps what was already sent. */
export function leaveClass() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn("The browser blocked leaving the class.", error);
  }
}

/** Counts a run for students in a class, until the challenge is solved. Then sends the new total to the teacher. */
export function countRun(challengeId, hasPassed) {
  const studentClass = readClass();
  if (!studentClass || studentClass.hasCodeStopped) {
    return;
  }

  const { tries, solvedOn } = studentClass.challenges[challengeId] ?? { tries: 0, solvedOn: null };
  if (solvedOn) {
    return;
  }
  studentClass.challenges[challengeId] = {
    tries: Math.min(tries + 1, MAX_TRIES),
    solvedOn: hasPassed ? getToday() : null,
    isSent: false,
  };
  saveClass(studentClass);
  sendProgress();
}

/** Sends every total again when the site opens, in case the class server lost some. Call this once. */
export function startSendingProgress() {
  const studentClass = readClass();
  if (studentClass) {
    for (const challenge of Object.values(studentClass.challenges)) {
      challenge.isSent = false;
    }
    saveClass(studentClass);
    sendProgress();
  }

  window.addEventListener("online", sendProgress);
}

/**
 * Sends the totals the teacher doesn't have yet. If the class server is off, they stay in the browser
 * and are sent after the next run, or the next time the student opens the site.
 */
async function sendProgress() {
  if (isSending) {
    return; // the send that is already going also picks up new runs
  }

  isSending = true;
  try {
    let hasSentSomething = true;
    while (hasSentSomething) {
      hasSentSomething = await sendUnsentProgress();
    }
  } catch (error) {
    console.warn("Progress couldn't be sent to the class yet.", error);
  } finally {
    isSending = false;
  }
}

/** Returns false when there is nothing left that the class server can save. */
async function sendUnsentProgress() {
  const studentClass = readClass();
  if (!studentClass || studentClass.hasCodeStopped) {
    return false;
  }

  const unsent = Object.entries(studentClass.challenges)
    .filter(([, challenge]) => !challenge.isSent)
    .map(([challengeId, { tries, solvedOn }]) => ({ challengeId, tries, solvedOn }));
  if (unsent.length === 0) {
    return false;
  }

  try {
    const { unknownChallengeIds } = await saveStudentProgress(studentClass.classCode, unsent);
    const saved = unsent.filter(({ challengeId }) => !unknownChallengeIds.includes(challengeId));
    const isMarked = markAsSent(studentClass.classCode, saved);
    return isMarked && saved.length > 0;
  } catch (error) {
    if (error.status === WRONG_CODE_STATUS) {
      stopSending(studentClass.classCode);
    }
    throw error;
  }
}

/** Returns false if the browser couldn't save it. Then sending must stop, or it would repeat forever. */
function markAsSent(classCode, saved) {
  const studentClass = readClass(); // it may have changed while we waited for the server
  if (studentClass?.classCode !== classCode) {
    return false;
  }

  for (const { challengeId, tries, solvedOn } of saved) {
    const challenge = studentClass.challenges[challengeId];
    if (challenge?.tries === tries && challenge.solvedOn === solvedOn) {
      challenge.isSent = true;
    }
  }
  return saveClass(studentClass);
}

function stopSending(classCode) {
  const studentClass = readClass();
  if (studentClass?.classCode === classCode) {
    saveClass({ ...studentClass, hasCodeStopped: true });
  }
}

// This reads the browser's storage every time, so two open tabs don't undo each other's changes.
function readClass() {
  if (!hasClassServer) {
    return null;
  }

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved?.classCode && saved.challenges ? saved : null;
  } catch (error) {
    console.warn("The saved class couldn't be read.", error);
    return null;
  }
}

/** Returns whether the browser saved it. */
function saveClass(studentClass) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(studentClass));
    return true;
  } catch (error) {
    console.warn("The browser blocked saving the class progress.", error);
    return false;
  }
}

/** Returns the date where the student is, such as "2026-12-31". */
function getToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
