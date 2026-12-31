// Turns the answers on the Feedback page into an email. Nothing here is saved or sent.

/** Where feedback goes. Everyone who visits the site can see this address. To change it, change only this line. */
export const FEEDBACK_ADDRESS = "ADDRESS-NOT-CHOSEN-YET@example.com";

const SUBJECT = "Coding Playground feedback";
const NO_ANSWER = "(no answer)";
const LONGEST_EMAIL_LINK = 1900; // some email apps on Windows cut off links after about 2,000 characters

/** Says whether there is anything to send. The choices alone don't count. */
export function hasWrittenAnswer({ worksWell, getsInTheWay }) {
  return Boolean(worksWell.trim() || getsInTheWay.trim());
}

/** Returns the answers as the text of an email. */
export function writeFeedbackMessage({ role, grades, worksWell, getsInTheWay }) {
  return [
    `I am: ${role || NO_ANSWER}`,
    `Grades I work with: ${grades.join(", ") || NO_ANSWER}`,
    "",
    "What works well?",
    worksWell.trim() || NO_ANSWER,
    "",
    "What gets in the way, or what is missing?",
    getsInTheWay.trim() || NO_ANSWER,
  ].join("\n");
}

/** Returns a link that opens an email app with the message ready, or null if the message is too long for a link. */
export function createEmailLink(message) {
  const body = message.replaceAll("\n", "\r\n"); // email links need both characters for a new line
  const link = `mailto:${FEEDBACK_ADDRESS}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(body)}`;
  return link.length <= LONGEST_EMAIL_LINK ? link : null;
}
