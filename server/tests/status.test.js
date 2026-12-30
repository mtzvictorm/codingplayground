import { afterAll, beforeAll, expect, test } from "vitest";
import { START_LIMIT_MS, startServer, stopServer } from "./serverProgram.js";

const SERVER_ADDRESS = "http://localhost:5081"; // not 5080, so a server you left running isn't tested by mistake

let serverProcess;

beforeAll(async () => {
  serverProcess = await startServer(SERVER_ADDRESS);
}, START_LIMIT_MS);

afterAll(() => stopServer(serverProcess));

test("the server says it is running, even without a database", async () => {
  const response = await fetch(`${SERVER_ADDRESS}/status`);

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ message: "I'm running" });
});
