# Coding Playground

A practice site with 15 beginner C# challenges. Code compiles, runs and is checked in the browser, and progress is saved there too.

## Try it
1. Install [Node.js](https://nodejs.org) if you don't have it.
2. In this folder, run `node serve.mjs`.
3. Open http://localhost:8080

Opening `docs/index.html` directly won't work, because browsers block the C# files unless a server sends them.

## Change it
- Page and editor: `src/main.js`, `docs/index.html`. Run `npm install` once, then `npm run build`.
- Challenges: edit `private/challenges.js`, then run `npm run challenges` and `npm run build`. The `private` folder holds the readable answers and is never committed, so keep your own copy.
- Level rules: `src/progress.js`
- Logo: replace the files in `docs/logo/`, keeping the same names.
- Tests: start the site, then run `node test/site.test.js` (needs Playwright and the `private` folder)
- C# compiler: `csharp-runner/`. This needs the .NET 10 SDK; run `npm run build:csharp`.

To put it online, push to `main`. GitHub Pages serves the `docs` folder, so run `npm run build` and commit `docs/main.js` with your change.
