import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Prisma } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveReporter } from "@/lib/identity";

/**
 * Shared viewer projection. Better Auth owns the session; the reporter cookie
 * owns the pseudonymous identity. Both are resolved once per request here.
 */
export type Viewer = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  isAdmin: boolean;
  isStaff: boolean;
  identityId: string | null;
  hasReporterIdentity: boolean;
};

export type ViewerNav = Pick<Viewer, "name" | "email" | "role" | "isAdmin" | "isStaff">;

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export async function getViewer(): Promise<Viewer | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;

  const { identity } = await resolveReporter();
  // Better Auth's inferred session type does not expose custom user columns,
  // so privileges are always read from the database, never from the cookie.
  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });
  const role = dbUser?.role ?? null;
  const isAdmin = role === "ADMIN";

  return {
    id: text(session.user.id) ?? "",
    name: text(session.user.name) ?? "Reporter",
    email: text(session.user.email) ?? "",
    role,
    isAdmin,
    isStaff: isAdmin || role === "MODERATOR",
    identityId: identity?.id ?? null,
    hasReporterIdentity: Boolean(identity),
  };
}

export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  return viewer;
}

export async function requireStaff(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.isStaff) redirect("/dashboard");
  return viewer;
}

/**
 * Reporter ownership: the pseudonymous reporter identity OR the linked
 * account. Admins deliberately see the full platform scope.
 */
export function scopeFor(viewer: Viewer): Prisma.IncidentWhereInput {
  if (viewer.isAdmin) return {};
  const clauses: Prisma.IncidentWhereInput[] = [];
  if (viewer.identityId) clauses.push({ reporterId: viewer.identityId });
  if (viewer.id) clauses.push({ accountOwnerId: viewer.id });
  return clauses.length > 0 ? { OR: clauses } : { id: "__no_reporter_identity__" };
}

export function navFor(viewer: Viewer): ViewerNav {
  return {
    name: viewer.name,
    email: viewer.email,
    role: viewer.role,
    isAdmin: viewer.isAdmin,
    isStaff: viewer.isStaff,
  };
}
