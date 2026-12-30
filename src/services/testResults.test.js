import { expect, test } from "vitest";
import { createFingerprint, scramble } from "./hiddenTests.js";
import { readTestResults } from "./testResults.js";

const markers = { start: "START", value: "VALUE", error: "ERROR" };

async function readOne(testCase, output) {
  const [result] = await readTestResults(output, { id: "sample", tests: [testCase] }, markers);
  return result;
}

test("a right answer passes and shows what the student printed", async () => {
  const result = await readOne({ args: [1], expected: [1, 2] }, "START\nhello\n\nVALUE[1,2]\n");
  expect(result).toMatchObject({ passed: true, actual: [1, 2], printed: "hello" });
});

test("a wrong answer fails and shows the actual value", async () => {
  const result = await readOne({ args: [1], expected: 7 }, "START\n\nVALUE8\n");
  expect(result).toMatchObject({ passed: false, actual: 8, printed: "" });
});

test("an exception fails with its message", async () => {
  const result = await readOne({ args: [1], expected: 7 }, "START\nhi\n\nERRORFormatException: Wrong format.\n");
  expect(result).toMatchObject({ passed: false, error: "FormatException: Wrong format.", printed: "hi" });
});

test("a missing result fails", async () => {
  expect(await readOne({ args: [1], expected: 7 }, "")).toMatchObject({ passed: false, error: "No result" });
});

test("a hidden test is checked without showing the value or what was printed", async () => {
  const hiddenTest = { hidden: scramble([4]), check: await createFingerprint("sample", [4], 28) };
  const right = await readOne(hiddenTest, "START\nsecret\n\nVALUE28\n");
  const wrong = await readOne(hiddenTest, "START\nsecret\n\nVALUE27\n");

  expect(right).toEqual({ ...hiddenTest, passed: true });
  expect(wrong).toEqual({ ...hiddenTest, passed: false });
});
