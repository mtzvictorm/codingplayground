// Runs C# in a Web Worker, so the page never freezes. A worker that gets stuck is replaced.
import workerAddress from "../workers/csharpWorker.js?worker&url";
import { siteVersion } from "./siteUpdate.js";

const RUN_LIMIT_MS = 5000;
const RUNTIME_ADDRESS = "csharp/runtime/dotnet.js";

let worker;
let status; // { name: "loading" | "ready" | "failed" }, plus { loaded, total } while loading
let reportStatus = () => {};
let currentRun; // the program that is running, if there is one
let lastRunId = 0;

/** Calls onChange whenever C# starts loading, becomes ready or fails to load. */
export function watchCsharpStatus(onChange) {
  reportStatus = onChange;
}

/** Loads C# the first time it is needed, or again if the last try failed. */
export function loadCsharp() {
  const isLoadingOrReady = status && status.name !== "failed";
  if (isLoadingOrReady) {
    return;
  }

  startWorker();
}

/** Replaces the worker with a fresh one, for when C# can't be trusted to keep working. */
export function restartCsharp() {
  worker.terminate();
  startWorker();
}

/**
 * Compiles and runs a complete C# program, one at a time.
 * Returns { errors, output }, or { stoppedBy: "timeout" | "crash" } if it didn't finish.
 */
export function runProgram(source) {
  lastRunId += 1;
  const id = lastRunId;

  return new Promise((resolve) => {
    currentRun = { id, resolve };
    worker.postMessage({ type: "run", id, source });
  });
}

function startWorker() {
  setStatus({ name: "loading", loaded: 0, total: 0 });

  const workerUrl = new URL(workerAddress, import.meta.url);
  workerUrl.searchParams.set("v", siteVersion); // so browsers don't mix files from two versions
  worker = new Worker(workerUrl, { type: "module" });
  worker.addEventListener("error", (event) => handleFailure("crash", event.message));
  worker.addEventListener("message", (event) => handleMessage(event.data));

  const runtimeUrl = new URL(RUNTIME_ADDRESS, document.baseURI).href;
  worker.postMessage({ type: "load", runtimeUrl });
}

function handleMessage(message) {
  if (message.type === "progress") {
    setStatus({ name: "loading", loaded: message.loaded, total: message.total });
  } else if (message.type === "ready") {
    setStatus({ name: "ready" });
  } else if (message.type === "crash") {
    handleFailure("crash", message.reason);
  } else if (message.id === currentRun?.id) {
    handleRunMessage(message);
  }
}

function handleRunMessage(message) {
  if (message.type === "running") {
    // The time limit starts now, so loading and compiling don't count.
    currentRun.timer = setTimeout(() => handleFailure("timeout"), RUN_LIMIT_MS);
    return;
  }

  finishRun({ errors: message.errors, output: message.output });
}

function handleFailure(stoppedBy, reason) {
  if (reason) {
    console.warn("C# stopped:", reason);
  }
  if (!currentRun) {
    worker.terminate();
    setStatus({ name: "failed" });
    return;
  }

  finishRun({ stoppedBy });
  restartCsharp();
}

function finishRun(result) {
  const { timer, resolve } = currentRun;
  clearTimeout(timer);
  currentRun = undefined;
  resolve(result);
}

function setStatus(newStatus) {
  status = newStatus;
  reportStatus(newStatus);
}
