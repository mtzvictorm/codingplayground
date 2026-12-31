// Helpers that read and change the test database with psql, PostgreSQL's own command-line program.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const TEST_DATABASE = "class_server_test"; // the tests erase this database, so never use the real one here
const runProgram = promisify(execFile);

/** Tells the server to use the test database. */
export const testDatabaseArguments = [
  "--environment", "Development",
  "--ConnectionStrings:ClassDatabase", `Host=localhost;Database=${TEST_DATABASE};Username=classserver`,
  "--StudentCodeKey", "a-secret-that-only-the-tests-use-123",
  "--Google:ClientId", "", // the tests never use your own Google key
];

/** Runs SQL and returns the answer as text. Throws PostgreSQL's error message if the SQL is refused. */
export async function runSql(sql) {
  const { stdout } = await runProgram("psql", [
    "--host", "localhost",
    "--username", "classserver",
    "--dbname", TEST_DATABASE,
    "--no-psqlrc", // ignores personal settings, so the answer always looks the same
    "--no-password", // fails instead of waiting for someone to type a password
    "--quiet", "--tuples-only", "--no-align",
    "--set", "ON_ERROR_STOP=1",
    "--command", sql,
  ]);
  return stdout.trim();
}

/** Deletes every table, so the next server start begins with an empty database. */
export async function eraseTestDatabase() {
  await runSql("SET client_min_messages = warning; DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
}
