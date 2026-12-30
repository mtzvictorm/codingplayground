// Writes the complete C# program around the student's method, so that it runs every test.
import harness from "./Harness.cs?raw";
import { unscramble } from "./hiddenTests.js";

const USINGS = "using System;\nusing System.Linq;\nusing System.Collections.Generic;\n";

/**
 * Creates the markers the program prints around each test's output. They include random text,
 * so nothing a student prints can be mistaken for a result.
 */
export function createMarkers() {
  const secret = `@@${Math.random().toString(36).slice(2)}:`;
  return { start: `${secret}S`, value: `${secret}V`, error: `${secret}E` };
}

/** Returns the program's source and the position where the student's code starts in it. */
export function buildProgram(challenge, studentCode, markers) {
  const testMethods = challenge.tests.map((test, index) => {
    const call = writeCall(challenge.methodName, getArgs(test));
    return writeTestMethod(getTestMethodName(index), call, markers);
  });
  // Every test gets a new Solution, so nothing one test changes can affect the next.
  const testRuns = challenge.tests.map((test, index) => `new Solution().${getTestMethodName(index)}();`);

  const beforeStudentCode = [
    USINGS,
    ...testRuns,
    "partial class Solution {",
    ...testMethods,
    "}",
    "partial class Solution {",
    "",
  ].join("\n");

  return {
    source: `${beforeStudentCode}${studentCode}\n}\n${harness}`,
    studentCodeStart: beforeStudentCode.length,
  };
}

/** Returns a test's input, for visible and hidden tests. */
export function getArgs(test) {
  return test.args ?? unscramble(test.hidden);
}

function getTestMethodName(index) {
  return `RunHarnessTest${index}`;
}

function writeCall(methodName, args) {
  return `${methodName}(${args.map(writeLiteral).join(", ")})`;
}

// The test is in the same class as the student's method, so it can call it with or without "static".
function writeTestMethod(testMethodName, call, markers) {
  return `public void ${testMethodName}() {
  try {
    Console.WriteLine("${markers.start}");
    var result = ${call};
    Console.WriteLine("\\n${markers.value}" + Harness.Json(result));
  } catch (Exception error) {
    Console.WriteLine("\\n${markers.error}" + error.GetType().Name + ": " + error.Message);
  }
}`;
}

function writeLiteral(value) {
  if (typeof value === "string") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(writeLiteral).join(", ")}]`; // C# works out the type, even for an empty array
  }
  return String(value);
}
