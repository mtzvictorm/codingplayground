// Keeps hidden tests from being read at a glance. This runs in the student's browser, so a
// determined student can still work the answers out. Don't rely on it for graded work.

/** Turns a value into text that can't be read at a glance. */
export function scramble(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const base64 = btoa(String.fromCharCode(...bytes));
  return reverseText(base64);
}

/** Turns scrambled text back into the original value. */
export function unscramble(scrambledText) {
  const decodedText = atob(reverseText(scrambledText));
  const bytes = Uint8Array.from(decodedText, (character) => character.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

/** Creates a one-way code for an answer. The code can confirm an answer, but it doesn't reveal it. */
export async function createFingerprint(challengeId, args, answer) {
  const bytes = new TextEncoder().encode(JSON.stringify([challengeId, args, answer]));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const hexPairs = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0"));
  return hexPairs.join("");
}

function reverseText(text) {
  return text.split("").reverse().join("");
}
