// Explains C# errors in plain language and keeps C#'s own messages, so students learn to read them.

const MISSING_METHOD = "CS0117";
const UNMATCHED_BRACE = ["CS1513", "CS1022", "CS8803"];

const EXCEPTION_EXPLANATIONS = {
  DivideByZeroException: "Your code divided by zero.",
  IndexOutOfRangeException: "Your code used a position outside the array or string.",
  ArgumentOutOfRangeException: "Your code used a position or length that is out of range.",
  NullReferenceException: "Your code used something that is null.",
};

/** Turns the compiler's errors into messages with line numbers from the student's editor. */
export function explainCompileErrors(errors, challenge, studentCode, studentCodeStart) {
  const studentErrors = errors
    .map((error) => ({ position: error.start - studentCodeStart, message: error.message }))
    .filter(({ position }) => position >= 0 && position < studentCode.trimEnd().length)
    .map(({ position, message }) => ({ line: getLineNumber(studentCode, position), message }));

  if (studentErrors.length > 0) {
    return removeRepeats(studentErrors);
  }
  return [explainOutsideError(errors, challenge)];
}

/** Explains an exception, such as "DivideByZeroException: Attempted to divide by zero." */
export function explainException(originalMessage) {
  const exceptionName = originalMessage.split(":")[0];
  const explanation = EXCEPTION_EXPLANATIONS[exceptionName];
  return explanation ? `${explanation} C# says: ${originalMessage}` : originalMessage;
}

// The error is in the code we add around the student's method, so a line number wouldn't help.
function explainOutsideError(errors, challenge) {
  const missingMethod = errors.find((error) => error.id === MISSING_METHOD);
  if (missingMethod) {
    const message = `We couldn't find a method called ${challenge.methodName}. Check its name, including capital letters.`;
    return { line: null, message, original: missingMethod.message };
  }

  const unmatchedBrace = errors.find((error) => UNMATCHED_BRACE.includes(error.id));
  if (unmatchedBrace) {
    return { line: null, message: "Check that every { has a matching }.", original: unmatchedBrace.message };
  }

  const message = "Check that the first line of the method matches the starter code.";
  return { line: null, message, original: errors[0].message };
}

function getLineNumber(code, position) {
  return code.slice(0, position).split("\n").length;
}

function removeRepeats(errors) {
  const seen = new Set();
  return errors.filter(({ line, message }) => {
    const key = `${line}: ${message}`;
    const isNew = !seen.has(key);
    seen.add(key);
    return isNew;
  });
}
