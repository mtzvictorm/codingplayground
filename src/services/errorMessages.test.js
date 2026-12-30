import { expect, test } from "vitest";
import { explainCompileErrors, explainException } from "./errorMessages.js";

const challenge = { methodName: "DogYears" };
const studentCode = "line one\nline two\nline three";
const studentCodeStart = 100;

function explain(errors) {
  return explainCompileErrors(errors, challenge, studentCode, studentCodeStart);
}

test("an error in the student's code gets the line number from the editor", () => {
  const error = { id: "CS1002", message: "; expected", start: studentCodeStart + studentCode.indexOf("two") };
  expect(explain([error])).toEqual([
    { line: 2, explanation: "Check for a missing semicolon (;).", original: "; expected" },
  ]);
});

test("an error we can't explain keeps C#'s own message", () => {
  const error = { id: "CS9999", message: "original message", start: studentCodeStart };
  expect(explain([error])).toEqual([{ line: 1, explanation: null, original: "original message" }]);
});

test("the same error on the same line appears once", () => {
  const error = { id: "CS1002", message: "; expected", start: studentCodeStart };
  expect(explain([error, error])).toHaveLength(1);
});

test.each([
  ["CS0103", /couldn't find a method called DogYears/],
  ["CS1513", /every { has a matching }/],
  ["CS0000", /first line of the method/],
])("error %s outside the student's code gets advice and keeps the original message", (id, advice) => {
  const [explained] = explain([{ id, message: "original message", start: 0 }]);

  expect(explained.explanation).toMatch(advice);
  expect(explained.original).toBe("original message");
});

test("a known exception gets an explanation, and any other keeps its own message", () => {
  const known = "DivideByZeroException: Attempted to divide by zero.";
  const unknown = "TimeoutException: Too slow.";

  expect(explainException(known)).toBe(`Your code divided by zero. C# says: ${known}`);
  expect(explainException(unknown)).toBe(unknown);
});
