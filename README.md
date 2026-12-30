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
- `npm run server` starts the class server on your computer. Open http://localhost:5080/status to see it answer, and press Ctrl+C to stop it.
- `npm run test:server` checks the class server.

## Change it
- Pages: `src/pages/`, one file per page. `src/router.js` picks the page for each address, and the text for parents and teachers is in `index.html`.
- Parts of a page, such as the editor and the results table: `src/components/`
- Running and checking a student's code: start with `src/services/runTests.js`. C# itself runs in `src/workers/csharpWorker.js`.
- Colors and layout: `src/styles/main.css`. The day and night colors are at the top.
- Challenges: edit the files in `solutions/`, then run `npm run challenges`. That writes `public/challenges/` without the answers, so don't edit those by hand.
  - Each challenge has a `difficulty` from 1 (easiest) to 3, and each category goes from easy to hard.
  - The `solutions` folder holds the readable answers. It is never committed, so keep your own copy.
- Level rules: `src/services/progress.js`
- Logo: replace the files in `public/logo/`, keeping the same names. The night theme makes the lettering light by itself.
- C# compiler: `runner/`. This needs the .NET 10 SDK; run `npm run build:csharp`. It writes `public/csharp/`.
- Class server: `server/`. This needs the .NET 10 SDK. It is the start of an optional class dashboard, and the website doesn't use it yet.

Don't edit `docs` by hand, because each build replaces it. Files in `public` are copied there as they are.

## Put it online
Run `npm run build`, commit the changes, including `docs`, and merge them into `main`. GitHub Pages publishes the `docs` folder.
