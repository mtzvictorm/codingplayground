/** Writes a value the way students see it, such as [1, 2] or "cat". */
export function formatValue(value) {
  if (value === undefined) {
    return "";
  }
  if (Array.isArray(value)) {
    return `[${value.map(formatValue).join(", ")}]`;
  }
  return JSON.stringify(value);
}

/** Writes a test as a method call, such as DogYears(3). */
export function formatCall(challenge, args) {
  return `${challenge.methodName}(${args.map(formatValue).join(", ")})`;
}
