import { NextResponse } from "next/server";
import { currentActor } from "@/lib/services/actor";
import { getIncidentForAdmin, getIncidentForReporter } from "@/lib/services/incident";
import { errorMessage, isServiceError } from "@/lib/services/types";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ reference: string }> };

/** Read one report — its owner, or a moderator/admin. */
export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { reference } = await params;
    const actor = await currentActor();
    const isStaff = actor.role === "ADMIN" || actor.role === "MODERATOR";
    const incident = isStaff
      ? await getIncidentForAdmin(reference)
      : await getIncidentForReporter(reference, actor);

    return NextResponse.json(
      { incident },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    if (isServiceError(error)) {
      const status = error.code === "NOT_FOUND" ? 404 : error.code === "FORBIDDEN" ? 403 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
