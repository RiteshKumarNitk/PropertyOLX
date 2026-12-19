// Removes the fictional demo listings and demo accounts from the database in DATABASE_URL.
// Dry run by default; pass --yes to delete. Real users' listings, enquiries and accounts are never touched.
//   npm run demo:remove            (shows what would be deleted)
//   npm run demo:remove -- --yes   (deletes)
import "../lib/load-local-env";
import { db } from "../lib/db";

const demoEmail = { endsWith: "@nivara-demo.test" };
// Administrator accounts are never removed, even on the demo domain.
const demoUser = { email: demoEmail, role: { not: "ADMIN" } };
const confirmed = process.argv.includes("--yes");

async function main() {
  const host = (() => { try { return new URL(process.env.DATABASE_URL ?? "").hostname; } catch { return "unknown"; } })();
  const accounts = await db.user.findMany({ where: demoUser, select: { id: true, email: true } });
  const listings = await db.property.count({ where: { OR: [{ demo: true }, { owner: demoUser }] } });
  const foreign = await db.property.count({ where: { demo: true, owner: { NOT: { email: demoEmail } } } });
  console.log(`Database: ${host}`);
  console.log(`Demo listings: ${listings}${foreign ? ` (${foreign} owned by non-demo accounts)` : ""}`);
  console.log(`Demo accounts: ${accounts.length} (${accounts.map(a => a.email).join(", ") || "none"})`);
  if (!confirmed) { console.log("Dry run: nothing deleted. Re-run with --yes to delete."); return; }
  const result = await db.$transaction(async tx => {
    // Enquiries, photos, saves and history on these listings are removed with them (cascade).
    const removed = await tx.property.deleteMany({ where: { OR: [{ demo: true }, { owner: demoUser }] } });
    const users = await tx.user.deleteMany({ where: demoUser });
    return { listings: removed.count, users: users.count };
  });
  console.log(`Deleted ${result.listings} demo listings and ${result.users} demo accounts.`);
}
main().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => db.$disconnect());
