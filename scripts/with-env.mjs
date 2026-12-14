// Runs a command with the variables from an env file layered over the current environment.
// Usage: node scripts/with-env.mjs .env.demo -- npx prisma migrate deploy
import { spawn } from "node:child_process";
import { isLocalDatabase, readEnvFile } from "./env-file.mjs";

const [file, separator, ...command] = process.argv.slice(2);
if (!file || separator !== "--" || !command.length) {
  console.error("Usage: node scripts/with-env.mjs <env-file> -- <command...>");
  process.exit(2);
}
const values = readEnvFile(file);
if (!values) {
  console.error("Missing " + file + ". Run `npm run demo:setup` first.");
  process.exit(1);
}
if (values.NIVARA_ENV === "demo" && !isLocalDatabase(values.DATABASE_URL)) {
  console.error("Refusing to run: the demo environment must use a local database.");
  process.exit(1);
}
// On Windows npm binaries are .cmd shims, so run through the shell as one command string.
const windows = process.platform === "win32";
const child = spawn(windows ? command.map(a => /\s/.test(a) ? JSON.stringify(a) : a).join(" ") : command[0], windows ? [] : command.slice(1), {
  stdio: "inherit", shell: windows,
  // Next.js also reads .env.local; pin connection variables so production values never reach a demo process.
  env: { ...process.env, ...values, NIVARA_ENV_FILE: file,
    ...(values.NIVARA_ENV === "demo" ? { DATABASE_URL_UNPOOLED: values.DATABASE_URL, NEON_BRANCH: "", NEON_BRANCH_ID: "" } : {}) },
});
child.on("exit", code => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
