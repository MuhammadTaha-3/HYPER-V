import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";

const srcDirectory = join(process.cwd(), "src");

function findJavaScriptFiles(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory()
      ? findJavaScriptFiles(path)
      : entry.endsWith(".js")
        ? [path]
        : [];
  });
}

for (const file of findJavaScriptFiles(srcDirectory)) {
  const result = spawnSync(process.execPath, ["--check", file], {
    stdio: "inherit",
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log("Backend build passed: all source JavaScript files passed syntax checks.");
