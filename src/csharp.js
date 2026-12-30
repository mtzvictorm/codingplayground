import { version } from "./update.js";
import { fingerprint, unscramble } from "./hidden.js";

// C# runner: wraps the student's method, runs every test, and returns plain results.
const RUN_LIMIT_MS = 5000;
let worker, state, pending, nextId = 0, listener = () => {};

export function onStatus(fn) { listener = fn; if (state) fn(state); }
function setState(s) { state = s; listener(s); }

/** Loads C# the first time it is needed, or again if the last try failed. */
export function loadCsharp() {
  const isLoadingOrReady = state && state.name !== "failed";
  if (isLoadingOrReady) {
    return;
  }

  start();
}

function start() {
  setState({ name: "loading", loaded: 0, total: 0 });
  worker = new Worker(new URL(`./csharp/worker.js?v=${version}`, document.baseURI), { type: "module" });
  worker.onerror = (e) => fail("crash", e.message);
  worker.onmessage = ({ data }) => {
    if (data.type === "progress") setState({ name: "loading", loaded: data.loaded, total: data.total });
    else if (data.type === "ready") setState({ name: "ready" });
    else if (data.type === "crash") fail("crash", data.message);
    else if (pending && data.id === pending.id) {
      if (data.type === "running") pending.timer = setTimeout(() => fail("timeout"), RUN_LIMIT_MS);
      else { clearTimeout(pending.timer); const p = pending; pending = null; p.resolve(data); }
    }
  };
}

function fail(kind, message) {
  worker.terminate();
  const p = pending; pending = null;
  if (p) {
    clearTimeout(p.timer);
    p.resolve({ failure: kind, message });
    start(); // fresh runtime, ready for the next try
  } else setState({ name: "failed", message });
}

const lit = (v) =>
  typeof v === "string" ? JSON.stringify(v) :
  Array.isArray(v) ? `new ${typeof v[0] === "string" ? "string" : "int"}[] { ${v.map(lit).join(", ")} }` : String(v);

// Writes a returned value as JSON so the page can compare it with the expected answer.
const HARNESS = `static class Harness {
  public static string Json(object v) {
    if (v == null) return "null";
    if (v is bool b) return b ? "true" : "false";
    if (v is string || v is char) {
      var sb = new System.Text.StringBuilder("\\"");
      foreach (char c in v.ToString()) sb.Append(c == '"' || c == '\\\\' || c < 32 || c > 126 ? "\\\\u" + ((int)c).ToString("x4") : c.ToString());
      return sb.Append('"').ToString();
    }
    if (v is double d) // round away tiny decimal errors, so 98.60000000000001 counts as 98.6
      return double.IsFinite(d) ? Math.Round(d, 6).ToString(System.Globalization.CultureInfo.InvariantCulture) : Json(d.ToString());
    if (v is System.Collections.IEnumerable items) {
      var parts = new List<string>();
      foreach (var x in items) parts.Add(Json(x));
      return "[" + string.Join(",", parts) + "]";
    }
    return Convert.ToString(v, System.Globalization.CultureInfo.InvariantCulture);
  }
}
`;

export function buildProgram(challenge, code, mark) {
  const tests = challenge.tests.map((t) => t.args ?? unscramble(t.hidden)).map((args) => `
try { Console.WriteLine("${mark}S"); var r = Solution.${challenge.method}(${args.map(lit).join(", ")});
  Console.WriteLine("\\n${mark}V" + Harness.Json(r)); }
catch (Exception e) { Console.WriteLine("\\n${mark}E" + e.GetType().Name + ": " + e.Message); }`)
    .map((t) => `{${t}\n}`).join("\n");
  const prefix = `using System;\nusing System.Linq;\nusing System.Collections.Generic;\n${tests}\nstatic class Solution {\n`;
  return { source: prefix + code + "\n}\n" + HARNESS, offset: prefix.length };
}

// Errors outside the student's code come from our wrapper, so add advice and keep the original message with it.
function explain(errors, challenge, code, offset) {
  const mine = errors.map((d) => ({ ...d, at: d.start - offset }))
    .filter((d) => d.at >= 0 && d.at < code.trimEnd().length)
    .map((d) => ({ line: code.slice(0, d.at).split("\n").length, message: d.message }));
  if (mine.length) return mine.filter((e, i) => mine.findIndex((o) => o.line === e.line && o.message === e.message) === i);
  const missingMethod = errors.find((error) => error.id === "CS0117");
  if (missingMethod) {
    const message = `We couldn't find a method called ${challenge.method}. Check its name, including capital letters.`;
    return [{ line: null, message, original: missingMethod.message }];
  }

  const unmatchedBrace = errors.find((error) => ["CS1513", "CS1022", "CS8803"].includes(error.id));
  if (unmatchedBrace) {
    return [{ line: null, message: "Check that every { has a matching }.", original: unmatchedBrace.message }];
  }

  return [{ line: null, message: "Check that the first line of the method matches the starter code.", original: errors[0].message }];
}

const exceptions = {
  DivideByZeroException: "Your code divided by zero.",
  IndexOutOfRangeException: "Your code used a position outside the array or string.",
  ArgumentOutOfRangeException: "Your code used a position or length that is out of range.",
  NullReferenceException: "Your code used something that is null.",
};

/** Explains an exception in plain language and keeps the original C# message, so students learn to read it. */
function friendlyException(originalMessage) {
  const exceptionName = originalMessage.split(":")[0];
  const explanation = exceptions[exceptionName];
  return explanation ? `${explanation} C# says: ${originalMessage}` : originalMessage;
}

export async function runChallenge(challenge, rawCode) {
  const code = rawCode.replace(/\r\n/g, "\n");
  const mark = "@@" + Math.random().toString(36).slice(2) + ":";
  const { source, offset } = buildProgram(challenge, code, mark);
  const id = ++nextId;
  const res = await new Promise((resolve) => {
    pending = { id, resolve };
    worker.postMessage({ id, code: source });
  });
  if (res.failure) return { status: res.failure };

  if (res.errors.length) return { status: "compile-error", errors: explain(res.errors, challenge, code, offset) };
  const chunks = res.stdOut.replace(/\r\n/g, "\n").split(mark + "S\n").slice(1);
  const tests = await Promise.all(challenge.tests.map(async (t, i) => {
    const chunk = chunks[i] ?? "";
    const at = chunk.indexOf("\n" + mark);
    const printed = t.hidden ? "" : (at < 0 ? chunk : chunk.slice(0, at)).trim();
    const tail = at < 0 ? "" : chunk.slice(at + 1 + mark.length).trim();
    if (tail[0] !== "V") return { ...t, printed, passed: false, error: friendlyException(tail.slice(1)) || "No result" };
    const actual = JSON.parse(tail.slice(1));
    if (t.hidden) return { ...t, passed: await fingerprint(challenge.id, unscramble(t.hidden), actual) === t.check };
    return { ...t, printed, actual, passed: JSON.stringify(actual) === JSON.stringify(t.expected) };
  }));
  if (tests.some((t) => t.error?.startsWith("OutOfMemoryException"))) {
    worker.terminate(); start(); // the runtime can't be trusted after running out of memory
    return { status: "memory" };
  }
  return { status: tests.every((t) => t.passed) ? "passed" : "failed", tests };
}
