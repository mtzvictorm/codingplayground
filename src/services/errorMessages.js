// Explains C# errors in plain language and keeps C#'s own messages, so students learn to read them.

const MISSING_METHOD = "CS0103";
const UNMATCHED_BRACE = ["CS1513", "CS1022", "CS8803"];

// The mistakes beginners make most often. For any other error, students see only C#'s own message.
const COMPILE_ERROR_EXPLANATIONS = {
  CS0019: "This operator doesn't work with these types.",
  CS0029: "This value is a different type from the one C# needs here. To compare two values, use == instead of =.",
  CS0103: "C# doesn't know this name. Check its spelling and capital letters, and create a variable before you use it.",
  CS0126: "This method has to give back a value. Write the value after return.",
  CS0128: "There is already a variable with this name. To change its value, write the name without a type.",
  CS0136: "There is already a variable with this name. To change its value, write the name without a type.",
  CS0161: "Your method can end without returning a value. Make sure every path reaches a return.",
  CS0165: "This variable might not have a value yet. Give it one when you create it.",
  CS0201: "This line doesn't do anything by itself. You may need = or return.",
  CS0246: "C# doesn't know this type. Check its spelling and capital letters.",
  CS0266: "This value might not fit without changing it. For example, a double can't go straight into an int.",
  CS0428: "To use a method, add parentheses () after its name.",
  CS1002: "Check for a missing semicolon (;).",
  CS1010: "Check for a missing quotation mark (\") at the end of your text.",
  CS1012: "Use double quotation marks (\") for text. Single ones are for one character.",
  CS1026: "Check for a missing closing parenthesis ).",
  CS1061: "This value doesn't have a method or property with that name. Check its spelling and capital letters.",
  CS1513: "Check for a missing closing brace }.",
  CS1525: "C# didn't expect this here. Check for something missing or extra just before it.",
  CS1955: "This isn't a method, so leave out the parentheses ().",
};

const EXCEPTION_EXPLANATIONS = {
  DivideByZeroException: "Your code divided by zero.",
  IndexOutOfRangeException: "Your code used a position outside the array or string.",
  ArgumentOutOfRangeException: "Your code used a position or length that is out of range.",
  FormatException: "Your code tried to turn text into a number, but the text isn't a number.",
  KeyNotFoundException: "Your code looked for a key that isn't in the dictionary.",
  NullReferenceException: "Your code used something that is null.",
};

/**
 * Turns the compiler's errors into { line, explanation, original }, with line numbers from the
 * student's editor. The line or explanation is null if there isn't a useful one.
 */
export function explainCompileErrors(errors, challenge, studentCode, studentCodeStart) {
  const studentErrors = errors
    .map((error) => ({ ...error, position: error.start - studentCodeStart }))
    .filter(({ position }) => position >= 0 && position < studentCode.trimEnd().length)
    .map(({ id, position, message }) => ({
      line: getLineNumber(studentCode, position),
      explanation: COMPILE_ERROR_EXPLANATIONS[id] ?? null,
      original: message,
    }));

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
    const explanation = `We couldn't find a method called ${challenge.methodName}. Check its name, including capital letters.`;
    return { line: null, explanation, original: missingMethod.message };
  }

  const unmatchedBrace = errors.find((error) => UNMATCHED_BRACE.includes(error.id));
  if (unmatchedBrace) {
    return { line: null, explanation: "Check that every { has a matching }.", original: unmatchedBrace.message };
  }

  const explanation = "Check that the first line of the method matches the starter code.";
  return { line: null, explanation, original: errors[0].message };
}

function getLineNumber(code, position) {
  return code.slice(0, position).split("\n").length;
}

function removeRepeats(errors) {
  const seen = new Set();
  return errors.filter(({ line, original }) => {
    const key = `${line}: ${original}`;
    const isNew = !seen.has(key);
    seen.add(key);
    return isNew;
  });
}
