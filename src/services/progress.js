// Levels and saved progress. Progress stays in this browser, and nothing here is sent anywhere.
// For students who join a class, studentClass.js counts tries and sends them.

const STORAGE_KEY = "coding-playground"; // changing this would lose every student's progress

export const levels = [
  { name: "Bronze", needed: 5 },
  { name: "Silver", needed: 20 },
  { name: "Gold", needed: 40 },
  { name: "Platinum", needed: 70 },
  { name: "Diamond", needed: 100 },
];

let progress = loadProgress();
let isStorageWorking = true;

/** Returns the highest level reached with this many solved challenges, or null before Bronze. */
export function getLevel(solvedCount) {
  return levels.findLast((level) => solvedCount >= level.needed) ?? null;
}

/** Returns the next level to reach, or null after Diamond. */
export function getNextLevel(solvedCount) {
  return levels.find((level) => solvedCount < level.needed) ?? null;
}

/** Says whether the student has solved a challenge. */
export function isSolved(challengeId) {
  return progress.solved.includes(challengeId);
}

/** Counts how many of these challenges the student has solved. */
export function countSolved(challenges) {
  return challenges.filter((challenge) => isSolved(challenge.id)).length;
}

/** Marks a challenge as solved, ignoring repeats. */
export function markSolved(challengeId) {
  if (isSolved(challengeId)) {
    return;
  }

  progress.solved.push(challengeId);
  saveProgress();
}

/** Returns the code the student last wrote for a challenge, if there is any. */
export function getSavedCode(challengeId) {
  return progress.code[challengeId];
}

/** Saves the student's code for a challenge. */
export function saveCode(challengeId, code) {
  progress.code[challengeId] = code;
  saveProgress();
}

/** Erases every solved challenge and all saved code. */
export function eraseProgress() {
  progress = createEmptyProgress();
  saveProgress();
}

/** Says whether the browser is saving progress. If it isn't, progress is lost when the page closes. */
export function isProgressSaved() {
  return isStorageWorking;
}

function createEmptyProgress() {
  return { solved: [], code: {} };
}

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved?.solved)) {
      return { solved: saved.solved, code: { ...saved.code } };
    }
    return createEmptyProgress();
  } catch (error) {
    console.warn("Saved progress couldn't be read, so the site starts fresh.", error);
    return createEmptyProgress();
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    isStorageWorking = true;
  } catch (error) {
    isStorageWorking = false;
    console.warn("The browser blocked saving progress.", error);
  }
}
