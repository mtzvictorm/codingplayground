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
  const testRuns = challenge.tests.map((test) => writeTestRun(challenge.methodName, getArgs(test), markers));
  const beforeStudentCode = `${USINGS}${testRuns.join("\n")}\nstatic class Solution {\n`;

  return {
    source: `${beforeStudentCode}${studentCode}\n}\n${harness}`,
    studentCodeStart: beforeStudentCode.length,
  };
}

/** Returns a test's input, for visible and hidden tests. */
export function getArgs(test) {
  return test.args ?? unscramble(test.hidden);
}

function writeTestRun(method, args, markers) {
  const call = `Solution.${method}(${args.map(writeLiteral).join(", ")})`;
  return `{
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
    const itemType = typeof value[0] === "string" ? "string" : "int";
    return `new ${itemType}[] { ${value.map(writeLiteral).join(", ")} }`;
  }
  return String(value);
}
