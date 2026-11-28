import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, Fingerprint, LockKeyhole, RotateCcw } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { resolveReporter } from "@/lib/identity";
import { rotatePseudonym, updatePrivacyPreferences } from "@/app/actions/identity";
import { requireViewer } from "@/components/app/access";
import { SubmitButton } from "@/components/app/submit-button";
import { VChip } from "@/components/darktech";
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

function PageHead({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <header className="mb-7 border-b border-[var(--line)] pb-7">
      {eyebrow ? <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-brand">{eyebrow}</p> : null}
      <h1 className="font-display text-[clamp(30px,4vw,46px)] font-medium leading-[1.04] tracking-[-0.04em] text-ink-strong">
        {title}
      </h1>
      {description ? <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">{description}</p> : null}
    </header>
  );
}

function Panel({
  title,
  description,
  action,
  children,
  className = "",
  bodyClassName = "",
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {title ? (
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--line)] px-5 py-4">
          <div>
            <h2 className="font-display text-[17px] font-medium tracking-[-0.03em] text-ink-strong">{title}</h2>
            {description ? (
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">{description}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      <div className={`px-5 py-5 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

function DataRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-[var(--line)] py-3 last:border-0 sm:grid-cols-[168px_1fr] sm:gap-4">
      <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">{label}</dt>
      <dd className="data-row min-w-0 text-ink-strong">{children}</dd>
    </div>
  );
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
    <div className="flex flex-wrap items-start justify-between gap-5 border-b border-[var(--line)] py-5 last:border-0">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-display text-[15px] font-medium tracking-[-0.02em] text-ink-strong">{title}</p>
          <VChip status={enabled ? "pass" : "neutral"}>{enabled ? "Enabled" : "Off"}</VChip>
        </div>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">{description}</p>
      </div>
      <form action={updateConsent}>
        <input type="hidden" name="field" value={field} />
        <input type="hidden" name="value" value={enabled ? "false" : "true"} />
        {Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <SubmitButton variant="secondary" className="btn-square">{enabled ? "Disable" : "Enable"}</SubmitButton>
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
      <PageHead
        eyebrow="Account"
        title="Privacy settings"
        description="Your reports are keyed to a pseudonym, not to your email address or a raw identifier. You control how that pseudonym is linked and when it is rotated."
      />

      {rotated ? (
        <div className="mb-6 flex items-start gap-3 border border-success bg-surface px-4 py-4">
          <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
          <p className="data-row text-ink-strong">
            Your pseudonym has been rotated. The previous alias is retired and can no longer be used to access reports.
          </p>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel
          title="Your pseudonymous identity"
          description="This is how reports appear to reviewers"
          className="xl:col-span-2"
          action={<Fingerprint size={18} className="text-brand" aria-hidden="true" />}
        >
          <div className="mb-5 grid gap-px border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2">
            <div className="bg-surface p-4">
              <p className="label">Alias</p>
              <p className="data-row mt-2 break-all text-ink-strong">{identity?.alias ?? "Not yet issued"}</p>
            </div>
            <div className="bg-surface p-4">
              <p className="label">Public ID</p>
              <p className="data-row mt-2 break-all text-ink-strong" title={identity?.publicId}>
                {identity?.publicId ?? "—"}
              </p>
            </div>
          </div>
          <dl>
            <DataRow label="Identity kind">{identity?.kind ?? "—"}</DataRow>
            <DataRow label="Issued">{formatDate(identity?.createdAt)}</DataRow>
            <DataRow label="Last seen">{formatDate(identity?.lastSeenAt)}</DataRow>
            <DataRow label="Retired">
              {identity?.retiredAt ? <span className="text-ink-strong">{formatDate(identity.retiredAt)}</span> : "No"}
            </DataRow>
          </dl>
          <p className="data-row mt-5 border-t border-[var(--line)] pt-5 leading-relaxed">
            Reviewers see this alias and public ID by default. Email is only ever shown to an administrator while
            concealment is inactive on the specific report.
          </p>
        </Panel>

        <Panel title="Data rights" description="What you can request" action={<LockKeyhole size={17} className="text-brand" aria-hidden="true" />}>
          <ul className="space-y-4">
            {[
              { label: "Access", body: "Report reference codes and your pseudonym are visible in “My reports”." },
              { label: "Correction", body: "Add a note to the report to clarify or correct submitted context." },
              { label: "Protection", body: "Request concealment on a report; a human reviews the decision." },
              { label: "Fresh start", body: "Rotate your pseudonym to retire the current one." },
            ].map((item) => (
              <li key={item.label} className="border-b border-[var(--line)] pb-4 last:border-0">
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-strong">{item.label}</p>
                <p className="data-row mt-1 text-muted">{item.body}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="Consent choices" description="Stored against your account and pseudonym" className="mt-5" bodyClassName="px-0 py-0">
        <div className="px-5">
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
        </div>
      </Panel>

      <Panel title="Rotate pseudonym" description="A fresh alias with important consequences" className="mt-5">
        <div className="mb-5 flex items-start gap-3 border border-[var(--line-strong)] bg-surface px-4 py-4">
          <AlertTriangle size={17} className="mt-0.5 shrink-0 text-ink-strong" aria-hidden="true" />
          <div>
            <p className="data-row font-semibold text-ink-strong">This cannot be undone.</p>
            <p className="data-row mt-2 leading-relaxed">
              Your current alias is permanently retired. Reports filed under it will no longer appear in “My reports”
              from this browser, because ownership follows the pseudonym. Save the reference codes of any reports you
              may need before rotating.
            </p>
          </div>
        </div>
        <form action={rotateAction}>
          <SubmitButton variant="danger" className="btn-square">
            <RotateCcw size={15} aria-hidden="true" /> Rotate my pseudonym
          </SubmitButton>
        </form>
      </Panel>
    </>
  );
}
