import { restartCsharp, runProgram } from "./csharpRunner.js";
import { explainCompileErrors } from "./errorMessages.js";
import { buildProgram, createMarkers } from "./studentProgram.js";
import { readTestResults } from "./testResults.js";

const OUT_OF_MEMORY = "OutOfMemoryException";

/**
 * Runs the student's code against every test of a challenge.
 * The returned status is "passed", "wrong-answer", "runtime-error", "compile-error",
 * "timeout", "memory" or "crash".
 */
export async function runTests(challenge, editorCode) {
  const studentCode = editorCode.replaceAll("\r\n", "\n");
  const markers = createMarkers();
  const { source, studentCodeStart } = buildProgram(challenge, studentCode, markers);

  const { stoppedBy, errors, output } = await runProgram(source);
  if (stoppedBy) {
    return { status: stoppedBy };
  }
  if (errors.length > 0) {
    const explainedErrors = explainCompileErrors(errors, challenge, studentCode, studentCodeStart);
    return { status: "compile-error", errors: explainedErrors };
  }

  const tests = await readTestResults(output, challenge, markers);
  const ranOutOfMemory = tests.some((test) => test.error?.startsWith(OUT_OF_MEMORY));
  if (ranOutOfMemory) {
    restartCsharp(); // C# doesn't work reliably after running out of memory
    return { status: "memory" };
  }

  return { status: getStatus(tests), tests };
}

function getStatus(tests) {
  if (tests.some((test) => test.error)) {
    return "runtime-error";
  }
  return tests.every((test) => test.passed) ? "passed" : "wrong-answer";
}
