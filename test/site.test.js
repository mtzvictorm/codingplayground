// Needs the private/ folder, which holds the solutions.
// Plays through the whole site in Chrome. Needs `npm start` running and Playwright installed.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { challenges } from "../src/challenges.js";
import { solutions, almost } from "../private/solutions.js";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const url = process.env.URL ?? "http://localhost:8080", shots = process.env.SHOTS;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 860 } });
const problems = []; page.on("pageerror", (e) => problems.push(e.message));
const ready = () => page.waitForSelector("body[data-runtime=ready]");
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
await page.goto(url); await ready();
assert.match(await page.innerText("#level"), /No level yet 0 of 15/);
assert.ok(await page.evaluate(() => document.querySelector("header img").naturalWidth > 0), "logo loads");
for (const href of await page.$$eval("link[rel*=icon]", (l) => l.map((x) => x.href))) assert.ok((await page.request.get(href)).ok(), href);
const levels = { 3: "Bronze", 6: "Silver", 9: "Gold", 12: "Platinum", 15: "Diamond" };
for (const [i, c] of challenges.entries()) {
  await page.goto(`${url}/#/challenge/${c.id}`); await page.waitForSelector(`h1:text-is("${c.title}")`);
  assert.equal(await run(), "failed", `${c.id}: starter should not pass`);
  await type(c.starter.replace(/    \/\/[\s\S]*;\n/, `    ${solutions[c.id]}\n`));
  assert.equal(await run(), "passed", `${c.id}: solution should pass: ${await page.innerText("#results")}`);
  const up = page.locator(".levelup");
  assert.equal(await up.count() ? (await up.innerText()).replace("You reached ", "") : undefined, levels[i + 1], `level after ${i + 1}`);
  if (shots && i === 8) await page.screenshot({ path: `${shots}/level-up.png` });
  if (shots && i === 9) { await page.goto(url + "/#/"); await page.waitForSelector(".home"); await page.screenshot({ path: `${shots}/home.png` }); }
}
await page.goto(`${url}/#/challenge/last-digit`); await page.waitForSelector('h1:text-is("Last digit")');
await type(almost.code); // passes the examples but not a hidden test
assert.equal(await run(), "failed", "a wrong hidden answer fails");
const text = await page.innerText("#results");
assert.match(text, /4 of 5/); assert.match(text, /hidden test doesn't/); assert.ok(!text.includes(almost.hiddenInput), "hidden inputs are not shown");
await page.goto(`${url}/#/challenge/reverse-line`); await page.waitForSelector('h1:text-is("Reverse the line")');
await page.reload(); await ready();
assert.match(await page.innerText("#level"), /Diamond 15 of 15/, "progress survives a reload");
assert.ok((await page.innerText(".cm-content")).includes(solutions["reverse-line"].slice(0, 20)), "code survives a reload");
await run(); assert.equal(await page.locator(".levelup").count(), 0, "solving again does not repeat the level-up");
await page.goto(url + "/#/"); await page.waitForSelector(".home");
await page.click("text=Erase my progress"); await page.click("text=Keep it"); assert.match(await page.innerText("#level"), /15 of/);
await page.click("text=Erase my progress"); await page.click("text=Yes, erase it"); assert.match(await page.innerText("#level"), /No level yet 0 of/);
await page.evaluate(() => localStorage.setItem("coding-playground", "{broken")); await page.reload();
assert.match(await page.innerText("#level"), /0 of/, "damaged save starts fresh");
await page.goto(url + "/#/"); await page.waitForSelector(".home");
await page.click("text=For parents and teachers"); await page.waitForSelector("text=What we save");
assert.equal(await page.title(), "About | Coding Playground");
assert.equal(await page.getAttribute("text=Donate on Ko-fi", "href"), "https://ko-fi.com/codingplayground");
assert.ok(await page.isVisible("#footer"));
if (shots) await page.screenshot({ path: `${shots}/about.png`, fullPage: true });
await page.goto(`${url}/#/challenge/greeting`); await page.waitForSelector(".challenge");
assert.ok(!await page.isVisible("#footer"), "no donation link on challenge pages");
await page.setViewportSize({ width: 390, height: 800 });
for (const hash of ["#/", "#/about", "#/challenge/letter-grade", "#/challenge/warm-days"]) {
  await page.goto(`${url}/${hash}`); await page.waitForTimeout(100);
  if (hash.includes("challenge")) { await ready(); await run(); }
  if (shots) await page.screenshot({ path: `${shots}/phone${hash.replace(/\W+/g, "-")}.png` });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${hash} fits a phone`);
}
assert.deepEqual(problems, []);
await browser.close();
console.log("All checks passed:", challenges.length, "challenges");
