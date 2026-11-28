import "server-only";
import { cookies } from "next/headers";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getServerEnv, isProduction } from "@/lib/env";
import { hmac, randomToken, shortAlias, safeEqual } from "@/lib/crypto";
import type { ReporterIdentity } from "@/generated/prisma/client";

export const REPORTER_COOKIE = "pg_reporter";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function isValidToken(value: string | undefined): value is string {
  return !!value && /^[A-Za-z0-9_-]{43,64}$/.test(value);
}

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

function tokenFingerprint(rawToken: string): string {
  return hmac(getServerEnv().IDENTITY_SECRET, rawToken);
}

/**
 * Read-only resolution used in server components.
 * Never writes cookies — mutation happens in server actions and route handlers.
 */
type SessionUser = NonNullable<Awaited<ReturnType<typeof getSession>>>["user"];

export async function resolveReporter(): Promise<{
  identity: ReporterIdentity | null;
  user: SessionUser | null;
  isAnonymous: boolean;
}> {
  const session = await getSession();
  const user = session?.user ?? null;
  const cookieStore = await cookies();
  const raw = cookieStore.get(REPORTER_COOKIE)?.value;

  if (user) {
    const linked = await prisma.reporterIdentity.findUnique({ where: { userId: user.id } });
    if (linked) return { identity: linked, user, isAnonymous: false };
  }

  if (isValidToken(raw)) {
    const identity = await prisma.reporterIdentity.findUnique({
      where: { tokenHash: tokenFingerprint(raw) },
    });
    if (identity && !identity.retiredAt) return { identity, user, isAnonymous: !user };
  }

  return { identity: null, user, isAnonymous: !user };
}

/**
 * Mutating resolution. Creates a pseudonymous identity and, for anonymous
 * reporters, issues a long-lived HttpOnly cookie. Raw tokens are never stored.
 */
export async function ensureReporter(): Promise<{
  identity: ReporterIdentity;
  isNew: boolean;
  claimed: boolean;
  /** Raw token is returned only to the request that will show it to its owner. */
  reporterToken?: string;
}> {
  const session = await getSession();
  const user = session?.user ?? null;
  const cookieStore = await cookies();
  const existingToken = cookieStore.get(REPORTER_COOKIE)?.value;

  if (user) {
    const linked = await prisma.reporterIdentity.findUnique({ where: { userId: user.id } });
    if (linked) {
      await prisma.reporterIdentity.update({
        where: { id: linked.id },
        data: { lastSeenAt: new Date() },
      });
      return {
        identity: linked,
        isNew: false,
        claimed: false,
        reporterToken: isValidToken(existingToken) ? existingToken : undefined,
      };
    }

    // Claim a pre-existing anonymous identity so reports survive sign-up.
    if (isValidToken(existingToken)) {
      const anon = await prisma.reporterIdentity.findUnique({
        where: { tokenHash: tokenFingerprint(existingToken) },
      });
      if (anon && !anon.userId && !anon.retiredAt) {
        const claimedIdentity = await prisma.reporterIdentity.update({
          where: { id: anon.id },
          data: {
            userId: user.id,
            kind: "AUTHENTICATED",
            consentForLinkage: true,
            lastSeenAt: new Date(),
          },
        });
        return {
          identity: claimedIdentity,
          isNew: false,
          claimed: true,
          reporterToken: existingToken,
        };
      }
    }

    const created = await prisma.reporterIdentity.create({
      data: {
        alias: shortAlias("USR"),
        kind: "AUTHENTICATED",
        userId: user.id,
        consentForLinkage: true,
      },
    });
    return { identity: created, isNew: true, claimed: false };
  }

  if (isValidToken(existingToken)) {
    const hash = tokenFingerprint(existingToken);
    const found = await prisma.reporterIdentity.findUnique({ where: { tokenHash: hash } });
    if (found && !found.retiredAt) {
      await prisma.reporterIdentity.update({
        where: { id: found.id },
        data: { lastSeenAt: new Date() },
      });
      return {
        identity: found,
        isNew: false,
        claimed: false,
        reporterToken: existingToken,
      };
    }
  }

  const token = randomToken();
  const created = await prisma.reporterIdentity.create({
    data: {
      alias: shortAlias("ANON"),
      kind: "ANONYMOUS",
      tokenHash: tokenFingerprint(token),
    },
  });
  cookieStore.set({
    name: REPORTER_COOKIE,
    value: token,
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
  return { identity: created, isNew: true, claimed: false, reporterToken: token };
}

/** Read the raw reporter token server-side for an owner-only receipt view. */
export async function getReporterToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(REPORTER_COOKIE)?.value;
  return isValidToken(token) ? token : null;
}

/** Rotate an anonymous pseudonym (right to erasure / privacy refresh). */
export async function rotateReporter(): Promise<ReporterIdentity> {
  const { identity } = await resolveReporter();
  if (!identity) return (await ensureReporter()).identity;
  const token = randomToken();
  const rotated = await prisma.reporterIdentity.create({
    data: {
      alias: shortAlias("ANON"),
      kind: "ANONYMOUS",
      tokenHash: tokenFingerprint(token),
    },
  });
  await prisma.reporterIdentity.update({
    where: { id: identity.id },
    data: { retiredAt: new Date(), rotatedAt: new Date(), tokenHash: null },
  });
  const cookieStore = await cookies();
  cookieStore.set({
    name: REPORTER_COOKIE,
    value: token,
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
  return rotated;
}

export function verifierEquals(a: string | undefined, b: string): boolean {
  return !!a && safeEqual(a, b);
}
