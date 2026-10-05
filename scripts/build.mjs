import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { lstat, mkdir, readFile, readdir, realpath, rmdir, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(root, "dist");
if (output !== join(root, "dist")) throw new Error("Unexpected build target");
const allowedFiles = ["index.html", "privacy.html", "LICENSE.md"];
const allowedDirectories = ["css", "fonts", "images", "scripts/v2"];
const allowedExtensions = new Set([".html", ".css", ".mjs", ".js", ".woff", ".woff2", ".ttf", ".otf", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".ico", ".avif"]);
const excluded = ["scripts/v2/content/professional-data.mjs", "scripts/v2/content/professional.mjs"];

async function collect(directory, result = []) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = join(directory, entry.name);
    const local = relative(root, absolute).replace(/\\/g, "/");
    if (entry.isSymbolicLink()) throw new Error(`Symlink is not an allowed public asset: ${local}`);
    if (entry.name.startsWith(".") || excluded.includes(local)) continue;
    if (entry.isDirectory()) await collect(absolute, result);
    else if (allowedExtensions.has(entry.name.slice(entry.name.lastIndexOf(".")).toLowerCase())) result.push(local);
  }
  return result;
}

const files = [...allowedFiles];
for (const directory of allowedDirectories) files.push(...await collect(join(root, directory)));
await mkdir(output, { recursive: true });
if ((await lstat(output)).isSymbolicLink()) throw new Error("The build output must be a real workspace directory");
const canonicalOutput = await realpath(output);
const canonicalRoot = await realpath(root);
if (canonicalOutput !== join(canonicalRoot, "dist")) throw new Error("The resolved build output is outside the intended dist directory");
const wantedFiles = new Set([...files, "build-info.json", "_headers"]);
const wantedDirectories = new Set();
for (const local of wantedFiles) {
  let directory = dirname(local).replace(/\\/g, "/");
  while (directory !== ".") { wantedDirectories.add(directory); directory = dirname(directory).replace(/\\/g, "/"); }
}

function outside(relativePath) {
  return relativePath === ".." || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath);
}

function checkedOutputPath(local) {
  const target = resolve(output, local);
  const inside = relative(output, target);
  if (!inside || outside(inside) || resolve(output, inside) !== target) throw new Error(`Invalid output target: ${local}`);
  return target;
}

async function prune(directory = output) {
  const actualDirectory = await realpath(directory);
  const inside = relative(canonicalOutput, actualDirectory);
  if (outside(inside) || resolve(canonicalOutput, inside) !== actualDirectory) throw new Error("Refusing to prune outside dist");
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const local = relative(output, join(directory, entry.name)).replace(/\\/g, "/");
    const target = checkedOutputPath(local);
    if (entry.isSymbolicLink()) throw new Error(`Refusing a symlink in public build output: ${local}`);
    if (entry.isDirectory()) {
      await prune(target);
      if (!wantedDirectories.has(local) && (await readdir(target)).length === 0) {
        try { await rmdir(target); } catch (error) {
          // Windows dev watchers can retain an empty directory handle. Its contents are already gone.
          if (error.code !== "EBUSY" || (await readdir(target)).length !== 0) throw error;
        }
      }
    } else if (!wantedFiles.has(local)) {
      await unlink(target);
    }
  }
}

async function syncFile(target, bytes) {
  const content = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  try { if ((await readFile(target)).equals(content)) return; } catch (error) { if (error.code !== "ENOENT") throw error; }
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content);
}

await prune();
const assetHash = createHash("sha256");
const inlineScriptHashes = new Set();
for (const local of files.sort()) {
  const source = join(root, local);
  if (!(await stat(source)).isFile() || !(await realpath(source)).startsWith(`${root}\\`) && !(await realpath(source)).startsWith(`${root}/`)) throw new Error(`Invalid public asset: ${local}`);
  const target = checkedOutputPath(local);
  const bytes = await readFile(source);
  await syncFile(target, bytes);
  assetHash.update(local).update("\0").update(bytes).update("\0");
  if (local.endsWith(".html")) {
    for (const match of bytes.toString("utf8").matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (!/\bsrc\s*=/i.test(match[1]) && match[2].trim()) inlineScriptHashes.add(`'sha256-${createHash("sha256").update(match[2]).digest("base64")}'`);
    }
  }
}
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
const dirty = Boolean(execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" }).trim());
const buildInfo = { commit, dirty, assetDigest: assetHash.digest("hex") };
await syncFile(checkedOutputPath("build-info.json"), `${JSON.stringify(buildInfo, null, 2)}\n`);
await syncFile(join(root, "worker/generated-build.mjs"), `// Generated by scripts/build.mjs; excluded from Git.\nexport const BUILD_INFO = Object.freeze(${JSON.stringify(buildInfo)});\n`);
await syncFile(checkedOutputPath("_headers"), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: default-src 'self'; script-src 'self' ${[...inlineScriptHashes].join(" ")}; style-src 'self' 'unsafe-inline'; img-src 'self' https://avatars.githubusercontent.com https://i.scdn.co data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'\n\n/\n  Cache-Control: no-cache\n\n/index.html\n  Cache-Control: no-cache\n\n/build-info.json\n  Cache-Control: no-store\n`);
console.log(`Built ${files.length} public assets. Commit ${commit}. Dirty: ${dirty}.`);
