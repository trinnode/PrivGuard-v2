import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, Fingerprint, LockKeyhole, RotateCcw } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { resolveReporter } from "@/lib/identity";
import { rotatePseudonym, updatePrivacyPreferences } from "@/app/actions/identity";
import { requireViewer } from "@/components/app/access";
import { SubmitButton } from "@/components/app/submit-button";
import { Card, DataRow, PageHeader, ToneBadge } from "@/components/app/ui";
import { formatDate } from "@/components/app/format";

export const metadata = { title: "Privacy settings" };

async function updateConsent(formData: FormData): Promise<void> {
  "use server";
  const viewer = await requireViewer();
  const field = String(formData.get("field") ?? "");
  const enabled = String(formData.get("value") ?? "") === "true";

  if (field === "identityLinkage") {
    if (viewer.identityId) {
      await prisma.reporterIdentity.update({
        where: { id: viewer.identityId },
        data: { consentForLinkage: enabled },
      });
    }
  } else {
    const result = await updatePrivacyPreferences(formData);
    if (!result.ok) throw new Error(result.error);
  }
  revalidatePath("/settings/privacy");
}

async function rotateAction(): Promise<void> {
  "use server";
  const result = await rotatePseudonym();
  if (!result.ok) throw new Error(result.error);
  redirect("/settings/privacy?rotated=1");
}

function ConsentRow({
  title,
  description,
  field,
  enabled,
  hidden = {},
}: {
  title: string;
  description: string;
  field: string;
  enabled: boolean;
  hidden?: Record<string, string>;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line py-4 last:border-0">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-ink">{title}</p>
          <ToneBadge tone={enabled ? "success" : "neutral"}>{enabled ? "Enabled" : "Off"}</ToneBadge>
        </div>
        <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">{description}</p>
      </div>
      <form action={updateConsent}>
        <input type="hidden" name="field" value={field} />
        <input type="hidden" name="value" value={enabled ? "false" : "true"} />
        {Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <SubmitButton variant="secondary">{enabled ? "Disable" : "Enable"}</SubmitButton>
      </form>
    </div>
  );
}

export default async function PrivacySettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await requireViewer();
  const { identity } = await resolveReporter();
  const params = await searchParams;
  const rotated = Array.isArray(params.rotated) ? params.rotated[0] === "1" : params.rotated === "1";

  const account = await prisma.user.findUnique({
    where: { id: viewer.id },
    select: { consentGranted: true, anonymizeRequested: true },
  });
  const researchConsent = account?.consentGranted ?? false;
  const anonymizeRequested = account?.anonymizeRequested ?? false;

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Privacy settings"
        description="Your reports are keyed to a pseudonym, not to your email address or a raw identifier. You control how that pseudonym is linked and when it is rotated."
      />

      {rotated ? (
        <div className="mb-5 flex items-start gap-3 rounded-[var(--radius-lg)] border border-success/30 bg-success-soft px-4 py-3 text-sm text-success">
          <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>Your pseudonym has been rotated. The previous alias is retired and can no longer be used to access reports.</p>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-3">
        <Card
          title="Your pseudonymous identity"
          description="This is how reports appear to reviewers"
          className="xl:col-span-2"
          action={<Fingerprint size={18} className="text-brand" aria-hidden="true" />}
        >
          <dl>
            <DataRow label="Alias">
              <span className="numeric font-semibold text-ink">{identity?.alias ?? "Not yet issued"}</span>
            </DataRow>
            <DataRow label="Public ID">
              <span className="numeric block max-w-md break-all text-xs" title={identity?.publicId}>
                {identity?.publicId ?? "—"}
              </span>
            </DataRow>
            <DataRow label="Identity kind">{identity?.kind ?? "—"}</DataRow>
            <DataRow label="Issued">{formatDate(identity?.createdAt)}</DataRow>
            <DataRow label="Last seen">{formatDate(identity?.lastSeenAt)}</DataRow>
            <DataRow label="Retired">
              {identity?.retiredAt ? <span className="text-danger">{formatDate(identity.retiredAt)}</span> : "No"}
            </DataRow>
          </dl>
          <p className="mt-4 border-t border-line pt-4 text-xs leading-relaxed text-muted">
            Reviewers see this alias and public ID by default. Email is only ever shown to an administrator while
            concealment is inactive on the specific report.
          </p>
        </Card>

        <Card title="Data rights" description="What you can request" action={<LockKeyhole size={17} className="text-brand" aria-hidden="true" />}>
          <ul className="space-y-3 text-sm text-muted">
            <li>
              <strong className="block text-ink">Access</strong>
              Report reference codes and your pseudonym are visible in “My reports”.
            </li>
            <li>
              <strong className="block text-ink">Correction</strong>
              Add a note to the report to clarify or correct submitted context.
            </li>
            <li>
              <strong className="block text-ink">Protection</strong>
              Request concealment on a report; a human reviews the decision.
            </li>
            <li>
              <strong className="block text-ink">Fresh start</strong>
              Rotate your pseudonym to retire the current one.
            </li>
          </ul>
        </Card>
      </div>

      <Card title="Consent choices" description="Stored against your account and pseudonym" className="mt-5">
        <ConsentRow
          title="Research use of anonymised data"
          description="Allow aggregate, non-identifying statistics from your reports to support platform research. Turn this off at any time."
          field="researchConsent"
          enabled={researchConsent}
          hidden={{
            consentGranted: researchConsent ? "false" : "true",
            anonymizeRequested: anonymizeRequested ? "true" : "false",
          }}
        />
        <ConsentRow
          title="Link pseudonym to account"
          description="Allow your pseudonymous reports to remain visible when you are signed in. Disabling limits future linkage; existing records are not rewritten."
          field="identityLinkage"
          enabled={Boolean(identity?.consentForLinkage)}
        />
        <ConsentRow
          title="Request anonymisation"
          description="Ask the platform to suppress optional identifying fields in future exports. This does not delete reports you are legally required to retain."
          field="anonymizeRequested"
          enabled={anonymizeRequested}
          hidden={{
            consentGranted: researchConsent ? "true" : "false",
            anonymizeRequested: anonymizeRequested ? "false" : "true",
          }}
        />
      </Card>

      <Card title="Rotate pseudonym" description="A fresh alias with important consequences" className="mt-5">
        <div className="mb-4 flex items-start gap-3 rounded-[var(--radius-md)] border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">This cannot be undone.</p>
            <p className="mt-1 text-xs leading-relaxed">
              Your current alias is permanently retired. Reports filed under it will no longer appear in “My reports”
              from this browser, because ownership follows the pseudonym. Save the reference codes of any reports you
              may need before rotating.
            </p>
          </div>
        </div>
        <form action={rotateAction}>
          <SubmitButton variant="danger">
            <RotateCcw size={15} aria-hidden="true" /> Rotate my pseudonym
          </SubmitButton>
        </form>
      </Card>
    </>
  );
}
