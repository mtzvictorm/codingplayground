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
- `npm run server` starts the class server on your computer. Do "Set up the database" first. Open http://localhost:5080/status to see it answer, and press Ctrl+C to stop it.
- `npm run server:made-up` fills your database with two made-up classes. Run it again to start fresh.
- `npm run test:server` checks the class server. This needs the database too.

## Set up the database
Only the class server needs this. It keeps its data in [PostgreSQL](https://www.postgresql.org), a separate program. These steps are for Windows, and you do them once.

1. **Check if you already have PostgreSQL.** In PowerShell, run `Get-Service postgresql*`. If it lists nothing, install version 16 from [postgresql.org](https://www.postgresql.org/download/windows/), and write down the password it asks you to choose.
2. **Open "SQL Shell (psql)"** from the Start menu. Press Enter to accept each suggestion, then type the password from when PostgreSQL was installed. Nothing shows while you type it.
3. **Create a user and two databases.** The second database is only for tests, which erase it every time. The `\password` line asks you to choose a password for the new user. Don't use `:` or `\` in it, because they have a special meaning in step 4.
   ```sql
   CREATE USER classserver;
   \password classserver
   CREATE DATABASE class_server OWNER classserver;
   CREATE DATABASE class_server_test OWNER classserver;
   ```
4. **Save that password on your computer,** outside this folder, so it can't end up on GitHub. In PowerShell, run:
   ```powershell
   New-Item -ItemType Directory -Force "$env:APPDATA\postgresql"
   notepad "$env:APPDATA\postgresql\pgpass.conf"
   ```
   Put this one line in the file, with your password at the end, and save it:
   ```text
   localhost:5432:*:classserver:YOUR-PASSWORD
   ```
5. **Let PowerShell find `psql`,** which the tests use. If your version isn't 16, change the number. Run this, then open a new PowerShell window:
   ```powershell
   $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
   [Environment]::SetEnvironmentVariable("Path", "$userPath;C:\Program Files\PostgreSQL\16\bin", "User")
   ```
6. **Try it.** Run `npm run server:made-up`, then look at the classes:
   ```powershell
   psql -h localhost -U classserver -d class_server -c "SELECT * FROM classes"
   ```
7. **Ask the server for a made-up student's progress.** Leave `npm run server` running, and in a second PowerShell window run:
   ```powershell
   (Invoke-RestMethod http://localhost:5080/progress -Headers @{ "Student-Code" = "PRACTICE-2" }).progress
   ```

## Change it
- Pages: `src/pages/`, one file per page. `src/router.js` picks the page for each address, and the text for parents and teachers is in `index.html`.
- Parts of a page, such as the editor and the results table: `src/components/`
- Running and checking a student's code: start with `src/services/runTests.js`. C# itself runs in `src/workers/csharpWorker.js`.
- Colors and layout: `src/styles/main.css`. The day and night colors are at the top.
- Challenges: edit the files in `solutions/`, then run `npm run challenges`. That writes `public/challenges/` without the answers, so don't edit those by hand.
  - Each challenge has a `difficulty` from 1 (easiest) to 3, and each category goes from easy to hard.
  - Never change the `id` of a published challenge, because saved progress uses it. Add the ids of new challenges to `src/services/publishedChallengeIds.json`.
  - The `solutions` folder holds the readable answers. It is never committed, so keep your own copy.
- Level rules: `src/services/progress.js`
- Logo: replace the files in `public/logo/`, keeping the same names. The night theme makes the lettering light by itself.
- C# compiler: `runner/`. This needs the .NET 10 SDK; run `npm run build:csharp`. It writes `public/csharp/`.
- Class server: `server/`. This needs the .NET 10 SDK. It is the start of an optional class dashboard, and the website doesn't use it yet.
  - The tables are in `server/Database/migrations/`. To change them, add a new numbered file, because each file runs only once.
  - `server/Progress/` checks student codes and answers the browser. The SQL for it is in `server/Database/`.
  - It copies the challenge ids from `public/challenges/` into the database each time it starts.

Don't edit `docs` by hand, because each build replaces it. Files in `public` are copied there as they are.

## Put it online
Run `npm run build`, commit the changes, including `docs`, and merge them into `main`. GitHub Pages publishes the `docs` folder.
