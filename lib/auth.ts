import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { bearer } from "better-auth/plugins";
import { db } from "./db";
import { resetPasswordEmail, sendEmail } from "./email";

const google = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET, prompt: "select_account" as const }
  : undefined;

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true, minPasswordLength: 10,
    resetPasswordTokenExpiresIn: 3600, revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      const mail = resetPasswordEmail(user.name || "there", url);
      await sendEmail(user.email, mail.subject, mail.text, mail.html);
    },
  },
  // Google is optional: set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (an OAuth "Web application" client).
  socialProviders: google ? { google } : {},
  // Google confirms the email address, so a Google sign-in may join an existing account with the same email.
  account: { accountLinking: { enabled: true, trustedProviders: ["google"] } },
  user: { additionalFields: {
    role: { type: "string", defaultValue: "USER", input: false },
    suspended: { type: "boolean", defaultValue: false, input: false },
  } },
  rateLimit: { enabled: true, storage: "database", window: 60, max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 8 }, "/sign-up/email": { window: 60, max: 5 },
      "/sign-in/social": { window: 60, max: 10 }, "/request-password-reset": { window: 60, max: 3 }, "/reset-password": { window: 60, max: 5 },
    },
  },
  plugins: [bearer({ requireSignature: true })],
});

export async function currentUser(headers: Headers) {
  const session = await auth.api.getSession({ headers });
  if (!session) return null;
  const user = await db.user.findUnique({ where: { id: session.user.id } });
  return user?.suspended ? null : user;
}
