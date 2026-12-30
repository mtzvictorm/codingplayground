// Runs C# away from the page. The page stops this worker if a program never finishes.

// The first compile is slow, so this small program runs before the student presses Run.
const WARM_UP_PROGRAM = "using System; using System.Linq; Console.WriteLine(new[] { 1 }.Sum());";

// The parts of the C# library that students can use. Keep this the same as StudentLibrary in runner/CsharpRunner.csproj.
const REFERENCE_NAMES = [
  "System.Runtime",
  "System.Collections",
  "System.Linq",
  "System.Console",
  "System.Text.RegularExpressions",
];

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
  const referencesUrl = new URL("../references/", runtimeUrl);
  const [loadedRunner, references] = await Promise.all([
    startRuntime(runtimeUrl),
    Promise.all(REFERENCE_NAMES.map((name) => downloadReference(new URL(`${name}.dll.packed`, referencesUrl)))),
  ]);
  runner = loadedRunner;
  references.forEach((reference) => runner.AddReference(reference));

  runner.Compile(WARM_UP_PROGRAM);
  runner.Run();
  self.postMessage({ type: "ready" });
}

async function startRuntime(runtimeUrl) {
  const { dotnet } = await import(/* @vite-ignore */ runtimeUrl);
  const runtime = await dotnet.withModuleConfig({ onDownloadResourceProgress: reportProgress }).create();
  const { mainAssemblyName } = runtime.getConfig();
  const assembly = await runtime.getAssemblyExports(mainAssemblyName);
  return assembly.Runner;
}

async function downloadReference(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} couldn't load: ${response.status}`);
  }

  const unpacked = response.body.pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(unpacked).arrayBuffer());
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
