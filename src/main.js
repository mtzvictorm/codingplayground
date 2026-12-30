import { EditorView, basicSetup } from "codemirror";
import { keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { StreamLanguage, indentUnit } from "@codemirror/language";
import { csharp } from "@codemirror/legacy-modes/mode/clike";
import { challenges } from "./challenges.js";
import { loadCsharp, onStatus, runChallenge } from "./csharp.js";
import * as progress from "./progress.js";
import { checkForUpdate } from "./update.js";

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const show = (v) => v === undefined ? "" : Array.isArray(v) ? `[${v.map(show).join(", ")}]` : JSON.stringify(v);
const app = document.getElementById("app");
const count = () => progress.solvedCount(challenges);
const badge = (level) => el("span", { className: `badge ${level ? level.name.toLowerCase() : "none"}`, textContent: level?.name ?? "No level yet" });

const topics = [...new Set(challenges.map((c) => c.topic))];
// Which categories are open on the home page. It starts with the first one that isn't finished.
const openTopics = new Set([topics.find((t) => challenges.some((c) => c.topic === t && !progress.isSolved(c.id))) ?? topics[0]]);

let runtime = { name: "loading" }, busy = false, view = null; // view: the open challenge page
onStatus((s) => { runtime = s; document.body.dataset.runtime = s.name; view?.refresh(); });

function route() {
  const about = location.hash === "#/about";
  const id = location.hash.match(/^#\/challenge\/([\w-]+)$/)?.[1];
  const challenge = challenges.find((c) => c.id === id);
  view?.editor.destroy();
  view = null;
  document.title = challenge ? `${challenge.title} | Coding Playground` : about ? "About | Coding Playground" : "Coding Playground";
  drawLevel();
  if (challenge) challengePage(challenge); else if (about) aboutPage(); else homePage();
  document.getElementById("footer").hidden = Boolean(challenge); // no donation link next to the challenges
  scrollTo(0, 0);
}
function drawLevel() {
  document.getElementById("level").replaceChildren(badge(progress.levelFor(count())), ` ${count()} of ${challenges.length} solved`);
}

function homePage() {
  const done = count(), next = progress.nextLevel(done);
  const steps = el("ol", { className: "levels" }, ...progress.levels.map((l) =>
    el("li", { className: done >= l.needed ? "reached" : "" }, badge(l), el("span", { textContent: done >= l.needed ? "Reached" : `${l.needed} solved` }))));
  const left = next && next.needed - done;
  app.replaceChildren(el("div", { className: "home" },
    el("h1", { textContent: "Practice C#, one small challenge at a time" }),
    el("p", { textContent: next ? `Solve ${left} more ${left === 1 ? "challenge" : "challenges"} to reach ${next.name}.` : "You reached Diamond. You solved every challenge!" }),
    el("progress", { max: challenges.length, value: done, ariaLabel: "Challenges solved" }), steps,
    ...topics.map(topicSection),
    resetArea()));
}
function topicSection(topic) {
  const list = challenges.filter((c) => c.topic === topic), solved = progress.solvedCount(list);
  const box = el("details", { className: "topic-box", open: openTopics.has(topic) },
    el("summary", {}, el("h2", { textContent: topic }),
      el("span", { className: solved === list.length ? "good" : "mute", textContent: solved === list.length ? `✓ All ${solved} solved` : `${solved} of ${list.length} solved` })),
    el("ul", { className: "list" }, ...list.map((c) =>
      el("li", {}, el("a", { href: `#/challenge/${c.id}` }, el("span", { textContent: c.title }),
        el("span", { className: progress.isSolved(c.id) ? "good" : "mute", textContent: progress.isSolved(c.id) ? "✓ Solved" : "Not solved" }))))));
  box.addEventListener("toggle", () => box.open ? openTopics.add(topic) : openTopics.delete(topic));
  return box;
}
function aboutPage() {
  app.replaceChildren(document.getElementById("about").content.cloneNode(true));
}
function resetArea() {
  const area = el("p", { className: "mute" });
  const idle = () => area.replaceChildren("Your progress is saved in this browser only. ",
    el("button", { className: "link", textContent: "Erase my progress", onclick: () => area.replaceChildren(
      "Erase all your solved challenges and code? ",
      el("button", { className: "link bad", textContent: "Yes, erase it", onclick: () => { progress.resetProgress(); route(); } }), " ",
      el("button", { className: "link", textContent: "Keep it", onclick: idle })) }));
  idle();
  return area;
}

function challengePage(challenge) {
  loadCsharp(); // only here, so the other pages stay light
  openTopics.add(challenge.topic); // so the student comes back to the same category
  const call = (args) => `${challenge.method}(${args.map(show).join(", ")})`;
  const editorBox = el("div", { id: "editor" }), results = el("div", { id: "results", ariaLive: "polite" });
  const run = el("button", { id: "run" }), status = el("span", { id: "status", className: "mute" });
  status.setAttribute("role", "status");
  const keyboardTip = el("p", { id: "keyboard-tip", className: "mute", textContent: "Using a keyboard? Press Esc, then Tab, to leave the editor." });
  const reset = el("button", { textContent: "Start over", onclick: () =>
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: challenge.starter } }) });

  app.replaceChildren(el("div", { className: "challenge" },
    el("section", {}, el("a", { href: "#/", textContent: "← All challenges" }), el("div", { className: "mute topic", textContent: challenge.topic }),
      el("h1", { textContent: challenge.title }), el("p", { textContent: challenge.description }),
      el("h2", { textContent: "Examples" }),
      el("ul", { className: "code" }, ...challenge.tests.slice(0, 3).map((t) => el("li", { textContent: `${call(t.args)} → ${show(t.expected)}` }))),
      el("details", {}, el("summary", { textContent: "Show a hint" }), el("p", { textContent: challenge.hint }))),
    el("section", {}, editorBox, keyboardTip, el("div", { className: "bar" }, run, reset, status), results)));

  const editor = new EditorView({
    doc: progress.savedCode(challenge.id) ?? challenge.starter, parent: editorBox,
    extensions: [basicSetup, keymap.of([indentWithTab]), StreamLanguage.define(csharp), indentUnit.of("    "),
      EditorView.contentAttributes.of({ "aria-label": "Your C# code", "aria-describedby": "keyboard-tip" }),
      EditorView.updateListener.of((u) => { if (u.docChanged) progress.saveCode(challenge.id, u.state.doc.toString()); })],
  });
  const refresh = () => {
    run.disabled = busy || runtime.name !== "ready";
    run.textContent = busy ? "Running…" : "Run";
    status.textContent = runtime.name === "ready" ? "C# is ready" :
      runtime.name === "failed" ? "C# couldn't load. Refresh the page to try again." :
      `Getting C# ready${runtime.total ? ` (${Math.min(100, Math.round(100 * runtime.loaded / runtime.total))}%)` : ""}…`;
  };
  const mine = view = { editor, refresh };
  refresh();

  run.onclick = async () => {
    busy = true; refresh();
    const r = await runChallenge(challenge, editor.state.doc.toString());
    busy = false;
    const before = progress.levelFor(count());
    if (r.status === "passed") progress.markSolved(challenge.id);
    const after = progress.levelFor(count());
    drawLevel();
    view?.refresh();
    if (view === mine) showResults(results, r, call, challenge, after !== before ? after : null);
  };
}

const problems = {
  timeout: "Your code ran for too long, so we stopped it. Check for a loop that never ends.",
  memory: "Your code used too much memory. Check for a loop that keeps adding to a list.",
  crash: "Your code stopped unexpectedly. Check for a method that keeps calling itself.",
};
function errorText(error) {
  if (error.line) {
    return `Line ${error.line}: ${error.message}`;
  }

  return `${error.message} C# says: ${error.original}`;
}
function showResults(out, r, call, challenge, newLevel) {
  out.replaceChildren(); out.dataset.status = r.status;
  const summary = (good, textContent) => out.append(el("p", { className: `summary ${good ? "good" : "bad"}`, textContent }));
  if (problems[r.status]) return summary(false, problems[r.status]);
  if (r.status === "compile-error") {
    summary(false, "C# couldn't understand your code yet.");
    return out.append(el("ul", {}, ...r.errors.map((e) => el("li", { textContent: errorText(e) }))));
  }
  const passed = r.tests.filter((t) => t.passed).length, won = r.status === "passed";
  summary(won, won ? `All ${passed} tests passed!` : `${passed} of ${r.tests.length} tests passed`);
  if (newLevel) out.append(el("p", { className: "levelup" }, "You reached ", badge(newLevel)));
  if (won) {
    const i = challenges.indexOf(challenge);
    const next = [...challenges.slice(i + 1), ...challenges.slice(0, i)].find((c) => !progress.isSolved(c.id));
    out.append(el("p", {}, next ? el("a", { href: `#/challenge/${next.id}`, className: "next", textContent: `Next: ${next.title} →` })
      : el("a", { href: "#/", textContent: "You solved every challenge! See your levels" })));
  }
  const table = el("table"), head = table.createTHead().insertRow();
  for (const textContent of ["Test", "Expected", "Your result", ""]) head.append(el("th", { textContent }));
  const body = table.createTBody();
  let hidden = 0;
  for (const t of r.tests) {
    if (t.hidden) {
      body.insertRow().append(el("td", { textContent: `Hidden test ${++hidden}` }), el("td", { className: "mute", textContent: "Hidden" }),
        el("td", { className: t.error ? "code" : "mute", textContent: t.error ?? "Hidden" }),
        el("td", { className: t.passed ? "good" : "bad", textContent: t.passed ? "✓ Pass" : "✗ Fail" }));
      continue;
    }
    body.insertRow().append(el("td", { className: "code", textContent: call(t.args) }), el("td", { className: "code", textContent: show(t.expected) }),
      el("td", { className: "code", textContent: t.error ?? show(t.actual) }),
      el("td", { className: t.passed ? "good" : "bad", textContent: t.passed ? "✓ Pass" : "✗ Fail" }));
    if (t.printed) body.insertRow().append(el("td", { colSpan: 4, className: "printed", textContent: `Printed: ${t.printed}` }));
  }
  out.append(table);
  if (!won && r.tests.every((t) => t.passed || t.hidden))
    out.append(el("p", { textContent: "The examples work, but a hidden test doesn't. Reread the description and think about unusual inputs, such as 0 or an empty list." }));
}

// Look for a new version on the challenge list only, where a refresh can't interrupt anyone's code.
const onList = () => !view && location.hash !== "#/about" && !busy && progress.isSaved();
addEventListener("hashchange", () => { route(); checkForUpdate(onList); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkForUpdate(onList); });
route();
checkForUpdate(onList);
