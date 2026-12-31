# Coding Playground: Architecture Summary

*Based on the `main` branch of [mtzvictorm/codingplayground](https://github.com/mtzvictorm/codingplayground), commit `e12b39b`, on December 31, 2026.*

## 1. The project in one minute

Coding Playground is a website where middle and high school students practice C#. A student picks a challenge, completes one method, presses **Run**, and sees which tests passed.

The main architectural decision is that **the student's C# code compiles and runs inside their own browser**. The site needs no server to run code, no account, and no install.

A second, optional part is the **class server**. It lets a teacher create a class and see each seat's progress, without storing any student's name.

| | Practice site | Class server |
| --- | --- | --- |
| **Purpose** | Solve challenges | Show progress to a teacher |
| **Status** | Live at [codingplayground.dev](https://codingplayground.dev) | Built, but not online. It runs only on the developer's own computers |
| **Technology** | JavaScript, Vite, CodeMirror 6, .NET 10 on WebAssembly, Roslyn | C#, ASP.NET Core on .NET 10, PostgreSQL |
| **Where data lives** | The browser's `localStorage` | Five PostgreSQL tables |
| **Needed to practice?** | Yes | No |

**Size today:** 100 challenges in 5 categories, with 606 tests in total. There are 7 page files, 15 server endpoints and 5 main tables.

## 2. The big picture

```mermaid
flowchart LR
    student(["Student"])
    teacher(["Teacher"])

    subgraph browser["Browser"]
        site["Website<br/>pages, components, services"]
        worker["Web Worker<br/>.NET + Roslyn on WebAssembly"]
        storage[("localStorage<br/>solved ids, code, class progress")]
    end

    subgraph hosting["GitHub Pages (live)"]
        files["Static files<br/>HTML, JS, challenges, .NET runtime"]
    end

    subgraph optional["Optional class server (not online yet)"]
        api["ASP.NET Core API"]
        db[("PostgreSQL")]
    end

    google["Google sign-in"]

    student --> site
    teacher --> site
    files -- "download" --> site
    site <-- "C# source / output" --> worker
    site <--> storage
    site <-. "JSON over HTTP" .-> api
    api <-- "SQL" --> db
    api <-. "teacher's ID number" .-> google
```

The browser and GitHub Pages are the live product. Dotted lines lead to and from the optional class server. If it is off, students can still do everything except share progress.

**The student's C# code never leaves the browser.** Only challenge ids, numbers of tries, and dates go to the class server, and only for students who joined a class.

## 3. How the files relate

```text
src/                  the website
  main.js             starts the app
  router.js           shows the right page for the URL
  pages/              one file per page
  components/         reusable UI, such as the results table
  services/           challenges, progress, running C#, talking to the class server
  workers/            the Web Worker that hosts .NET
public/challenges/    100 challenges as JSON, without the hidden answers
public/csharp/        the built .NET runtime and compiler
runner/               the .NET project that compiles and runs C#
server/               the optional class server and its tests
solutions/            answers and full tests, never committed
docs/                 the finished site, which GitHub Pages publishes
```

The website is organized in layers. Pages build the screen from components and ask services to do the work.

```mermaid
flowchart TD
    main["main.js"] --> router["router.js"]
    main --> challenges

    router --> studentPages["Student pages<br/>homePage, challengePage, joinPage, aboutPage"]
    router --> teacherPages["Teacher pages<br/>teacherPage, classPage, seatPage"]

    studentPages --> components["components/<br/>codeEditor, results, resultsTable, form, ..."]
    teacherPages --> components

    subgraph services["services/"]
        challenges["challenges.js<br/>loads the JSON"]
        progress["progress.js<br/>levels, solved ids, code"]
        runTests["runTests.js<br/>one function to run a challenge"]
        studentClass["studentClass.js<br/>counts and sends tries"]
        classServer["classServer.js<br/>every request to the server"]
        csharpRunner["csharpRunner.js<br/>worker and time limit"]
    end

    studentPages --> challenges
    studentPages --> progress
    studentPages --> runTests
    studentPages --> studentClass
    teacherPages --> classServer
    studentClass --> classServer
    runTests --> csharpRunner
    csharpRunner --> csharpWorker["workers/csharpWorker.js"]
    csharpWorker --> runner["runner/Program.cs<br/>compiled to WebAssembly"]
```

*The diagram shows the main dependencies, not every import.*

Three boundaries keep the code easy to change:

- **Running C#:** pages call `runTests(challenge, code)` and know nothing about workers or .NET.
- **The network:** `classServer.js` is the only file that calls the class server.
- **The compiler:** the worker talks to .NET through three methods: `AddReference`, `Compile` and `Run`.

## 4. Flow 1: a student presses Run

This flow stays entirely in the browser.

```mermaid
sequenceDiagram
    actor S as Student
    participant P as challengePage.js
    participant T as runTests.js
    participant R as csharpRunner.js
    participant W as Web Worker (.NET)
    participant L as localStorage

    S->>P: Types code
    P->>L: Save the code
    S->>P: Presses Run
    P->>T: runTests(challenge, code)
    Note over T: Wraps the method in a full program<br/>that calls it once per test
    T->>R: runProgram(source)
    R->>W: Send the source
    W->>W: Compile with Roslyn
    alt Compile errors
        W-->>R: Errors with positions
    else Compiled
        W-->>R: "running"
        Note over R: The 5-second limit starts here
        W->>W: Run every test
        W-->>R: Printed output
    end
    R-->>T: Errors, output, or "timeout"
    Note over T: Compares each result<br/>and explains errors
    T-->>P: Status and test results
    opt All tests passed
        P->>L: Mark as solved
    end
    P-->>S: Results table, and a new level if reached
```

**Why a Web Worker?** An endless loop would freeze the page. In a worker, it can be stopped: after 5 seconds the page ends the worker and starts a new one.

Every run ends in one of these statuses, and each has its own message:

| Status | What happened |
| --- | --- |
| `passed` | Every test passed |
| `wrong-answer` | The code ran, but at least one result is wrong |
| `runtime-error` | The code threw an exception, such as dividing by zero |
| `compile-error` | C# couldn't understand the code. The student sees the line number and C#'s own message, plus a plain explanation for common mistakes |
| `timeout` | The code ran for more than 5 seconds |
| `memory` or `crash` | The code used too much memory, or .NET stopped |

## 5. The database

```mermaid
erDiagram
    teachers ||--o{ classes : "owns"
    classes ||--o{ seats : "contains"
    seats ||--o{ progress : "records"
    challenges ||--o{ progress : "is tried in"

    teachers {
        integer teacher_id PK
        text google_subject UK "Google ID number"
    }
    classes {
        integer class_id PK
        integer teacher_id FK
        text name "1 to 40 characters"
        date delete_on "deleted after this date"
    }
    seats {
        integer seat_id PK
        integer class_id FK
        smallint seat_number "1 to 60"
        bytea code_hash UK "scrambled student code"
    }
    challenges {
        text challenge_id PK
        text category
        boolean is_active "false if removed from the site"
    }
    progress {
        integer seat_id PK, FK
        text challenge_id PK, FK
        smallint tries "0 to 9999"
        date solved_on "empty until solved"
    }
```

A sixth table, `schema_migrations`, records which database updates have run.

Design decisions worth mentioning:

- **A seat, not a student.** The database knows "seat 12", never a name. The teacher writes names on the printed code sheet.
- **`progress` has a combined key** of seat and challenge, so there is exactly one row for each pair.
- **Deleting cascades.** Deleting a class also deletes its seats and their progress.
- **Challenges are never deleted.** A removed one is marked inactive, so old progress stays valid.
- **The rules are in the tables too.** Limits such as 60 seats are `CHECK` constraints, so a bug in the server can't save bad data.

## 6. Inside the class server

`Program.cs` creates the objects below and connects them when the server starts. **Endpoints** handle HTTP requests, and **table classes** hold the SQL. SQL is written by hand with Npgsql, without an ORM. `ExpiredClasses` stands alone because `Program.cs` runs it on a timer.

```mermaid
classDiagram
    direction LR

    class ProgressEndpoints {
        <<static>>
        GET /progress
        PUT /progress
    }
    class ClassEndpoints {
        <<static>>
        /teacher/classes/...
    }
    class TeacherEndpoints {
        <<static>>
        /teacher
        /teacher/sign-in
        /teacher/invite
        /teacher/sign-out
    }
    class StudentCodes {
        +Create() string
        +Hash(code) bytes
    }
    class WrongCodeLimit {
        +MustWait(request) bool
        +CountWrongCode(request)
    }
    class InviteCode {
        +Matches(guess) bool
    }
    class TeacherAccess {
        +GetGoogleId(user) string
        +IsInvited(user) bool
    }
    class ProgressTable {
        +HasSeat(hash)
        +GetProgress(hash)
        +SaveProgress(hash, progress)
    }
    class ClassTable {
        +GetClasses(googleId)
        +AddClass(...)
        +DeleteClass(...)
        +SetDeleteDate(...)
        +ReplaceCode(...)
        +DeleteSeat(...)
    }
    class ClassProgress {
        +CountChallenges()
        +GetSeatSummaries(...)
        +GetSeatProgress(...)
    }
    class TeacherTable {
        +HasTeacher(googleId)
    }
    class ExpiredClasses {
        +Delete()
        +DeleteRegularly(...)
    }

    ProgressEndpoints --> ProgressTable
    ProgressEndpoints --> StudentCodes
    ProgressEndpoints --> WrongCodeLimit
    TeacherEndpoints --> WrongCodeLimit
    TeacherEndpoints --> InviteCode
    TeacherEndpoints --> TeacherAccess
    ClassEndpoints --> TeacherAccess
    ClassEndpoints --> StudentCodes
    ClassEndpoints --> ClassTable
    ClassEndpoints --> ClassProgress
    TeacherAccess --> TeacherTable
```

Which class touches which table:

| Class | Tables | Job |
| --- | --- | --- |
| `ProgressTable` | `seats`, `challenges`, `progress` | Reads and saves one seat's progress |
| `ClassTable` | `teachers`, `classes`, `seats` | Creates, lists, changes and deletes classes |
| `ClassProgress` | all five | Counts solved challenges for the teacher |
| `TeacherTable` | `teachers` | Checks whether a teacher already has a class |
| `ExpiredClasses` | `teachers`, `classes` | Deletes classes after their date, checking every hour |
| `ChallengeList` | `challenges` | Copies challenge ids from the website's files at startup |
| `DatabaseSetup` | `schema_migrations` | Runs new database updates at startup |

## 7. Flow 2: from the student to the database

A student who joined a class has just run their code.

```mermaid
sequenceDiagram
    actor S as Student
    participant C as studentClass.js
    participant L as localStorage
    participant A as ProgressEndpoints
    participant H as StudentCodes
    participant D as ProgressTable
    participant DB as PostgreSQL

    S->>C: Runs a challenge
    C->>L: Save tries and date as "not sent"
    C->>A: PUT /progress<br/>Student-Code header + totals
    A->>H: Scramble the code
    H-->>A: 32-byte hash
    A->>D: Does a seat have this hash?
    D->>DB: SELECT from seats
    DB-->>A: Yes
    A->>A: Check ids, tries and dates
    A->>D: SaveProgress
    D->>DB: INSERT, or UPDATE if the row exists
    A-->>C: 200 OK
    C->>L: Mark as "sent"
```

What the browser sends:

```json
{ "progress": [{ "challengeId": "dog-years", "tries": 3, "solvedOn": "2026-12-31" }] }
```

**What if the class server is off?** Progress is saved in the browser first. It is sent after the next run, when the connection returns, or the next time the site opens.

**What if the same message arrives twice?** Nothing changes. The browser sends totals, not "add one", and the database keeps the higher number of tries and the earlier date. This property is called *idempotence*, and it makes retrying safe.

## 8. Flow 3: from the database to the teacher

```mermaid
sequenceDiagram
    actor T as Teacher
    participant P as classPage.js
    participant J as classServer.js
    participant A as ClassEndpoints
    participant Q as ClassTable,<br/>ClassProgress
    participant DB as PostgreSQL

    T->>P: Opens a class
    P->>J: getClass(classId)
    J->>A: GET /teacher/classes/7<br/>with the sign-in cookie
    A->>A: Is the teacher signed in?
    A->>Q: Is this class theirs?
    Q->>DB: SELECT, filtered by Google ID
    DB-->>A: Class name and deletion date
    A->>Q: Count solved challenges
    Q->>DB: SELECT and GROUP BY seat, category
    DB-->>A: Counts
    A-->>J: JSON
    J-->>P: JavaScript object
    P-->>T: A table with one row per seat
```

**The full round trip:** a student's run becomes a row in `localStorage`, then a row in `progress`, then a number in the teacher's table. The page doesn't update live. The teacher presses **Refresh** to see new results.

Data also returns to the **student**. When they join a class from another computer, `GET /progress` brings back their solved challenges.

## 9. Flow 4: a teacher creates a class

```mermaid
sequenceDiagram
    actor T as Teacher
    participant W as teacherPage.js
    participant A as Class server
    participant G as Google
    participant DB as PostgreSQL

    T->>W: Chooses "Sign in with Google"
    W->>A: GET /teacher/sign-in
    A->>G: Ask only for the ID number
    G-->>A: ID number
    A-->>T: Encrypted cookie, valid for 8 hours
    T->>A: Enters the invite code (first time only)
    T->>A: "Period 3", 30 students
    A->>A: Create 30 random codes
    A->>DB: One transaction:<br/>teacher, class, 30 seats with hashes
    A-->>W: The 30 codes, shown only once
    T->>W: Prints the codes
```

The database keeps only the hashes, so a lost code can't be looked up. The teacher gives that seat a new code, and the progress stays.

## 10. Security and privacy

Many students are minors, so the main rule is to **collect as little as possible**.

| Risk | How the design handles it |
| --- | --- |
| Student identity leaks | No names or emails are stored. There are only seat numbers |
| The database is stolen | Student codes are stored as HMAC-SHA256 hashes. The secret key is kept outside the database |
| Someone guesses codes | There are about 200 trillion possible codes. After 100 wrong ones, an internet address must wait up to 10 minutes |
| A teacher opens another teacher's class | Every query for a class includes the teacher's Google ID. The answer is the same as for a class that doesn't exist |
| Strangers create classes | A new teacher needs an invite code |
| SQL injection | Values are sent as SQL parameters, never joined into the text |
| Student output runs as HTML | It is inserted with `textContent`, never `innerHTML` |
| Data is kept too long | Every class has a deletion date, at most one year ahead. A teacher with no classes left is deleted too |

## 11. From source code to the live site

```mermaid
flowchart LR
    solutions["solutions/<br/>answers, kept private"] -- "npm run challenges" --> public["public/challenges/<br/>hidden tests scrambled"]
    runner["runner/<br/>C# project"] -- "npm run build:csharp" --> csharp["public/csharp/<br/>WebAssembly files"]
    src["src/ and index.html"] --> build["npm run build<br/>(Vite)"]
    public --> build
    csharp --> build
    build --> docs["docs/"]
    docs -- "merge to main" --> pages["GitHub Pages<br/>codingplayground.dev"]
    public -. "ids and categories,<br/>copied at build" .-> server["Class server"]
```

- Three tests per challenge are visible. For the hidden ones, the input is scrambled and the answer is replaced with a one-way fingerprint.
- Each build gets a version number. A page left open notices a new version and refreshes itself, but only on the challenge list, where it can't interrupt anyone.

## 12. Key decisions and their trade-offs

| Decision | What we gain | What it costs |
| --- | --- | --- |
| Run C# in the browser | Free hosting, privacy, and no server that runs strangers' code | The first challenge downloads about 7 MB |
| Check answers in the browser | Instant results, without a server | A determined student could cheat, so it suits practice, not grades |
| No UI framework | Little to learn, and small files | We write more of the page code ourselves |
| No student accounts | Almost no personal data | Without a class, progress stays in one browser |
| Class server is optional | Students can practice even if it fails | Progress lives in two places and must be synchronized |
| Handwritten SQL | Every query is visible and easy to explain | Table changes need manual SQL updates |

## 13. Quality, limits and next steps

**Tests:** all 252 JavaScript tests passed on December 31, 2026. The class server has its own tests, which run against a real PostgreSQL database. All 73 passed when they were last reported, on Linux. They were not run again for this summary. A browser check also solves all 100 challenges in Chromium.

**Current limits:**

- The class server is not online. The published site has no server address, so it hides the class pages.
- The project has no automated checks on GitHub. Tests are run by hand.
- The limit on wrong codes is kept in memory. It resets when the server restarts, and wouldn't be shared between several servers.

**Before the class server goes online,** it needs a public address, production settings, and new privacy text on the "For parents and teachers" page. Real classes also need a school's approval.

**Later:** the plan is to add Java, Python, Rust and JavaScript. The `runTests` boundary helps here, because the pages don't depend on C# directly. The code that builds each test program is specific to C#, so each language would need its own.

---

## Appendix A: a suggested order for the talk

| Slide | Message | Use |
| --- | --- | --- |
| 1 | What it is and who it's for | Section 1 |
| 2 | Code runs in the browser, and the server is optional | Diagram in section 2 |
| 3 | What happens when a student presses Run | Diagram in section 4, or a live demo |
| 4 | How the code is organized | Diagram in section 3 |
| 5 | Five tables and no names | Diagram in section 5 |
| 6 | From the student to the teacher and back | Diagrams in sections 7 and 8 |
| 7 | Privacy by design | Table in section 10 |
| 8 | Trade-offs, limits and next steps | Sections 12 and 13 |

**Questions you may get**

- *Can students cheat?* Yes, with effort, because the checking happens in their browser. The site says it is for practice, not grades.
- *Is it safe to run a student's code?* It runs in their own browser's sandbox, and never on our server.
- *Why not use a server to run C#?* It would cost money every month, and running strangers' code safely is hard.
- *What if the class server goes down?* Students keep practicing. Their progress waits in the browser and is sent later.

## Appendix B: class server endpoints

| Method and address | Who | Purpose |
| --- | --- | --- |
| `GET /status` | Anyone | Check that the server is running |
| `GET /progress` | Student code | Get saved progress |
| `PUT /progress` | Student code | Save progress |
| `GET /teacher/sign-in` | Anyone | Go to Google sign-in |
| `GET /teacher` | Anyone | Is the visitor signed in and invited? |
| `POST /teacher/invite` | Signed-in teacher | Enter the invite code |
| `POST /teacher/sign-out` | Anyone | Sign out |
| `GET /teacher/classes` | Signed-in teacher | List their classes |
| `POST /teacher/classes` | Invited teacher | Create a class and get its codes |
| `GET /teacher/classes/{id}` | Class owner | Solved counts for every seat |
| `DELETE /teacher/classes/{id}` | Class owner | Delete the class |
| `PUT /teacher/classes/{id}/delete-date` | Class owner | Change the deletion date |
| `GET /teacher/classes/{id}/seats/{n}` | Class owner | One seat's tries and dates |
| `POST /teacher/classes/{id}/seats/{n}/code` | Class owner | Give the seat a new code |
| `DELETE /teacher/classes/{id}/seats/{n}` | Class owner | Delete the seat |
