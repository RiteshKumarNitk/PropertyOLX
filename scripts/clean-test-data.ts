// Removes accounts and listings left behind by interrupted local test runs (local demo database only).
// Usage: node scripts/with-env.mjs .env.demo -- tsx scripts/clean-test-data.ts
import "../lib/load-local-env";
import { db } from "../lib/db";
import { isLocalDatabase } from "./env-file.mjs";

if (!isLocalDatabase(process.env.DATABASE_URL)) throw new Error("Refusing to clean a non-local database");
const users = await db.user.findMany({ where: { email: { endsWith: "@example.test" } }, select: { id: true, email: true } });
const listings = await db.property.deleteMany({ where: { title: { startsWith: "E2E Test" } } });
for (const user of users) {
  await db.$transaction(async tx => {
    await tx.$executeRaw`UPDATE "Enquiry" SET "userId" = NULL, "name" = 'Deleted user', "phone" = '', "message" = '', "day" = 'deleted:' || "id" WHERE "userId" = ${user.id}`;
    await tx.contactEvent.deleteMany({ where: { actorId: user.id } });
    await tx.property.deleteMany({ where: { ownerId: user.id } });
    await tx.user.delete({ where: { id: user.id } });
  });
}
console.log(`Removed ${users.length} test accounts and ${listings.count} test listings.`);
await db.$disconnect();
