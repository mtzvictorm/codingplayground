import { describe, expect, test } from "vitest";
import { createEmailLink, FEEDBACK_ADDRESS, hasWrittenAnswer, writeFeedbackMessage } from "./feedbackMessage.js";

const answers = { role: "Teacher", grades: ["6 to 8", "9 to 12"], worksWell: " The hints & examples ", getsInTheWay: "" };

describe("writeFeedbackMessage", () => {
  test("includes every answer, and says which ones are missing", () => {
    expect(writeFeedbackMessage(answers)).toBe(
      "I am: Teacher\nGrades I work with: 6 to 8, 9 to 12\n\nWhat works well?\nThe hints & examples\n\n" +
      "What gets in the way, or what is missing?\n(no answer)",
    );
  });

  test("works without any choices", () => {
    expect(writeFeedbackMessage({ ...answers, role: null, grades: [] })).toMatch(/^I am: \(no answer\)\nGrades I work with: \(no answer\)\n/);
  });
});

describe("createEmailLink", () => {
  test("keeps special characters and new lines", () => {
    const link = new URL(createEmailLink("Tips & tricks?\n100% #1"));
    expect(link.pathname).toBe(FEEDBACK_ADDRESS);
    expect(link.searchParams.get("body")).toBe("Tips & tricks?\r\n100% #1");
  });

  test("returns null for a message that is too long", () => {
    expect(createEmailLink("a".repeat(2000))).toBeNull();
  });
});

test("hasWrittenAnswer ignores spaces", () => {
  expect(hasWrittenAnswer(answers)).toBe(true);
  expect(hasWrittenAnswer({ worksWell: "  ", getsInTheWay: "\n" })).toBe(false);
});
