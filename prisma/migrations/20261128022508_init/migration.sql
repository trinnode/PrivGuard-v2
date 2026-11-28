-- CreateEnum
CREATE TYPE "Role" AS ENUM ('STUDENT', 'RESEARCHER', 'MODERATOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "ReporterKind" AS ENUM ('ANONYMOUS', 'AUTHENTICATED');

-- CreateEnum
CREATE TYPE "IncidentStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ConcealmentStatus" AS ENUM ('NONE', 'REQUESTED', 'GRANTED', 'DENIED', 'REVOKED');

-- CreateEnum
CREATE TYPE "ModerationStatus" AS ENUM ('UNMODERATED', 'PENDING', 'APPROVED', 'REJECTED', 'ESCALATED');

-- CreateEnum
CREATE TYPE "FlagType" AS ENUM ('SPAM', 'DUPLICATE', 'FALSE_REPORT', 'DISTRESS', 'UNSAFE_DISCLOSURE', 'NEEDS_REVIEW', 'OTHER');

-- CreateEnum
CREATE TYPE "FlagStatus" AS ENUM ('OPEN', 'INVESTIGATING', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('CREATED', 'EDITED', 'STATUS_CHANGED', 'CONCEALMENT_REQUESTED', 'CONCEALMENT_GRANTED', 'CONCEALMENT_DENIED', 'CONCEALMENT_REVOKED', 'FLAGGED', 'ASSIGNED', 'NOTE_ADDED', 'EXPORTED', 'MERGED', 'AGENT_REVIEWED', 'DELETED');

-- CreateEnum
CREATE TYPE "EventVisibility" AS ENUM ('INTERNAL', 'REPORTER_VISIBLE', 'BOTH');

-- CreateEnum
CREATE TYPE "DecisionType" AS ENUM ('CONCEALMENT', 'MODERATION', 'STATUS', 'ASSIGNMENT', 'MERGE');

-- CreateEnum
CREATE TYPE "CaseStatus" AS ENUM ('OPEN', 'ACTIVE', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "CaseRelation" AS ENUM ('MEMBER', 'DUPLICATE_OF', 'RELATED_TO');

-- CreateEnum
CREATE TYPE "AuditEventType" AS ENUM ('SIGN_IN', 'SIGN_OUT', 'FAILED_SIGN_IN', 'INCIDENT_CREATED', 'INCIDENT_VIEWED', 'INCIDENT_UPDATED', 'INCIDENT_DELETED', 'INCIDENT_EXPORTED', 'CONSENT_CHANGED', 'CONCEALMENT_CHANGED', 'AGENT_RUN', 'AGENT_VERDICT_OVERRIDE', 'ADMIN_ACTION', 'IDENTITY_LINKED', 'RATE_LIMITED');

-- CreateEnum
CREATE TYPE "AgentRole" AS ENUM ('INTAKE', 'INVESTIGATOR', 'CRITIC', 'RESEARCHER', 'FIXER', 'JUDGE');

-- CreateEnum
CREATE TYPE "AgentRunStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "HumanReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'OVERRIDDEN');

-- CreateEnum
CREATE TYPE "FindingSeverity" AS ENUM ('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "AnalyticsEventType" AS ENUM ('PAGE_VIEW', 'REPORT_STARTED', 'REPORT_SUBMITTED', 'REPORT_COMPLETED', 'RESOURCE_OPENED', 'FLAG_CREATED', 'AGENT_RUN_COMPLETED', 'EXPORT_CREATED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'STUDENT',
    "institution" TEXT,
    "consentGranted" BOOLEAN NOT NULL DEFAULT false,
    "consentDate" TIMESTAMP(3),
    "anonymizeRequested" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReporterIdentity" (
    "id" TEXT NOT NULL,
    "publicId" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    "kind" "ReporterKind" NOT NULL DEFAULT 'ANONYMOUS',
    "userId" TEXT,
    "tokenHash" TEXT,
    "consentForLinkage" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rotatedAt" TIMESTAMP(3),
    "retiredAt" TIMESTAMP(3),

    CONSTRAINT "ReporterIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Incident" (
    "id" TEXT NOT NULL,
    "referenceCode" TEXT NOT NULL,
    "reporterId" TEXT,
    "accountOwnerId" TEXT,
    "status" "IncidentStatus" NOT NULL DEFAULT 'SUBMITTED',
    "moderationStatus" "ModerationStatus" NOT NULL DEFAULT 'UNMODERATED',
    "concealmentStatus" "ConcealmentStatus" NOT NULL DEFAULT 'NONE',
    "platformCategory" TEXT NOT NULL,
    "platformName" TEXT,
    "dateOfOccurrence" TIMESTAMP(3) NOT NULL,
    "classification" TEXT NOT NULL,
    "narrative" TEXT NOT NULL,
    "actorInvolvement" TEXT NOT NULL,
    "actorDescription" TEXT,
    "severityRating" INTEGER NOT NULL,
    "evidenceKey" TEXT,
    "evidenceName" TEXT,
    "evidenceMime" TEXT,
    "evidenceSize" INTEGER,
    "isAnonymous" BOOLEAN NOT NULL DEFAULT false,
    "anonymizeRequested" BOOLEAN NOT NULL DEFAULT false,
    "riskScore" INTEGER NOT NULL DEFAULT 0,
    "contentHash" TEXT NOT NULL,
    "fingerprintVersion" INTEGER NOT NULL DEFAULT 1,
    "duplicateCandidate" BOOLEAN NOT NULL DEFAULT false,
    "assignedToId" TEXT,
    "assignedAt" TIMESTAMP(3),
    "caseId" TEXT,
    "slaDueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Incident_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Harm" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "harmCategory" TEXT NOT NULL,
    "harmType" TEXT NOT NULL,
    "severityScore" INTEGER NOT NULL,
    "duration" TEXT NOT NULL,
    "elaboration" TEXT,

    CONSTRAINT "Harm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentFlag" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "flagType" "FlagType" NOT NULL,
    "reporterId" TEXT,
    "reason" TEXT,
    "status" "FlagStatus" NOT NULL DEFAULT 'OPEN',
    "riskLevel" INTEGER NOT NULL DEFAULT 0,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "handledById" TEXT,
    "resolutionNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "IncidentFlag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentEvent" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "eventType" "EventType" NOT NULL,
    "actorUserId" TEXT,
    "actorReporterId" TEXT,
    "fromValue" TEXT,
    "toValue" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "reason" TEXT,
    "ipHash" TEXT,
    "visibility" "EventVisibility" NOT NULL DEFAULT 'INTERNAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncidentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentRevision" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "changedFields" JSONB NOT NULL DEFAULT '[]',
    "editorUserId" TEXT,
    "editorReporterId" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncidentRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewDecision" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "decisionType" "DecisionType" NOT NULL,
    "decision" TEXT NOT NULL,
    "rationale" TEXT,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "supersededById" TEXT,

    CONSTRAINT "ReviewDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentDuplicate" (
    "id" TEXT NOT NULL,
    "canonicalId" TEXT NOT NULL,
    "duplicateId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'exact_hash',
    "status" TEXT NOT NULL DEFAULT 'candidate',
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "notes" TEXT,

    CONSTRAINT "IncidentDuplicate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentCase" (
    "id" TEXT NOT NULL,
    "caseCode" TEXT NOT NULL,
    "summary" TEXT,
    "status" "CaseStatus" NOT NULL DEFAULT 'OPEN',
    "riskLevel" INTEGER NOT NULL DEFAULT 0,
    "leadId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IncidentCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentCaseLink" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "relation" "CaseRelation" NOT NULL DEFAULT 'MEMBER',
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncidentCaseLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tag" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'topic',
    "isInternal" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentTag" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncidentTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentNote" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "authorUserId" TEXT,
    "authorReporterId" TEXT,
    "body" TEXT NOT NULL,
    "visibility" "EventVisibility" NOT NULL DEFAULT 'INTERNAL',
    "isRedacted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IncidentNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentRun" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT,
    "status" "AgentRunStatus" NOT NULL DEFAULT 'QUEUED',
    "triggeredById" TEXT,
    "provider" TEXT NOT NULL DEFAULT 'rules',
    "model" TEXT NOT NULL DEFAULT 'deterministic-v1',
    "inputHash" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "durationMs" INTEGER,
    "summary" TEXT,
    "humanReview" "HumanReviewStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "error" TEXT,

    CONSTRAINT "AgentRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentVerdict" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "role" "AgentRole" NOT NULL,
    "riskScore" INTEGER NOT NULL DEFAULT 0,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "summary" TEXT NOT NULL,
    "recommendation" TEXT NOT NULL,
    "output" JSONB NOT NULL DEFAULT '{}',
    "latencyMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentVerdict_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentFinding" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "verdictId" TEXT,
    "code" TEXT NOT NULL,
    "severity" "FindingSeverity" NOT NULL DEFAULT 'INFO',
    "message" TEXT NOT NULL,
    "evidence" JSONB NOT NULL DEFAULT '{}',
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentFinding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Resource" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "externalLink" TEXT,
    "contactPhone" TEXT,
    "relevanceTags" TEXT,
    "incidentTypes" TEXT,
    "harmCategories" TEXT,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Resource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "eventType" "AuditEventType" NOT NULL,
    "incidentId" TEXT,
    "actorUserId" TEXT,
    "actorReporterId" TEXT,
    "actionSummary" TEXT,
    "ipHash" TEXT,
    "correlationId" TEXT,
    "before" JSONB NOT NULL DEFAULT '{}',
    "after" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsEvent" (
    "id" TEXT NOT NULL,
    "eventType" "AnalyticsEventType" NOT NULL,
    "incidentId" TEXT,
    "reporterId" TEXT,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyStat" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "classification" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "harmCategory" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "avgSeverity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "concealedCount" INTEGER NOT NULL DEFAULT 0,
    "flaggedCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DailyStat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE INDEX "Verification_identifier_idx" ON "Verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "ReporterIdentity_publicId_key" ON "ReporterIdentity"("publicId");

-- CreateIndex
CREATE UNIQUE INDEX "ReporterIdentity_alias_key" ON "ReporterIdentity"("alias");

-- CreateIndex
CREATE UNIQUE INDEX "ReporterIdentity_userId_key" ON "ReporterIdentity"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ReporterIdentity_tokenHash_key" ON "ReporterIdentity"("tokenHash");

-- CreateIndex
CREATE INDEX "ReporterIdentity_kind_idx" ON "ReporterIdentity"("kind");

-- CreateIndex
CREATE INDEX "ReporterIdentity_createdAt_idx" ON "ReporterIdentity"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Incident_referenceCode_key" ON "Incident"("referenceCode");

-- CreateIndex
CREATE INDEX "Incident_reporterId_idx" ON "Incident"("reporterId");

-- CreateIndex
CREATE INDEX "Incident_accountOwnerId_idx" ON "Incident"("accountOwnerId");

-- CreateIndex
CREATE INDEX "Incident_contentHash_idx" ON "Incident"("contentHash");

-- CreateIndex
CREATE INDEX "Incident_status_createdAt_idx" ON "Incident"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Incident_moderationStatus_riskScore_idx" ON "Incident"("moderationStatus", "riskScore");

-- CreateIndex
CREATE INDEX "Incident_classification_idx" ON "Incident"("classification");

-- CreateIndex
CREATE INDEX "Incident_platformCategory_idx" ON "Incident"("platformCategory");

-- CreateIndex
CREATE INDEX "Incident_dateOfOccurrence_idx" ON "Incident"("dateOfOccurrence");

-- CreateIndex
CREATE INDEX "Harm_incidentId_idx" ON "Harm"("incidentId");

-- CreateIndex
CREATE INDEX "Harm_harmCategory_idx" ON "Harm"("harmCategory");

-- CreateIndex
CREATE INDEX "IncidentFlag_incidentId_status_idx" ON "IncidentFlag"("incidentId", "status");

-- CreateIndex
CREATE INDEX "IncidentFlag_flagType_idx" ON "IncidentFlag"("flagType");

-- CreateIndex
CREATE INDEX "IncidentEvent_incidentId_createdAt_idx" ON "IncidentEvent"("incidentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "IncidentRevision_incidentId_revisionNumber_key" ON "IncidentRevision"("incidentId", "revisionNumber");

-- CreateIndex
CREATE INDEX "ReviewDecision_incidentId_decisionType_isActive_idx" ON "ReviewDecision"("incidentId", "decisionType", "isActive");

-- CreateIndex
CREATE INDEX "IncidentDuplicate_status_idx" ON "IncidentDuplicate"("status");

-- CreateIndex
CREATE UNIQUE INDEX "IncidentDuplicate_canonicalId_duplicateId_key" ON "IncidentDuplicate"("canonicalId", "duplicateId");

-- CreateIndex
CREATE UNIQUE INDEX "IncidentCase_caseCode_key" ON "IncidentCase"("caseCode");

-- CreateIndex
CREATE UNIQUE INDEX "IncidentCaseLink_incidentId_caseId_relation_key" ON "IncidentCaseLink"("incidentId", "caseId", "relation");

-- CreateIndex
CREATE UNIQUE INDEX "Tag_slug_key" ON "Tag"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "IncidentTag_incidentId_tagId_key" ON "IncidentTag"("incidentId", "tagId");

-- CreateIndex
CREATE INDEX "IncidentNote_incidentId_createdAt_idx" ON "IncidentNote"("incidentId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentRun_incidentId_startedAt_idx" ON "AgentRun"("incidentId", "startedAt");

-- CreateIndex
CREATE INDEX "AgentRun_status_idx" ON "AgentRun"("status");

-- CreateIndex
CREATE UNIQUE INDEX "AgentVerdict_runId_role_key" ON "AgentVerdict"("runId", "role");

-- CreateIndex
CREATE INDEX "AgentFinding_runId_severity_idx" ON "AgentFinding"("runId", "severity");

-- CreateIndex
CREATE UNIQUE INDEX "Resource_title_key" ON "Resource"("title");

-- CreateIndex
CREATE INDEX "Resource_category_isVisible_idx" ON "Resource"("category", "isVisible");

-- CreateIndex
CREATE INDEX "AuditLog_eventType_createdAt_idx" ON "AuditLog"("eventType", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_incidentId_idx" ON "AuditLog"("incidentId");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_eventType_createdAt_idx" ON "AnalyticsEvent"("eventType", "createdAt");

-- CreateIndex
CREATE INDEX "DailyStat_date_idx" ON "DailyStat"("date");

-- CreateIndex
CREATE UNIQUE INDEX "DailyStat_date_classification_platform_harmCategory_key" ON "DailyStat"("date", "classification", "platform", "harmCategory");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReporterIdentity" ADD CONSTRAINT "ReporterIdentity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "ReporterIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_accountOwnerId_fkey" FOREIGN KEY ("accountOwnerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "IncidentCase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Harm" ADD CONSTRAINT "Harm_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentFlag" ADD CONSTRAINT "IncidentFlag_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentFlag" ADD CONSTRAINT "IncidentFlag_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "ReporterIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentFlag" ADD CONSTRAINT "IncidentFlag_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentEvent" ADD CONSTRAINT "IncidentEvent_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentEvent" ADD CONSTRAINT "IncidentEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentEvent" ADD CONSTRAINT "IncidentEvent_actorReporterId_fkey" FOREIGN KEY ("actorReporterId") REFERENCES "ReporterIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentRevision" ADD CONSTRAINT "IncidentRevision_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentRevision" ADD CONSTRAINT "IncidentRevision_editorUserId_fkey" FOREIGN KEY ("editorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentRevision" ADD CONSTRAINT "IncidentRevision_editorReporterId_fkey" FOREIGN KEY ("editorReporterId") REFERENCES "ReporterIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewDecision" ADD CONSTRAINT "ReviewDecision_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewDecision" ADD CONSTRAINT "ReviewDecision_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewDecision" ADD CONSTRAINT "ReviewDecision_supersededById_fkey" FOREIGN KEY ("supersededById") REFERENCES "ReviewDecision"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentDuplicate" ADD CONSTRAINT "IncidentDuplicate_canonicalId_fkey" FOREIGN KEY ("canonicalId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentDuplicate" ADD CONSTRAINT "IncidentDuplicate_duplicateId_fkey" FOREIGN KEY ("duplicateId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentCase" ADD CONSTRAINT "IncidentCase_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentCaseLink" ADD CONSTRAINT "IncidentCaseLink_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentCaseLink" ADD CONSTRAINT "IncidentCaseLink_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "IncidentCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentCaseLink" ADD CONSTRAINT "IncidentCaseLink_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentTag" ADD CONSTRAINT "IncidentTag_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentTag" ADD CONSTRAINT "IncidentTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentNote" ADD CONSTRAINT "IncidentNote_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentNote" ADD CONSTRAINT "IncidentNote_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentNote" ADD CONSTRAINT "IncidentNote_authorReporterId_fkey" FOREIGN KEY ("authorReporterId") REFERENCES "ReporterIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentRun" ADD CONSTRAINT "AgentRun_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentRun" ADD CONSTRAINT "AgentRun_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentVerdict" ADD CONSTRAINT "AgentVerdict_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AgentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentFinding" ADD CONSTRAINT "AgentFinding_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AgentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentFinding" ADD CONSTRAINT "AgentFinding_verdictId_fkey" FOREIGN KEY ("verdictId") REFERENCES "AgentVerdict"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorReporterId_fkey" FOREIGN KEY ("actorReporterId") REFERENCES "ReporterIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsEvent" ADD CONSTRAINT "AnalyticsEvent_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsEvent" ADD CONSTRAINT "AnalyticsEvent_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "ReporterIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
