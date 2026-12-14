// Prints the local-only demo sign-in details from .env.demo. Never share these outside the demo machine.
import { readEnvFile } from "./env-file.mjs";
const env = readEnvFile(".env.demo");
if (!env) { console.error("Missing .env.demo. Run `npm run demo:setup` first."); process.exit(1); }
const site = env.BETTER_AUTH_URL || "http://localhost:3000";
console.log("Local demo site: " + site + "\n");
for (const [role, email] of [["Administrator", env.ADMIN_EMAIL], ["Customer", "customer@nivara-demo.test"], ["Property owner", "owner@nivara-demo.test"], ["Broker", "broker@nivara-demo.test"]]) {
  console.log(role.padEnd(16) + email);
}
console.log("\nPassword (all demo accounts): " + env.DEMO_ACCOUNT_PASSWORD);
