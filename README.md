# Coding Playground

A practice site with 100 beginner C# challenges. Code compiles, runs and is checked in the browser, and progress is saved there too.

## Try it
1. Install [Node.js](https://nodejs.org) 22.12 or newer if you don't have it.
2. In this folder, run `npm install` once.
3. Run `npm start` and open http://localhost:8080. The page updates as you edit.

## Commands
- `npm start` runs the site while you work on it.
- `npm test` runs the quick tests.
- `npm run build` creates the finished site in `docs`.
- `npm run preview` shows the finished site at http://localhost:8080.
- `npm run test:browser` checks every challenge in a real browser. Start `npm run preview` first. This needs Playwright and the `solutions` folder.

## Change it
- Pages: `src/pages/`, one file per page. `src/router.js` picks the page for each address, and the text for parents and teachers is in `index.html`.
- Parts of a page, such as the editor and the results table: `src/components/`
- Running and checking a student's code: start with `src/services/runTests.js`. C# itself runs in `src/workers/csharpWorker.js`.
- Colors and layout: `src/styles/main.css`
- Problems: edit the files in `solutions/`, then run `npm run problems`. That writes `public/problems/` without the answers, so don't edit those by hand.
  - Each problem has a `difficulty` from 1 (easiest) to 3, and each category goes from easy to hard.
  - The `solutions` folder holds the readable answers. It is never committed, so keep your own copy.
  - The code says "problem", and the site says "challenge" to students. They mean the same thing.
- Level rules: `src/services/progress.js`
- Logo: replace the files in `public/logo/`, keeping the same names.
- C# compiler: `runner/`. This needs the .NET 10 SDK; run `npm run build:csharp`.

Don't edit `docs` by hand, because each build replaces it. Files in `public` are copied there as they are.

## Put it online
Run `npm run build`, commit the changes, including `docs`, and merge them into `main`. GitHub Pages publishes the `docs` folder.
