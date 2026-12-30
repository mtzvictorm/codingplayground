// Runs C# away from the page. The page stops this worker if a program never finishes.

// The first compile is slow, so this small program runs before the student presses Run.
const WARM_UP_PROGRAM = "using System; using System.Linq; Console.WriteLine(new[] { 1 }.Sum());";

let runner; // the C# class in runner/Program.cs

self.addEventListener("message", async ({ data: message }) => {
  try {
    if (message.type === "load") {
      await loadRunner(message.runtimeUrl);
    } else {
      runProgram(message);
    }
  } catch (error) {
    self.postMessage({ type: "crash", reason: String(error) });
  }
});

async function loadRunner(runtimeUrl) {
  const { dotnet } = await import(/* @vite-ignore */ runtimeUrl);
  const runtime = await dotnet.withModuleConfig({ onDownloadResourceProgress: reportProgress }).create();
  const { mainAssemblyName } = runtime.getConfig();
  const assembly = await runtime.getAssemblyExports(mainAssemblyName);
  runner = assembly.Runner;

  runner.Compile(WARM_UP_PROGRAM);
  runner.Run();
  self.postMessage({ type: "ready" });
}

function reportProgress(loaded, total) {
  self.postMessage({ type: "progress", loaded, total });
}

function runProgram({ id, source }) {
  const errors = JSON.parse(runner.Compile(source));
  if (errors.length > 0) {
    self.postMessage({ type: "result", id, errors, output: "" });
    return;
  }

  self.postMessage({ type: "running", id }); // the page's time limit starts here
  self.postMessage({ type: "result", id, errors, output: runner.Run() });
}
