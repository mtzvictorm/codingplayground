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
- `npm run test:browser` checks every challenge in a real browser. Start `npm run preview` first. This needs Playwright and the `private` folder.

## Change it
- Page and editor: `index.html` and `src/main.js`
- Challenges: add to `private/more.js`, then run `npm run challenges`. The `private` folder holds the readable answers and is never committed, so keep your own copy.
- Level rules: `src/progress.js`
- Logo: replace the files in `public/logo/`, keeping the same names.
- C# compiler: `csharp-runner/`. This needs the .NET 10 SDK; run `npm run build:csharp`.

Don't edit `docs` by hand, because each build replaces it. Files in `public` are copied there as they are.

## Put it online
Run `npm run build`, commit the changes, including `docs`, and merge them into `main`. GitHub Pages publishes the `docs` folder.
