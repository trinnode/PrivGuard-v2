"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { resolveReporter, rotateReporter } from "@/lib/identity";
import { checkRateLimit } from "@/lib/rate-limit";
import { currentActor } from "@/lib/services/actor";
import { errorMessage, ServiceError, type ActionResult } from "@/lib/services/types";

type EmptyResult = ActionResult;

function formBoolean(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  if (typeof value !== "string") return false;
  return ["true", "1", "on", "yes"].includes(value.trim().toLowerCase());
}

/**
 * Rotate the pseudonymous cookie. The raw token is never returned or logged.
 * The FormData overload is compatible with `<form action={rotatePseudonym}>`.
 */
export async function rotatePseudonym(): Promise<EmptyResult>;
export async function rotatePseudonym(formData: FormData): Promise<void>;
export async function rotatePseudonym(_formData?: FormData): Promise<EmptyResult | void> {
  void _formData;
  try {
    const actor = await currentActor();
    const limit = checkRateLimit({ route: "identity:rotate", userId: actor.userId, ip: actor.ip, max: 5 });
    if (!limit.allowed) {
      return { ok: false, error: `Too many rotations. Try again in ${limit.retryAfter} seconds.` };
    }
    await rotateReporter();
    revalidatePath("/dashboard");
    // The raw cookie token is deliberately discarded — it is never returned.
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

/** Update Better Auth user privacy fields. Signed-in users only. */
export async function updatePrivacyPreferences(formData: FormData): Promise<EmptyResult> {
  try {
    const actor = await currentActor();
    if (!actor.userId) throw new ServiceError("FORBIDDEN", "Sign in to update privacy preferences.");

    const consentGranted = formBoolean(formData, "consentGranted");
    const anonymizeRequested = formBoolean(formData, "anonymizeRequested");
    const existing = await prisma.user.findUnique({
      where: { id: actor.userId },
      select: { consentDate: true },
    });
    if (!existing) throw new ServiceError("NOT_FOUND", "Account not found.");

    await prisma.user.update({
      where: { id: actor.userId },
      data: {
        consentGranted,
        consentDate: consentGranted ? (existing.consentDate ?? new Date()) : null,
        anonymizeRequested,
      },
    });

    // Keep any linked reporter identity in sync for concealment derivation.
    const resolved = await resolveReporter();
    if (resolved.identity?.userId === actor.userId) {
      await prisma.incident.updateMany({
        where: { reporterId: resolved.identity.id },
        data: { anonymizeRequested },
      });
    }

    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}
