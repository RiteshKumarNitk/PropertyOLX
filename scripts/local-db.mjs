// Runs the local demonstration PostgreSQL server from .pg-dev (gitignored).
// Usage: node scripts/local-db.mjs   (keeps running until Ctrl+C)
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import { readEnvFile } from "./env-file.mjs";

const env = readEnvFile(".env.demo");
if (!env) {
  console.error("Missing .env.demo. Run `npm run demo:setup` first.");
  process.exit(1);
}
const port = Number(env.LOCAL_DB_PORT || 54329);
const databaseDir = ".pg-dev/data";
const pg = new EmbeddedPostgres({
  databaseDir, port, user: "nivara", password: env.LOCAL_DB_PASSWORD,
  authMethod: "scram-sha-256", persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"], postgresFlags: ["-h", "127.0.0.1"],
  autoRehydrateSymlinks: true,
});
const fresh = !existsSync(databaseDir + "/PG_VERSION");
if (fresh) await pg.initialise();
await pg.start();
if (fresh) await pg.createDatabase("nivara");
console.log(`Local demo PostgreSQL listening on 127.0.0.1:${port} (data in ${databaseDir}).`);
const stop = async () => { await pg.stop(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 60_000);
