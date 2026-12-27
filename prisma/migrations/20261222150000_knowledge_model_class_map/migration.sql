CREATE TABLE "ModelKnowledgeClassMap" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "classIndex" INTEGER NOT NULL,
    "classId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "ModelKnowledgeClassMap_modelId_classIndex_key" ON "ModelKnowledgeClassMap"("modelId", "classIndex");
CREATE INDEX "ModelKnowledgeClassMap_projectId_classId_idx" ON "ModelKnowledgeClassMap"("projectId", "classId");
