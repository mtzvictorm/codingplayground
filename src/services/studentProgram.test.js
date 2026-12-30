import { expect, test } from "vitest";
import { scramble } from "./hiddenTests.js";
import { buildProgram } from "./studentProgram.js";

const markers = { start: "START", value: "VALUE", error: "ERROR" };

test("the program calls the student's method with every test's input", () => {
  const challenge = {
    methodName: "Repeat",
    tests: [{ args: ["say \"hi\"", 2] }, { args: [[1, 2], true] }, { hidden: scramble([["a"], -1.5]) }],
  };
  const { source } = buildProgram(challenge, "", markers);

  expect(source).toContain('Solution.Repeat("say \\"hi\\"", 2)');
  expect(source).toContain("Solution.Repeat(new int[] { 1, 2 }, true)");
  expect(source).toContain('Solution.Repeat(new string[] { "a" }, -1.5)');
});

test("the start position points to the student's code", () => {
  const studentCode = "public static int One() { return 1; }";
  const { source, studentCodeStart } = buildProgram({ methodName: "One", tests: [] }, studentCode, markers);

  expect(source.slice(studentCodeStart)).toMatch(/^public static int One/);
});
