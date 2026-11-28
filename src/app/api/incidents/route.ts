import { NextResponse } from "next/server";
import { currentActor } from "@/lib/services/actor";
import { listReporterIncidents } from "@/lib/services/incident";
import { errorMessage } from "@/lib/services/types";

export const dynamic = "force-dynamic";

/** List only the current pseudonymous identity's / account's reports. */
export async function GET() {
  try {
    const actor = await currentActor();
    const incidents = await listReporterIncidents(actor);
    return NextResponse.json(
      { incidents },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
