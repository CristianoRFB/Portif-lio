import { execFileSync } from "node:child_process";
import { readdir } from "node:fs/promises";
import { join } from "node:path";

async function check(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const local = join(directory, entry.name);
    if (entry.isDirectory()) await check(local);
    else if (/\.(mjs|js)$/.test(entry.name)) execFileSync(process.execPath, ["--check", local], { stdio: "inherit" });
  }
}
for (const directory of ["scripts/v2", "worker", "tests"]) await check(directory);
console.log("Module syntax checks passed.");
