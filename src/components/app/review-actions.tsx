import { revalidatePath } from "next/cache";
import type { ConcealmentStatus, EventVisibility, IncidentStatus, ModerationStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { redactText } from "@/lib/export";
import { redactionContextForIncident } from "@/lib/services/incident";
import { requireViewer } from "@/components/app/access";
import {
  addFlag,
  addNote,
  assignIncident,
  resolveFlag,
  setConcealment,
  setStatus,
} from "@/app/actions/moderation";
import { requestCourtRun as requestCourtRunFromCourt } from "@/app/actions/court";
import { requestConcealmentAction } from "@/app/actions/incidents";
import { flagOptions } from "@/components/app/filter-options";
import { SubmitButton } from "@/components/app/submit-button";

/**
 * All moderation/court mutations live in server actions owned by another
 * agent. We send both the stable id and the human reference so either can be
 * used to locate the record, plus small aliases for the decision value.
 */
function HiddenIncident({ incidentId, referenceCode }: { incidentId: string; referenceCode: string }) {
  return (
    <>
      <input type="hidden" name="incidentId" value={incidentId} />
      <input type="hidden" name="referenceCode" value={referenceCode} />
      <input type="hidden" name="reference" value={referenceCode} />
    </>
  );
}

/** Reporters request protection; staff alone grant, deny or revoke it. */
async function requestConcealmentFormAction(formData: FormData): Promise<void> {
  "use server";
  await requestConcealmentAction(formData);
}

export function RequestConcealmentForm({
  incidentId,
  referenceCode,
}: {
  incidentId: string;
  referenceCode: string;
}) {
  return (
    <form action={requestConcealmentFormAction} className="inline-flex">
      <HiddenIncident incidentId={incidentId} referenceCode={referenceCode} />
      <SubmitButton variant="secondary">Request concealment</SubmitButton>
    </form>
  );
}

export function ConcealmentDecisionForm({
  incidentId,
  referenceCode,
  decision,
  label,
}: {
  incidentId: string;
  referenceCode: string;
  decision: Extract<ConcealmentStatus, "GRANTED" | "DENIED" | "REVOKED" | "REQUESTED">;
  label: string;
}) {
  return (
    <form action={setConcealment} className="inline-flex">
      <HiddenIncident incidentId={incidentId} referenceCode={referenceCode} />
      <input type="hidden" name="concealmentStatus" value={decision} />
      <input type="hidden" name="status" value={decision} />
      <input type="hidden" name="value" value={decision} />
      <SubmitButton variant={decision === "GRANTED" ? "primary" : "secondary"}>{label}</SubmitButton>
    </form>
  );
}

export function StatusForm({
  incidentId,
  referenceCode,
  current,
  options,
}: {
  incidentId: string;
  referenceCode: string;
  current: IncidentStatus;
  options: { value: string; label: string }[];
}) {
  return (
    <form action={setStatus} className="flex flex-wrap items-center gap-2">
      <HiddenIncident incidentId={incidentId} referenceCode={referenceCode} />
      <label className="sr-only" htmlFor={`status-${incidentId}`}>
        Incident status
      </label>
      <select className="input max-w-44 font-mono text-[13px]" id={`status-${incidentId}`} name="status" defaultValue={current}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <SubmitButton variant="secondary">Update</SubmitButton>
    </form>
  );
}

export function ModerationForm({
  incidentId,
  referenceCode,
  current,
  options,
}: {
  incidentId: string;
  referenceCode: string;
  current: ModerationStatus;
  options: { value: string; label: string }[];
}) {
  return (
    <form action={setStatus} className="flex flex-wrap items-center gap-2">
      <HiddenIncident incidentId={incidentId} referenceCode={referenceCode} />
      <input type="hidden" name="field" value="moderationStatus" />
      <label className="sr-only" htmlFor={`moderation-${incidentId}`}>
        Moderation status
      </label>
      <select
        className="input max-w-48 font-mono text-[13px]"
        id={`moderation-${incidentId}`}
        name="moderationStatus"
        defaultValue={current}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <SubmitButton variant="secondary">Set</SubmitButton>
    </form>
  );
}

export function AssignmentForm({
  incidentId,
  referenceCode,
  current,
  reviewers,
}: {
  incidentId: string;
  referenceCode: string;
  current: string | null;
  reviewers: { id: string; name: string }[];
}) {
  return (
    <form action={assignIncident} className="flex flex-wrap items-center gap-2">
      <HiddenIncident incidentId={incidentId} referenceCode={referenceCode} />
      <label className="sr-only" htmlFor={`assignee-${incidentId}`}>
        Assignee
      </label>
      <select className="input max-w-48 font-mono text-[13px]" id={`assignee-${incidentId}`} name="assigneeId" defaultValue={current ?? ""}>
        <option value="none">Unassigned</option>
        {reviewers.map((reviewer) => (
          <option key={reviewer.id} value={reviewer.id}>
            {reviewer.name}
          </option>
        ))}
      </select>
      <SubmitButton variant="secondary">Assign</SubmitButton>
    </form>
  );
}

/** Reporter notes are intentionally separate from the staff-only note action. */
async function addReporterNote(formData: FormData): Promise<void> {
  "use server";
  const viewer = await requireViewer();
  const reference = String(formData.get("reference") ?? formData.get("referenceCode") ?? "");
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  if (!reference || !body) return;

  const incident = await prisma.incident.findUnique({
    where: { referenceCode: reference },
    select: { id: true, reporterId: true, accountOwnerId: true },
  });
  if (!incident) return;

  const ownedByIdentity = Boolean(viewer.identityId && incident.reporterId === viewer.identityId);
  const ownedByAccount = Boolean(viewer.id && incident.accountOwnerId === viewer.id);
  if (!ownedByIdentity && !ownedByAccount) return;

  // A reporter may still paste an email or name into a note. Under an active
  // concealment decision that identifier must never reach a reviewer.
  const context = await redactionContextForIncident(incident.id);
  const redactedBody = redactText(body, context);

  await prisma.$transaction([
    prisma.incidentNote.create({
      data: {
        incidentId: incident.id,
        body: redactedBody,
        isRedacted: redactedBody !== body,
        visibility: "REPORTER_VISIBLE",
        authorReporterId: viewer.identityId,
        authorUserId: viewer.identityId ? null : viewer.id,
      },
    }),
    prisma.incidentEvent.create({
      data: {
        incidentId: incident.id,
        eventType: "NOTE_ADDED",
        visibility: "REPORTER_VISIBLE",
        actorReporterId: viewer.identityId,
        actorUserId: viewer.identityId ? null : viewer.id,
      },
    }),
  ]);
  revalidatePath(`/incidents/${reference}`);
}

export function ReporterNoteForm({
  incidentId,
  referenceCode,
}: {
  incidentId: string;
  referenceCode: string;
}) {
  return (
    <form action={addReporterNote} className="space-y-2">
      <HiddenIncident incidentId={incidentId} referenceCode={referenceCode} />
      <label className="label" htmlFor={`reporter-note-${incidentId}`}>
        Add a note to your report
      </label>
      <textarea
        id={`reporter-note-${incidentId}`}
        className="input min-h-24 resize-y font-mono text-[13px]"
        name="body"
        placeholder="Add context or a correction. Please do not include passwords or sensitive identifiers."
        required
        maxLength={4000}
      />
      <SubmitButton variant="secondary" pendingLabel="Adding…">
        Add note
      </SubmitButton>
    </form>
  );
}

export function AddNoteForm({
  incidentId,
  referenceCode,
  visibility = "REPORTER_VISIBLE",
  label = "Add note",
}: {
  incidentId: string;
  referenceCode: string;
  visibility?: EventVisibility;
  label?: string;
}) {
  return (
    <form action={addNote} className="space-y-2">
      <HiddenIncident incidentId={incidentId} referenceCode={referenceCode} />
      <input type="hidden" name="visibility" value={visibility} />
      <label className="label" htmlFor={`note-${incidentId}`}>
        {label}
      </label>
      <textarea
        id={`note-${incidentId}`}
        className="input min-h-24 resize-y font-mono text-[13px]"
        name="body"
        placeholder="Add context for the case record. Do not include passwords or sensitive identifiers."
        required
        maxLength={4000}
      />
      <SubmitButton variant="secondary" pendingLabel="Adding…">
        {label}
      </SubmitButton>
    </form>
  );
}

export function AddFlagForm({ incidentId, referenceCode }: { incidentId: string; referenceCode: string }) {
  return (
    <form action={addFlag} className="flex flex-wrap items-end gap-2">
      <HiddenIncident incidentId={incidentId} referenceCode={referenceCode} />
      <label className="block">
        <span className="label">Flag type</span>
        <select className="input max-w-48 font-mono text-[13px]" name="flagType" required>
          {flagOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-48 flex-1">
        <span className="label">Reason (optional)</span>
        <input className="input font-mono text-[13px]" name="reason" maxLength={500} placeholder="Why is this flagged?" />
      </label>
      <SubmitButton variant="secondary">Add flag</SubmitButton>
    </form>
  );
}

export function ResolveFlagForm({
  flagId,
  incidentId,
  referenceCode,
}: {
  flagId: string;
  incidentId: string;
  referenceCode: string;
}) {
  return (
    <form action={resolveFlag} className="flex flex-wrap items-center gap-2">
      <HiddenIncident incidentId={incidentId} referenceCode={referenceCode} />
      <input type="hidden" name="flagId" value={flagId} />
      <label className="sr-only" htmlFor={`resolution-${flagId}`}>
        Resolution notes
      </label>
      <input
        id={`resolution-${flagId}`}
        className="input max-w-64 font-mono text-[13px]"
        name="resolutionNotes"
        placeholder="Resolution notes"
        maxLength={500}
      />
      <SubmitButton variant="quiet">Resolve</SubmitButton>
    </form>
  );
}

export function RequestCourtRunForm({
  incidentId,
  referenceCode,
}: {
  incidentId: string;
  referenceCode: string;
}) {
  return (
    <form action={requestCourtRunFromCourt}>
      <HiddenIncident incidentId={incidentId} referenceCode={referenceCode} />
      <SubmitButton variant="secondary">Request agent review</SubmitButton>
    </form>
  );
}

export function HumanReviewForm({
  runId,
  incidentId,
  referenceCode,
  current,
}: {
  runId: string;
  incidentId: string | null;
  referenceCode: string;
  current: string;
}) {
  return (
    <form action={addNote} className="space-y-3">
      <input type="hidden" name="runId" value={runId} />
      {incidentId ? <input type="hidden" name="incidentId" value={incidentId} /> : null}
      <input type="hidden" name="referenceCode" value={referenceCode} />
      <input type="hidden" name="reference" value={referenceCode} />
      <input type="hidden" name="visibility" value="INTERNAL" />
      <div>
        <label className="label" htmlFor={`review-${runId}`}>
          Human decision
        </label>
        <select className="input font-mono text-[13px]" id={`review-${runId}`} name="humanReview" defaultValue={current}>
          <option value="PENDING">Pending review</option>
          <option value="APPROVED">Approve advisory recommendation</option>
          <option value="REJECTED">Reject advisory recommendation</option>
          <option value="OVERRIDDEN">Override with own decision</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`review-notes-${runId}`}>
          Review notes / rationale
        </label>
        <textarea
          id={`review-notes-${runId}`}
          name="body"
          className="input min-h-24 resize-y font-mono text-[13px]"
          maxLength={4000}
          placeholder="Record why you accepted or overrode the advisory output."
          required
        />
      </div>
      <SubmitButton pendingLabel="Recording…">Record human review</SubmitButton>
    </form>
  );
}
