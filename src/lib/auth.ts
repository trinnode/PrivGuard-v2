import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";

const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

export const auth = betterAuth({
  appName: "PrivGuard",
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL,
  trustedOrigins: [baseURL, "http://localhost:3000"],
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    // Enable in production once a transactional email provider is configured;
    // the development console backend cannot deliver verification links.
    requireEmailVerification: process.env.EMAIL_VERIFICATION_REQUIRED === "true",
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 15,
    updateAge: 60 * 5,
  },
});

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "STUDENT" | "RESEARCHER" | "MODERATOR" | "ADMIN";
  institution: string | null;
};
