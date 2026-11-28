import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { redactForLog } from "@/lib/agent-court/privacy";
import { runAgentCourt } from "@/lib/agent-court/orchestrator";

const bodySchema = z.object({
  incidentId: z.string().min(1),
});

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: new Headers(await headers()) });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Read privileges from the database — Better Auth's inferred session type
  // does not expose custom user columns and cookie claims may be stale.
  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });
  const role = dbUser?.role;
  if (role !== "ADMIN" && role !== "MODERATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const limit = checkRateLimit({ route: "court:run:api", userId: session.user.id, max: 10 });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many court runs. Try again in ${limit.retryAfter} seconds.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  try {
    const result = await runAgentCourt({
      incidentId: parsed.data.incidentId,
      triggeredById: session.user.id,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    // Never echo internal error text to the client. Log only allowlisted,
    // non-identifying tokens for diagnosis.
    console.error("Agent court run failed", redactForLog(
      error instanceof Error ? { name: error.name } : { name: "UnknownError" },
    ));
    return NextResponse.json({ error: "Agent court failed." }, { status: 500 });
  }
}
