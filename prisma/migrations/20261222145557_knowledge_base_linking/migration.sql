-- CreateTable
CREATE TABLE "KnowledgeEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "identifier" TEXT,
    "identifierKey" TEXT,
    "valuesJson" TEXT NOT NULL DEFAULT '{}',
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "KnowledgeEntry_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ClassKnowledgeAssociation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ClassKnowledgeAssociation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ClassKnowledgeAssociation_classId_fkey" FOREIGN KEY ("classId") REFERENCES "ObjectClass" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ClassKnowledgeAssociation_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "KnowledgeEntry" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "KnowledgeDetectionLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "imageId" TEXT NOT NULL,
    "detectionIndex" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "method" TEXT,
    "classKey" TEXT,
    "recordId" TEXT,
    "recordSnapshotJson" TEXT,
    "identifierEntered" TEXT,
    "actorId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "KnowledgeDetectionLink_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "KnowledgeEntry" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- Add field options without rebuilding the legacy table.
ALTER TABLE "KnowledgeField" ADD COLUMN "description" TEXT;
ALTER TABLE "KnowledgeField" ADD COLUMN "defaultJson" TEXT;
ALTER TABLE "KnowledgeField" ADD COLUMN "constraintsJson" TEXT;
ALTER TABLE "KnowledgeField" ADD COLUMN "displayOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "KnowledgeField" ADD COLUMN "visibleInInspector" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "KnowledgeField" ADD COLUMN "searchable" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "KnowledgeField" ADD COLUMN "uniqueValue" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "KnowledgeField" ADD COLUMN "archivedAt" DATETIME;

-- Preserve legacy class knowledge and its IDs. The original rows remain available.
INSERT INTO "KnowledgeEntry" ("id", "projectId", "name", "valuesJson", "createdAt", "updatedAt")
SELECT r."id", c."projectId", c."displayName", r."valuesJson", r."createdAt", r."updatedAt"
FROM "KnowledgeRecord" r JOIN "ObjectClass" c ON c."id" = r."objectClassId";
INSERT INTO "ClassKnowledgeAssociation" ("id", "projectId", "classId", "recordId", "createdAt", "updatedAt")
SELECT r."id", c."projectId", c."id", r."id", r."createdAt", r."updatedAt"
FROM "KnowledgeRecord" r JOIN "ObjectClass" c ON c."id" = r."objectClassId";

-- CreateIndex
CREATE INDEX "KnowledgeEntry_projectId_archivedAt_name_idx" ON "KnowledgeEntry"("projectId", "archivedAt", "name");

-- CreateIndex
CREATE UNIQUE INDEX "KnowledgeEntry_projectId_identifierKey_key" ON "KnowledgeEntry"("projectId", "identifierKey");

-- CreateIndex
CREATE UNIQUE INDEX "ClassKnowledgeAssociation_classId_key" ON "ClassKnowledgeAssociation"("classId");

-- CreateIndex
CREATE INDEX "ClassKnowledgeAssociation_projectId_recordId_idx" ON "ClassKnowledgeAssociation"("projectId", "recordId");

-- CreateIndex
CREATE INDEX "KnowledgeDetectionLink_projectId_jobId_idx" ON "KnowledgeDetectionLink"("projectId", "jobId");

-- CreateIndex
CREATE UNIQUE INDEX "KnowledgeDetectionLink_jobId_imageId_detectionIndex_key" ON "KnowledgeDetectionLink"("jobId", "imageId", "detectionIndex");
