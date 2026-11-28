import { NextResponse } from "next/server";
import { rotateReporter } from "@/lib/identity";
import { checkRateLimit } from "@/lib/rate-limit";
import { currentActor } from "@/lib/services/actor";
import { errorMessage } from "@/lib/services/types";

export const dynamic = "force-dynamic";

/** Rotate the pseudonymous reporter cookie. Never echoes the raw token. */
export async function POST(request: Request) {
  try {
    const actor = await currentActor();
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip") ?? null;
    const limit = checkRateLimit({
      route: "api:identity:rotate",
      userId: actor.userId,
      ip,
      max: 5,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: `Too many rotations. Try again in ${limit.retryAfter} seconds.` },
        { status: 429 },
      );
    }

    await rotateReporter();
    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    return NextResponse.json({ ok: false, error: errorMessage(error) }, { status: 500 });
  }
}
