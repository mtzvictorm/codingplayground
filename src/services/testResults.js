// Reads what the student's program printed and decides which tests passed.
import { explainException } from "./errorMessages.js";
import { createFingerprint } from "./hiddenTests.js";
import { getArgs } from "./studentProgram.js";

/** Returns every test with its result. Hidden tests never include what was returned or printed. */
export function readTestResults(output, challenge, markers) {
  const testOutputs = output.replaceAll("\r\n", "\n").split(`${markers.start}\n`).slice(1);

  return Promise.all(
    challenge.tests.map((test, index) => readTestResult(test, testOutputs[index] ?? "", challenge, markers)),
  );
}

async function readTestResult(test, testOutput, challenge, markers) {
  const [printedBeforeValue, value] = testOutput.split(`\n${markers.value}`);
  const [printedBeforeError, error] = testOutput.split(`\n${markers.error}`);
  const hasReturned = value !== undefined;

  const result = { ...test };
  if (!test.hidden) {
    result.printed = (hasReturned ? printedBeforeValue : printedBeforeError).trim();
  }

  if (!hasReturned) {
    return { ...result, passed: false, error: error ? explainException(error.trim()) : "No result" };
  }

  const actual = JSON.parse(value);
  if (test.hidden) {
    const fingerprint = await createFingerprint(challenge.id, getArgs(test), actual);
    return { ...result, passed: fingerprint === test.check };
  }
  return { ...result, actual, passed: JSON.stringify(actual) === JSON.stringify(test.expected) };
}
