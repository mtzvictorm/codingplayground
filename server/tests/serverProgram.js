// Helpers that start the class server for the tests.
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";

const SERVER_PROGRAM = "server/bin/Debug/net10.0/ClassServer.dll";
const RETRY_DELAY_MS = 100;

/** The most time a test waits for the server to start. */
export const START_LIMIT_MS = 20_000;

/** Starts the server and waits until it answers. If it never does, the test reaches its time limit and fails. */
export async function startServer(address, extraArguments = []) {
  const serverProcess = runServerProgram(["--urls", address, ...extraArguments]);

  while (!(await isAnswering(address))) {
    await wait(RETRY_DELAY_MS);
  }
  return serverProcess;
}

/** Stops the server and waits until it has closed. */
export async function stopServer(serverProcess) {
  const hasClosed = waitForExit(serverProcess);
  serverProcess.kill();
  await hasClosed;
}

/** Runs one of the server's commands, such as add-made-up-classes. Returns 0 if it worked. */
export function runServerCommand(command, extraArguments = []) {
  return waitForExit(runServerProgram([command, ...extraArguments]));
}

function runServerProgram(programArguments) {
  return spawn("dotnet", [SERVER_PROGRAM, ...programArguments], {
    stdio: ["ignore", "ignore", "inherit"], // shows errors, but not a line for every request
  });
}

function waitForExit(childProcess) {
  return new Promise((resolve) => {
    childProcess.once("exit", resolve);
  });
}

async function isAnswering(address) {
  try {
    await fetch(address);
    return true;
  } catch {
    return false; // nothing is listening yet
  }
}
