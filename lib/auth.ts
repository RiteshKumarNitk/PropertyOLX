import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { bearer } from "better-auth/plugins";
import { db } from "./db";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: { enabled: true, minPasswordLength: 10 },
  user: { additionalFields: {
    role: { type: "string", defaultValue: "USER", input: false },
    suspended: { type: "boolean", defaultValue: false, input: false },
  } },
  rateLimit: { enabled: true, storage: "database", window: 60, max: 100,
    customRules: { "/sign-in/email": { window: 60, max: 8 }, "/sign-up/email": { window: 60, max: 5 } },
  },
  plugins: [bearer({ requireSignature: true })],
});

export async function currentUser(headers: Headers) {
  const session = await auth.api.getSession({ headers });
  if (!session) return null;
  const user = await db.user.findUnique({ where: { id: session.user.id } });
  return user?.suspended ? null : user;
}
