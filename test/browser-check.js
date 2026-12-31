// Checks the site in Chrome. Run `npm run build` and `npm run preview` first.
// It also needs Playwright and the solutions/ folder.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { categories } from "../src/services/challenges.js";
import { levels } from "../src/services/progress.js";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const challenges = categories.flatMap(({ id }) => readJson(`../solutions/${id}.json`)), almost = readJson("../solutions/almost-right.json");
const url = process.env.URL ?? "http://localhost:8080", shots = process.env.SHOTS;
const browser = await chromium.launch(), pageErrors = [];

async function open(solved = []) {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 860 } })).newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.goto(url);
  if (solved.length) {
    await page.evaluate((s) => localStorage.setItem("coding-playground", JSON.stringify({ solved: s, code: {} })), solved);
    await page.reload();
  }
  await page.waitForSelector("#level .badge");
  const ready = () => page.waitForSelector("body[data-runtime=ready]");
  const visit = async (c) => { await page.goto(`${url}/#/challenge/${c.id}`); await page.waitForSelector(`h1:text-is("${c.title}")`); };
  const type = async (code) => {
    await page.click(".cm-content"); await page.keyboard.press("Control+A");
    await page.evaluate((c) => { const d = new DataTransfer(); d.setData("text/plain", c);
      document.querySelector(".cm-content").dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, code);
  };
  const run = async () => {
    await page.evaluate(() => document.querySelector("#results").replaceChildren());
    await page.click("#run"); await page.waitForSelector("#results .summary");
    return page.getAttribute("#results", "data-status");
  };
  const solve = async (c, starter = c.starterCode) => { await visit(c); await type(starter.replace(/    \/\/[\s\S]*;\n/, () => `    ${c.solution}\n`)); return run(); };
  return { page, ready, visit, type, run, solve, level: () => page.innerText("#level:has(.badge)"), shot: (n, o) => shots && page.screenshot({ path: `${shots}/${n}.png`, ...o }) };
}

// The published challenges match the full ones, apart from the answers.
for (const { id } of categories) {
  const details = ({ solution, tests, ...rest }) => ({ ...rest, testCount: tests.length });
  assert.deepEqual(readJson(`../public/challenges/${id}.json`).map(details), readJson(`../solutions/${id}.json`).map(details));
  assert.equal(challenges.filter((c) => c.category === id).length, 20, id);
}

// Every challenge: the starter code fails, and a correct answer passes with or without "static", which older saved code has. One browser tab per category.
const everyChallenge = ({ id }) => async () => {
  const s = await open(), list = challenges.filter((c) => c.category === id);
  for (const c of list) {
    await s.visit(c);
    assert.equal(await s.run(), "wrong-answer", `${c.id}: starter should not pass`);
    assert.equal(await s.solve(c), "passed", `${c.id}: solution should pass: ${await s.page.innerText("#results")}`);
    assert.equal(await s.solve(c, c.starterCode.replace("public ", "public static ")), "passed", `${c.id}: static solution should pass`);
  }
  assert.match(await s.level(), /20 of 100/);
};

async function levelUps() {
  for (const [i, l] of levels.entries()) {
    const s = await open(challenges.slice(0, l.needed - 1).map((c) => c.id));
    assert.match(await s.level(), new RegExp(`${levels[i - 1]?.name ?? "No level yet"} ${l.needed - 1} of`));
    assert.equal(await s.solve(challenges[l.needed - 1]), "passed");
    assert.equal(await s.page.innerText(".levelup"), `You reached ${l.name}`);
    if (l.name === "Diamond") {
      await s.run(); assert.equal(await s.page.locator(".levelup").count(), 0, "solving again does not repeat the level-up");
      await s.page.reload(); await s.ready();
      assert.match(await s.level(), /Diamond 100 of 100/, "progress survives a reload");
      assert.ok((await s.page.innerText(".cm-content")).includes(challenges[99].solution.slice(0, 12)), "code survives a reload");
    }
    await s.page.context().close();
  }
}

async function pages() {
  const s = await open(challenges.slice(0, 23).map((c) => c.id)), { page } = s;
  assert.ok(await page.evaluate(() => document.querySelector("header img").naturalWidth > 0), "logo loads");
  for (const href of await page.$$eval("link[rel*=icon]", (l) => l.map((x) => x.href))) assert.ok((await page.request.get(href)).ok(), href);
  const opened = () => page.$$eval(".category-box[open] h2", (h) => h.map((x) => x.textContent).join());
  assert.equal(await opened(), "Strings", "the first unfinished category starts open");
  const next = challenges[23];
  assert.equal(await page.innerText(".board a"), `Start: ${next.title}`, "the board offers the first unsolved challenge");
  assert.equal(await page.getAttribute(".board a", "href"), `#/challenge/${next.id}`);
  assert.equal(await page.innerText("#menu [aria-current]"), "Challenges");
  assert.deepEqual(await page.$$eval(".levels li", (l) => l.map((x) => x.style.getPropertyValue("--filled"))), ["100%", "100%", "15%", "0%", "0%"], "the level line");
  await s.shot("home", { fullPage: true });
  await page.click(".category-box summary:has-text('Strings')"); await page.click(".category-box summary:has-text('Loops')");
  assert.equal(await opened(), "Loops");
  await s.visit(challenges.find((c) => c.id === "warm-days")); await page.click("text=← All challenges"); await page.waitForSelector(".home");
  assert.equal(await opened(), "Loops,Arrays", "coming back opens the category you were in");

  await s.visit(challenges.find((c) => c.id === "last-digit"));
  await s.type(almost.code); // passes the examples but not a hidden test
  assert.equal(await s.run(), "wrong-answer", "a wrong hidden answer fails");
  const text = await page.innerText("#results");
  assert.match(text, /5 of 6/); assert.match(text, /hidden test doesn't/); assert.ok(!text.includes(almost.hiddenInput), "hidden inputs are not shown");

  await page.goto(url + "/#/"); await page.waitForSelector(".home");
  await page.click("text=Erase my progress"); await page.click("text=Keep it"); assert.match(await s.level(), /23 of/);
  await page.click("text=Erase my progress"); await page.click("text=Yes, erase it"); assert.match(await s.level(), /No level yet 0 of/);
  await page.evaluate(() => localStorage.setItem("coding-playground", "{broken")); await page.reload();
  assert.match(await s.level(), /0 of/, "damaged save starts fresh");
  await page.click("text=For parents and teachers"); await page.waitForSelector("text=What we save");
  assert.equal(await page.title(), "For parents and teachers | Coding Playground");
  await page.click("text=Support this site"); await page.waitForSelector("h1:text-is('Help keep Coding Playground free')");
  assert.equal(await page.title(), "Donate | Coding Playground"); assert.equal(await page.innerText("#menu [aria-current]"), "Donate");
  assert.equal(await page.getAttribute("text=Donate on Ko-fi", "href"), "https://ko-fi.com/codingplayground");
  assert.ok(await page.isVisible("#footer"));
  await page.click("#menu a:text-is('About')"); await page.waitForSelector("h1:text-is('About Coding Playground')");
  assert.equal(await page.title(), "About | Coding Playground");
  await page.click("text=send feedback"); await page.waitForSelector("h1:text-is('Tell us what would help')");
  await s.visit(challenges.find((c) => c.id === "greeting"));
  assert.ok(!await page.isVisible("#footer"), "no donation link on challenge pages"); assert.ok(!await page.isVisible("#menu"), "no menu on challenge pages");
  await page.setViewportSize({ width: 390, height: 800 });
  for (const id of ["", "about", "parents-and-teachers", "feedback", "donate", "letter-grade", "warm-days", "rock-paper-scissors", "swap-word", "longest-word"]) {
    const c = challenges.find((x) => x.id === id);
    if (c) { await s.visit(c); await s.ready(); await s.run(); } else { await page.goto(`${url}/#/${id}`); await page.waitForSelector(".home"); }
    await s.shot(`phone-${id}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${id || "home"} fits a phone`);
  }
}

// C# loads only on challenge pages, students see C#'s own messages, and the keyboard can leave the editor.
async function studentFixes() {
  const s = await open(), { page } = s, csharpFiles = [];
  page.on("request", (r) => { if (r.url().includes("/csharp/")) csharpFiles.push(r.url()); });
  await page.reload(); await page.click("text=For parents and teachers"); await page.waitForTimeout(500);
  assert.deepEqual(csharpFiles, [], "the list and About page don't load C#");
  const challenge = challenges[0], write = (body, name = challenge.methodName) => s.type(`public int ${name}(int years)\n{\n    ${body}\n}\n`);
  await s.visit(challenge); await write("return 7 * years;"); // typed while C# may still be loading
  assert.equal(await s.run(), "passed"); assert.ok(csharpFiles.length > 0);
  await page.click("text=← All challenges"); await s.visit(challenges[1]);
  assert.equal(csharpFiles.filter((f) => f.includes("csharpWorker.js")).length, 1, "C# loads once");
  await s.visit(challenge);
  const results = async (body, name) => { await write(body, name); await s.run(); return page.innerText("#results"); };
  const face = () => page.getAttribute("#results [data-face]", "data-face");
  await page.waitForSelector(".bubble:has-text('press Run')"); assert.equal(await face(), "hello");
  assert.match(await results("return years"), /Line 3: Check for a missing semicolon \(;\)\. C# says: ; expected/);
  assert.equal(await face(), "confused");
  assert.match(await results("return 1;", "Wrong"), /couldn't find a method called DogYears.*C# says: .*name 'DogYears' does not exist/);
  assert.match(await results("return 1; }"), /matching }\. C# says: /);
  assert.match(await results("int zero = 0; return years / zero;"), /divided by zero\. C# says: DivideByZeroException: /);
  await s.shot("errors");
  assert.equal(await page.getAttribute("#results", "data-status"), "runtime-error");
  assert.match(await page.innerText("#results"), /stopped with an error in 6 tests[^]*0 of 6 tests passed[^]*⚠ Error/);
  assert.match(await results("return 7 * years / (years == 3 ? 0 : 1);"), /error in 1 test\n/);
  assert.equal(await face(), "thinking");
  await s.shot("mixed");
  const mistakes = { // each mistake, and part of the advice it should get
    "retrun 1;": /.*/, "int x = \"a\"; return x;": /different type/, "return total;": /doesn't know this name/, "return;": /Write the value after return/,
    "int years = 2; return years;": /already a variable/, "int x = 1; int x = 2; return x;": /already a variable/, "if (years > 1) return 1;": /every path/,
    "int x; return x;": /might not have a value/, "years + 1; return 1;": /doesn't do anything/, "strin x = null; return 1;": /doesn't know this type/,
    "return years * 1.5;": /might not fit/, "return \"a\".IndexOf;": /add parentheses/, "string x = \"a; return 1;": /missing quotation mark/,
    "string x = 'abc'; return 1;": /double quotation marks/, "return (1 + 2;": /closing parenthesis/, "return \"a\".length;": /method or property/,
    "return 1 + ;": /didn't expect this/, "return \"a\".Length();": /leave out the parentheses/, "return true - 1;": /operator doesn't work/,
    "if (years = 1) return 1; return 2;": /use == instead of =/, "for (;;) { return 1;": /./,
  };
  for (const [body, advice] of Object.entries(mistakes)) {
    const text = await results(body);
    assert.equal(await page.getAttribute("#results", "data-status"), "compile-error", body);
    assert.match(text, advice, body); if (process.env.SHOW) console.log(body, "=>", text.replace(/\s+/g, " "));
  }
  await s.type("int calls = 0;\npublic int DogYears(int years)\n{\n    calls++;\n    return calls == 1 ? 7 * years : 0;\n}\n");
  assert.equal(await s.run(), "passed", "every test starts fresh");
  await write("while (true) { }"); const started = Date.now();
  assert.equal(await s.run(), "timeout"); assert.equal(await face(), "endless"); assert.ok(Date.now() - started >= 5000, "code gets 5 seconds");
  await s.ready(); await write("return 7 * years;"); assert.equal(await s.run(), "passed", "works again after a timeout"); assert.equal(await face(), "happy");
  const isInEditor = () => page.evaluate(() => Boolean(document.activeElement.closest(".cm-editor")));
  await page.click(".cm-content"); await page.keyboard.press("Tab"); assert.ok(await isInEditor(), "Tab indents");
  await page.keyboard.press("Escape"); await page.keyboard.press("Tab"); assert.ok(!await isInEditor(), "Esc then Tab leaves");
  assert.equal(await page.evaluate(() => document.activeElement.id), "run");
}

// The keyboard focus follows the student, screen readers hear the important parts, and only challenge pages load the editor.
async function keyboardAndScreenReaders() {
  const s = await open(), { page } = s, editorFiles = [];
  page.on("request", (r) => { if (r.url().includes("codeEditor")) editorFiles.push(r.url()); });
  await page.reload(); await page.waitForSelector(".home");
  const focused = () => page.evaluate(() => document.activeElement.textContent);
  const press = async (selector) => { await page.focus(selector); await page.keyboard.press("Enter"); };

  await press("text=Erase my progress"); assert.match(await focused(), /^Erase all your solved/);
  await press("text=Keep it"); assert.equal(await focused(), "Erase my progress");
  await press("footer a"); await page.waitForSelector("text=What we save"); assert.equal(await focused(), "For parents and teachers");
  assert.deepEqual(editorFiles, [], "the list and About page don't load the editor");

  await page.evaluate(() => {
    window.statusTexts = [];
    new MutationObserver(() => { const text = document.querySelector("#status")?.textContent; if (text && text !== window.statusTexts.at(-1)) window.statusTexts.push(text); })
      .observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await s.visit(challenges[0]); assert.equal(await focused(), challenges[0].title, "opening a challenge moves the focus to its title");
  await s.ready(); await page.waitForSelector(".cm-content");
  assert.deepEqual(await page.evaluate(() => window.statusTexts), ["Getting C# ready…", "C# is ready"], "the percentage isn't read aloud");
  assert.equal(editorFiles.length, 1, "the editor loads once");

  const announcement = () => page.innerText("p[role=status]");
  for (let i = 0; i < 2; i++) { // the second time, the focus has to still be on the button
    if (i === 0) await page.focus("#run");
    await page.evaluate(() => document.querySelector("#results").replaceChildren());
    await page.keyboard.press("Enter"); await page.waitForSelector("#results .summary");
    assert.equal(await page.evaluate(() => document.activeElement.id), "run", "Run keeps the focus");
    assert.match(await announcement(), /^\d of \d tests passed The table shows which tests to look at\.$/, "the table isn't read aloud");
  }
}

// If the editor can't load, the student sees what to do. After an update, the page refreshes to get the new editor.
async function editorLoadError() {
  const s = await open(), { page } = s; let loads = 0;
  await page.route("**/codeEditor*", (r) => r.fulfill({ status: 404, body: "Not found" }));
  page.on("load", () => loads++);
  await page.goto(`${url}/#/challenge/${challenges[0].id}`);
  assert.match(await page.innerText("#editor [role=alert]"), /couldn't load.*refresh the page/); assert.equal(loads, 0);
  await page.goto(url + "/#/"); await page.waitForSelector(".home");
  await page.route((u) => u.pathname === new URL(url + "/").pathname, async (r) => {
    const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace(/\?v=\w+/, "?v=cccc3333") });
  });
  await page.evaluate((id) => { location.hash = `#/challenge/${id}`; }, challenges[1].id);
  await page.waitForFunction(() => document.querySelector("script[src*=cccc3333]"));
  assert.ok(page.url().endsWith(challenges[1].id), "the student stays on the same challenge");
}

// Text follows the size chosen in the browser's settings, and nothing runs off the screen when it is twice as big.
async function bigText() {
  const s = await open(), { page } = s, session = await page.context().newCDPSession(page);
  await session.send("Page.setFontSizes", { fontSizes: { standard: 32, fixed: 26 } });
  for (const address of ["#/", "#/about", "#/parents-and-teachers", "#/feedback", "#/donate", "#/challenge/dog-years"]) {
    await page.goto(`${url}/${address}`); await page.reload(); await page.waitForSelector("main h1");
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).fontSize), "32px", "text follows the browser's setting");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${address} fits with big text`);
  }
}

// The night theme is readable, starts with the device's setting, and remembers the student's choice.
async function nightTheme() {
  const context = await browser.newContext({ colorScheme: "dark", viewport: { width: 1200, height: 860 } }), page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  // Lists text whose contrast with its background is below 4.5 to 1, the usual accessibility limit.
  const hardToRead = (limit) => page.evaluate((limit) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
    const paint = (colors) => { canvas.fillStyle = "#fff"; canvas.fillRect(0, 0, 1, 1); for (const c of colors) { canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); } return canvas.getImageData(0, 0, 1, 1).data; };
    const light = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), found = new Set();
    while (walker.nextNode()) {
      const element = walker.currentNode.parentElement;
      if (!walker.currentNode.data.trim() || !element.checkVisibility() || element.closest("script, button[aria-disabled=true]")) continue;
      const backgrounds = []; for (let e = element; e; e = e.parentElement) backgrounds.unshift(getComputedStyle(e).backgroundColor);
      const a = light(paint(backgrounds)), b = light(paint([...backgrounds, getComputedStyle(element).color]));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < limit) found.add(`${walker.currentNode.data.trim().slice(0, 30)}: ${ratio.toFixed(2)}`);
    }
    return [...found];
  }, limit);
  const code = { "dog-years": "public int DogYears(int years)\n{\n    // seven\n    string s = \"a\"; bool b = true; char c = 'x';\n    return years / 0 + 7;\n}\n",
    "change-back": "public int ChangeBack(int paid, int cost)\n{\n    int zero = 0; Console.WriteLine(\"hi\");\n    return paid > 40 ? 1 / zero : paid - cost;\n}\n" };
  await page.goto(url);
  assert.equal(await theme(), "night", "starts with the device's theme");
  await page.emulateMedia({ colorScheme: "light" }); await page.waitForFunction(() => document.documentElement.dataset.theme === "day");
  await page.emulateMedia({ colorScheme: "dark" }); await page.waitForFunction(() => document.documentElement.dataset.theme === "night");
  await page.evaluate((c) => localStorage.setItem("coding-playground", JSON.stringify({ solved: ["greeting", "poster-area", "half-price", "is-even", "star-row"], code: c })), code);
  await page.reload(); await page.waitForSelector("#level .badge");
  for (const name of ["night", "day"]) {
    assert.equal(await theme(), name);
    for (const address of ["#/", "#/about", "#/parents-and-teachers", "#/feedback", "#/donate", "#/challenge/dog-years", "#/challenge/change-back"]) {
      await page.goto(`${url}/${address}`);
      if (address.includes("challenge")) {
        await page.waitForSelector("body[data-runtime=ready]"); await page.click("#run"); await page.waitForSelector("#results .summary"); await page.click(".cm-content");
      }
      assert.deepEqual(await hardToRead(4.5), [], `${name} ${address}`);
      if (shots) await page.screenshot({ path: `${shots}/${name}-${address.split("/").pop() || "home"}.png`, fullPage: true });
    }
    await page.click("#theme-button"); // on an open challenge, so the editor has to change too
  }
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".cm-gutters")).color), "rgb(163, 175, 191)", "the open editor changes");
  await page.click("#theme-button"); assert.equal(await page.innerText("#theme-button"), "Night theme");
  await page.reload(); assert.equal(await theme(), "day", "the choice is remembered, even on a device in night mode");
  await page.emulateMedia({ colorScheme: "light" }); await page.emulateMedia({ colorScheme: "dark" }); await page.waitForTimeout(200);
  assert.equal(await theme(), "day", "the device doesn't override the choice");
}

// The Feedback page puts the answers into a message, and never sends anything itself.
async function feedbackPage() {
  const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] }), page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.goto(`${url}/#/`); await page.click("#menu a:text-is('Feedback')"); await page.waitForSelector("h1:text-is('Tell us what would help')");
  assert.equal(await page.title(), "Feedback | Coding Playground"); assert.equal(await page.innerText("#menu [aria-current]"), "Feedback");
  const requests = []; page.on("request", (r) => requests.push(r.url()));
  const status = () => page.innerText("form [role=status]");
  await page.click("text=Copy the message"); assert.match(await status(), /at least one/);
  assert.equal(await page.evaluate(() => document.activeElement.name), "worksWell", "the focus moves to the first question");
  await page.check("text=Club leader"); await page.check("text=9 to 12"); await page.fill("[name=worksWell]", "Hints <b>&</b> levels");
  await page.click("text=Copy the message"); await page.waitForSelector("form [role=status]:has-text('Copied')");
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^I am: Club leader\nGrades I work with: 9 to 12\n[^]*Hints <b>&<\/b> levels/);
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("blocked")); });
  await page.click("text=Copy the message"); assert.match(await page.inputValue("textarea[readonly]"), /Club leader/, "without copying, the message appears");
  await page.fill("[name=getsInTheWay]", "a".repeat(2000)); await page.click("text=Open in my email app"); assert.match(await status(), /too long/);
  assert.deepEqual(requests.filter((r) => r.startsWith("http")), [], "nothing is sent");
}

// Without the challenge files, students see what to do instead of an empty page.
async function loadError() {
  const page = await (await browser.newContext()).newPage();
  await page.route("**/challenges/loops.json*", (r) => r.fulfill({ status: 404, body: "Not found" }));
  await page.goto(url);
  assert.match(await page.innerText("[role=alert]"), /couldn't load.*refresh the page/);
}

// A new version refreshes the challenge list once, never a challenge page, and keeps the student's work.
async function updates() {
  const s = await open(challenges.slice(0, 7).map((c) => c.id)), { page } = s;
  let loads = 0; page.on("load", () => loads++);
  const settle = () => page.waitForTimeout(700);
  await page.click("text=For parents and teachers"); await page.click("text=← All challenges"); await settle();
  assert.equal(loads, 0, "no refresh when the version is the same");
  await s.visit(challenges[8]); await s.type("// my work"); 
  const newVersion = async (v, onlyChecks) => page.route((u) => u.pathname === new URL(url + "/").pathname, async (r) => {
    if (onlyChecks && r.request().isNavigationRequest()) return r.continue();
    const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace(/\?v=\w+/, "?v=" + v) });
  });
  await newVersion("aaaa1111");
  await s.visit(challenges[9]); await settle();
  assert.equal(loads, 0, "no refresh on a challenge page");
  await page.click("text=← All challenges"); await settle(); await page.waitForSelector(".home");
  assert.equal(loads, 1, "the list refreshes for a new version");
  assert.ok(await page.evaluate(() => document.querySelector("script[src*=aaaa1111]")), "the new version is loaded");
  assert.match(await s.level(), /Bronze 7 of 100/);
  await s.visit(challenges[8]); assert.ok((await page.innerText(".cm-content")).includes("// my work"));
  await page.unrouteAll(); await newVersion("bbbb2222", true); // a server that keeps sending the old page
  for (let i = 0; i < 3; i++) { await page.click("text=← All challenges"); await settle(); await s.visit(challenges[8]); }
  assert.equal(loads, 2, "at most one refresh for each version");
}

const jobs = [levelUps, pages, updates, studentFixes, keyboardAndScreenReaders, editorLoadError, bigText, feedbackPage, loadError, nightTheme, ...categories.map(everyChallenge)];
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await jobs.shift()(); })); // four tabs at a time
assert.deepEqual(pageErrors, []);
await browser.close();
console.log("All checks passed:", challenges.length, "challenges");
