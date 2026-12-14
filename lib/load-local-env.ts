import { config } from "dotenv";

// Variables already present in the process (for example from scripts/with-env.mjs) always win.
// NIVARA_ENV_FILE lets local demo commands load .env.demo instead of .env.local.
const files = process.env.NIVARA_ENV_FILE ? [process.env.NIVARA_ENV_FILE] : [".env.local", ".env"];
config({ path: files, quiet: true });
