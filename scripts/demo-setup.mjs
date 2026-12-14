// Creates .env.demo (local-only, gitignored) with freshly generated secrets.
// Usage: node scripts/demo-setup.mjs [--port 3000] [--db-port 54329] [--force]
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const file = ".env.demo";
if (existsSync(file) && !args.includes("--force")) {
  console.log(file + " already exists. Pass --force to regenerate its secrets.");
  process.exit(0);
}
const port = option("--port", "3000");
const dbPort = option("--db-port", "54329");
const dbPassword = randomBytes(18).toString("hex");
// Readable but strong: four groups of random hex plus a fixed suffix that satisfies the 10 character minimum.
const demoPassword = "Demo-" + randomBytes(6).toString("hex") + "!";
const url = `postgresql://nivara:${dbPassword}@127.0.0.1:${dbPort}/nivara`;
writeFileSync(file, [
  "# Local demonstration environment. Never commit this file or point it at Neon.",
  "NIVARA_ENV=demo",
  `DATABASE_URL=${url}`,
  `DIRECT_URL=${url}`,
  `LOCAL_DB_PORT=${dbPort}`,
  `LOCAL_DB_PASSWORD=${dbPassword}`,
  `PORT=${port}`,
  `BETTER_AUTH_URL=http://localhost:${port}`,
  `BETTER_AUTH_SECRET=${randomBytes(48).toString("hex")}`,
  "NIVARA_DIST_DIR=.next-demo",
  "SEED_DEMO=true",
  "LOCAL_UPLOADS=true",
  "ADMIN_EMAIL=admin@nivara-demo.test",
  `ADMIN_PASSWORD=${demoPassword}`,
  `DEMO_ACCOUNT_PASSWORD=${demoPassword}`,
  "",
].join("\n"), { mode: 0o600 });
console.log("Created " + file + " for http://localhost:" + port + " with a local database on port " + dbPort + ".");
console.log("Demo sign-in password: run `npm run demo:credentials` to display it.");
