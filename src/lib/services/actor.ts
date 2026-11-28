/** Build an explicit actor context from the current request. Server-only. */

import { prisma } from "@/lib/prisma";
import { resolveReporter } from "@/lib/identity";
import { requestIp } from "./audit";
import { ServiceError, type ActorContext } from "./types";

/** Read-only resolution — never creates a reporter identity as a side effect. */
export async function currentActor(): Promise<ActorContext> {
  const [{ identity, user }, ip] = await Promise.all([resolveReporter(), requestIp()]);
  let role: ActorContext["role"] = null;
  if (user?.id) {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    });
    role = dbUser?.role ?? null;
  }
  return {
    identityId: identity?.id ?? null,
    userId: user?.id ?? null,
    role,
    ip,
  };
}

export function requireStaff(actor: ActorContext): ActorContext {
  if (actor.role !== "ADMIN" && actor.role !== "MODERATOR") {
    throw new ServiceError("FORBIDDEN", "Moderator or admin access required.");
  }
  return actor;
}
