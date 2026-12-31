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
- `npm run server:made-up` fills your database with two made-up classes. Run it again to start fresh. If you have created a class as a teacher, they are added to your classes.
- `npm run test:server` checks the class server. This needs the database too.

## Set up the database
Only the class server needs this. It keeps its data in [PostgreSQL](https://www.postgresql.org), a separate program. These steps are for Windows, and you do them once.

1. **Check if you already have PostgreSQL.** In PowerShell, run `Get-Service postgresql*`. You need version 15 or newer. If it lists nothing, install version 16 from [postgresql.org](https://www.postgresql.org/download/windows/), and write down the password it asks you to choose.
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

## Set up teacher sign-in
Teachers sign in with Google. This needs a free key from Google. Without it, the class server still works, but nobody can sign in as a teacher. Google changes its pages from time to time, so a button may have a slightly different name.

1. **Start a project.** Open [Google Auth Platform](https://console.cloud.google.com/auth/overview), sign in, create a project, and click **Get started**.
2. **Describe the site.** Enter "Coding Playground" as the app name, and choose your email. Teachers can see this email. Under **Audience**, choose **External**, so teachers from any school can sign in.
3. **Create the key.** Open **Clients**, click **Create client**, and choose **Web application**. Under **Authorized redirect URIs**, add this address:
   ```text
   http://localhost:5080/signin-google
   ```
   Leave the other boxes empty.
4. **Save the key on your computer.** Google shows the client secret only once, so keep that page open. Choose an invite code of at least 12 characters, which new teachers will need. In PowerShell, run these with your own values:
   ```powershell
   dotnet user-secrets --project server set "Google:ClientId" "YOUR-CLIENT-ID"
   dotnet user-secrets --project server set "Google:ClientSecret" "YOUR-CLIENT-SECRET"
   dotnet user-secrets --project server set "TeacherInviteCode" "YOUR-INVITE-CODE"
   ```
   They are saved in your Windows user folder, outside this project, so they can't end up on GitHub.
5. **Try it.** Run `npm run server`. In a second PowerShell window, run `npm start`, and open http://localhost:8080/#/teacher. Only you can see this page, because the published site has no class server yet.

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
- Advice for AI tools on building web pages: `.claude/skills/modern-web-guidance/`, from Google Chrome. `.mwgrc` turns off its usage reports to Google. To update it, change the version number in `SKILL.md`.
- Class server: `server/`. This needs the .NET 10 SDK. It is the start of an optional class dashboard, and the published website doesn't use it yet. The teacher pages are `teacherPage.js`, `classPage.js` and `seatPage.js` in `src/pages/`, and `src/services/classServer.js` sends its requests.
  - Joining a class: `src/pages/joinPage.js`. `src/services/studentClass.js` counts tries and sends them, only for students who joined.
  - The tables are in `server/Database/migrations/`. To change them, add a new numbered file, because each file runs only once.
  - `server/Progress/` checks student codes and answers the browser. The SQL for it is in `server/Database/`.
  - `server/Teachers/` signs teachers in, checks the invite code, and creates, changes and deletes classes.
  - Every hour, it deletes the classes whose date has passed. See `server/Database/ExpiredClasses.cs`.
  - It copies the challenge ids from `public/challenges/` into the database each time it starts.

Don't edit `docs` by hand, because each build replaces it. Files in `public` are copied there as they are.

## Put it online
Run `npm run build`, commit the changes, including `docs`, and merge them into `main`. GitHub Pages publishes the `docs` folder.
