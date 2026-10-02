import { execFileSync } from "node:child_process";
import { BUILD_INFO } from "../worker/generated-build.mjs";

const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const status = execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim();
if (status || BUILD_INFO.dirty || BUILD_INFO.commit !== commit || !/^[a-f0-9]{64}$/.test(BUILD_INFO.assetDigest ?? "")) {
  throw new Error("Deployment requires a clean committed checkout and a build stamped with that exact commit. Commit the intended changes, then rebuild.");
}
console.log(`Deployment source verified: ${commit}`);
