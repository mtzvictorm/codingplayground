import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { afterAll, beforeAll, expect, test } from "vitest";

const SERVER_PROGRAM = "server/bin/Debug/net10.0/ClassServer.dll";
const SERVER_ADDRESS = "http://localhost:5081"; // not 5080, so a server you left running isn't tested by mistake
const START_LIMIT_MS = 20_000;
const RETRY_DELAY_MS = 100;

let serverProcess;

beforeAll(async () => {
  serverProcess = spawn("dotnet", [SERVER_PROGRAM, "--urls", SERVER_ADDRESS], {
    stdio: ["ignore", "ignore", "inherit"], // shows errors, but not a line for every request
  });
  await waitForServer();
}, START_LIMIT_MS);

afterAll(() => {
  serverProcess.kill();
});

test("the server says it is running", async () => {
  const response = await fetch(`${SERVER_ADDRESS}/status`);

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ message: "I'm running" });
});

/** Keeps asking until the server answers. If it never does, beforeAll reaches its time limit and the test fails. */
async function waitForServer() {
  while (!(await isServerAnswering())) {
    await wait(RETRY_DELAY_MS);
  }
}

async function isServerAnswering() {
  try {
    await fetch(SERVER_ADDRESS);
    return true;
  } catch {
    return false; // nothing is listening yet
  }
}
