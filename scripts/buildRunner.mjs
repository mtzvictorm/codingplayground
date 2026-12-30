// Builds the .NET project in runner/ and puts the files that browsers need in public/csharp/.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const BUILD_FOLDER = "build/csharp";
const RUNTIME_FOLDER = "public/csharp/runtime";
const REFERENCES_FOLDER = "public/csharp/references";

rmSync(BUILD_FOLDER, { recursive: true, force: true });
execFileSync("dotnet", ["publish", "runner", "-c", "Release", "-o", BUILD_FOLDER], { stdio: "inherit" });
copyRuntime();
compressReferences();

function copyRuntime() {
  rmSync(RUNTIME_FOLDER, { recursive: true, force: true });
  cpSync(`${BUILD_FOLDER}/wwwroot/_framework`, RUNTIME_FOLDER, { recursive: true });
}

// GitHub Pages may not compress .dll files, so compress them here. The worker unpacks them.
// They don't end in .gz, because some servers make browsers unpack those files a second time.
function compressReferences() {
  rmSync(REFERENCES_FOLDER, { recursive: true, force: true });
  mkdirSync(REFERENCES_FOLDER, { recursive: true });
  for (const fileName of readdirSync(`${BUILD_FOLDER}/references`)) {
    const contents = readFileSync(`${BUILD_FOLDER}/references/${fileName}`);
    writeFileSync(`${REFERENCES_FOLDER}/${fileName}.packed`, gzipSync(contents, { level: 9 }));
  }
}
