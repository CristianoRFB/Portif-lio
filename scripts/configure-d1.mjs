import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const argumentsMap = new Map();
for (let index = 2; index < process.argv.length; index += 2) argumentsMap.set(process.argv[index], process.argv[index + 1]);
const databaseId = argumentsMap.get("--database-id");
const databaseName = argumentsMap.get("--database-name");
if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(databaseId ?? "") || !/^[A-Za-z0-9_-]{1,64}$/.test(databaseName ?? "")) {
  throw new Error("Supply the actual provisioned D1 --database-id and --database-name. No database is created by this script.");
}
const configPath = resolve(dirname(fileURLToPath(import.meta.url)), "../wrangler.jsonc");
const config = JSON.parse(await readFile(configPath, "utf8"));
config.d1_databases = [{ binding: "DB", database_id: databaseId, database_name: databaseName, migrations_dir: "worker/migrations" }];
await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`);
console.log("Configured the actual D1 binding. Contact and counter remain controlled by their existing flags.");
