-- Remove the agent court and all of its persisted records.

DELETE FROM "IncidentEvent" WHERE "eventType" = 'AGENT_REVIEWED';
DELETE FROM "AuditLog" WHERE "eventType" IN ('AGENT_RUN', 'AGENT_VERDICT_OVERRIDE');
DELETE FROM "AnalyticsEvent" WHERE "eventType" = 'AGENT_RUN_COMPLETED';

-- AlterEnum
BEGIN;
CREATE TYPE "EventType_new" AS ENUM ('CREATED', 'EDITED', 'STATUS_CHANGED', 'CONCEALMENT_REQUESTED', 'CONCEALMENT_GRANTED', 'CONCEALMENT_DENIED', 'CONCEALMENT_REVOKED', 'FLAGGED', 'ASSIGNED', 'NOTE_ADDED', 'EXPORTED', 'MERGED', 'DELETED');
ALTER TABLE "IncidentEvent" ALTER COLUMN "eventType" TYPE "EventType_new" USING ("eventType"::text::"EventType_new");
ALTER TYPE "EventType" RENAME TO "EventType_old";
ALTER TYPE "EventType_new" RENAME TO "EventType";
DROP TYPE "EventType_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "AuditEventType_new" AS ENUM ('SIGN_IN', 'SIGN_OUT', 'FAILED_SIGN_IN', 'INCIDENT_CREATED', 'INCIDENT_VIEWED', 'INCIDENT_UPDATED', 'INCIDENT_DELETED', 'INCIDENT_EXPORTED', 'CONSENT_CHANGED', 'CONCEALMENT_CHANGED', 'ADMIN_ACTION', 'IDENTITY_LINKED', 'RATE_LIMITED');
ALTER TABLE "AuditLog" ALTER COLUMN "eventType" TYPE "AuditEventType_new" USING ("eventType"::text::"AuditEventType_new");
ALTER TYPE "AuditEventType" RENAME TO "AuditEventType_old";
ALTER TYPE "AuditEventType_new" RENAME TO "AuditEventType";
DROP TYPE "AuditEventType_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "AnalyticsEventType_new" AS ENUM ('PAGE_VIEW', 'REPORT_STARTED', 'REPORT_SUBMITTED', 'REPORT_COMPLETED', 'RESOURCE_OPENED', 'FLAG_CREATED', 'EXPORT_CREATED');
ALTER TABLE "AnalyticsEvent" ALTER COLUMN "eventType" TYPE "AnalyticsEventType_new" USING ("eventType"::text::"AnalyticsEventType_new");
ALTER TYPE "AnalyticsEventType" RENAME TO "AnalyticsEventType_old";
ALTER TYPE "AnalyticsEventType_new" RENAME TO "AnalyticsEventType";
DROP TYPE "AnalyticsEventType_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "AgentRun" DROP CONSTRAINT "AgentRun_incidentId_fkey";

-- DropForeignKey
ALTER TABLE "AgentRun" DROP CONSTRAINT "AgentRun_reviewedById_fkey";

-- DropForeignKey
ALTER TABLE "AgentVerdict" DROP CONSTRAINT "AgentVerdict_runId_fkey";

-- DropForeignKey
ALTER TABLE "AgentFinding" DROP CONSTRAINT "AgentFinding_runId_fkey";

-- DropForeignKey
ALTER TABLE "AgentFinding" DROP CONSTRAINT "AgentFinding_verdictId_fkey";

-- DropTable
DROP TABLE "AgentRun";

-- DropTable
DROP TABLE "AgentVerdict";

-- DropTable
DROP TABLE "AgentFinding";

-- DropEnum
DROP TYPE "AgentRole";

-- DropEnum
DROP TYPE "AgentRunStatus";

-- DropEnum
DROP TYPE "HumanReviewStatus";

-- DropEnum
DROP TYPE "FindingSeverity";
