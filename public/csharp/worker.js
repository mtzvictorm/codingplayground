// Runs C# off the main thread. The page kills this worker if a program never finishes.
import { dotnet } from "./runtime/dotnet.js";

let runner;
const ready = (async () => {
  const { getAssemblyExports, getConfig } = await dotnet.withModuleConfig({
    onDownloadResourceProgress: (loaded, total) => postMessage({ type: "progress", loaded, total }),
  }).create();
  runner = (await getAssemblyExports(getConfig().mainAssemblyName)).Runner;
  // The first compile is slow, so do it before the student presses Run.
  runner.Compile('using System; using System.Linq; Console.WriteLine(new[] { 1 }.Sum());');
  runner.Run();
  postMessage({ type: "ready" });
})();
ready.catch((e) => postMessage({ type: "crash", message: String(e) }));

onmessage = async ({ data: { id, code } }) => {
  try {
    await ready;
    const errors = JSON.parse(runner.Compile(code));
    if (errors.length) return postMessage({ type: "result", id, errors, stdOut: "" });
    postMessage({ type: "running", id }); // the page's time limit starts here
    postMessage({ type: "result", id, errors, stdOut: runner.Run() });
  } catch (e) {
    postMessage({ type: "crash", id, message: String(e) });
  }
};
