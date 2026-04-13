-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "avatar" TEXT,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'USER',
    "canAccessKnowledge" BOOLEAN NOT NULL DEFAULT true,
    "aiEnabled" BOOLEAN NOT NULL DEFAULT true,
    "aiModelAllowlist" TEXT NOT NULL DEFAULT '',
    "aiBudgetOverride" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "pauseReason" TEXT,
    "pausedAt" DATETIME,
    "issuePrefix" TEXT NOT NULL DEFAULT 'PAP',
    "issueCounter" INTEGER NOT NULL DEFAULT 0,
    "budgetMonthlyCents" INTEGER NOT NULL DEFAULT 0,
    "spentMonthlyCents" INTEGER NOT NULL DEFAULT 0,
    "requireBoardApprovalForNewAgents" BOOLEAN NOT NULL DEFAULT true,
    "brandColor" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ChatSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "model" TEXT NOT NULL DEFAULT 'openai/gpt-4o',
    "metadata" TEXT,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "shared" BOOLEAN NOT NULL DEFAULT false,
    "shareId" TEXT,
    "tags" TEXT NOT NULL DEFAULT '',
    "folderId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ChatSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ChatSession_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "ChatFolder" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ChatFolder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "userId" TEXT NOT NULL,
    "isExpanded" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ChatFolder_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ChatFolder" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ChatFolder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "tokens" INTEGER,
    "model" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Message_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ChatSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Agent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "systemPrompt" TEXT NOT NULL,
    "model" TEXT NOT NULL DEFAULT 'openai/gpt-4o',
    "tools" TEXT,
    "parentId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'IDLE',
    "maxTokens" INTEGER NOT NULL DEFAULT 4096,
    "temperature" REAL NOT NULL DEFAULT 0.7,
    "userId" TEXT NOT NULL,
    "companyId" TEXT,
    "role" TEXT NOT NULL DEFAULT 'general',
    "title" TEXT,
    "icon" TEXT,
    "capabilities" TEXT,
    "reportsTo" TEXT,
    "adapterType" TEXT NOT NULL DEFAULT 'process',
    "adapterConfig" TEXT,
    "runtimeConfig" TEXT,
    "budgetMonthlyCents" INTEGER NOT NULL DEFAULT 0,
    "spentMonthlyCents" INTEGER NOT NULL DEFAULT 0,
    "heartbeatIntervalSec" INTEGER NOT NULL DEFAULT 3600,
    "heartbeatEnabled" BOOLEAN NOT NULL DEFAULT true,
    "lastHeartbeatAt" DATETIME,
    "pauseReason" TEXT,
    "pausedAt" DATETIME,
    "permissions" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Agent_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Agent" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Agent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Agent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Agent_reportsTo_fkey" FOREIGN KEY ("reportsTo") REFERENCES "Agent" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "task" TEXT NOT NULL,
    "label" TEXT,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "agentId" TEXT NOT NULL,
    "companyId" TEXT,
    "requesterId" TEXT NOT NULL,
    "chatSessionId" TEXT,
    "kanbanTaskId" TEXT,
    "input" TEXT,
    "output" TEXT,
    "error" TEXT,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "identifier" TEXT,
    "goalId" TEXT,
    "billingCode" TEXT,
    "originKind" TEXT NOT NULL DEFAULT 'manual',
    "requestDepth" INTEGER NOT NULL DEFAULT 0,
    "checkoutRunId" TEXT,
    "executionLockedAt" DATETIME,
    "executionAgentKey" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AgentTask_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AgentTask_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AgentTask_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AgentTask_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AgentTask_checkoutRunId_fkey" FOREIGN KEY ("checkoutRunId") REFERENCES "HeartbeatRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "KanbanBoard" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "projectId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "KanbanBoard_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "KanbanColumn" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "boardId" TEXT NOT NULL,
    CONSTRAINT "KanbanColumn_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "KanbanBoard" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "KanbanTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "state" TEXT NOT NULL DEFAULT '01_in_progress',
    "labels" TEXT NOT NULL DEFAULT '',
    "columnId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "agentId" TEXT,
    "partnerId" TEXT,
    "milestoneId" TEXT,
    "dueDate" DATETIME,
    "taskNumber" TEXT,
    "dateAssign" DATETIME,
    "dateLastStageUpdate" DATETIME,
    "startDate" DATETIME,
    "allocatedHours" REAL,
    "estimatedHours" REAL,
    "parentTaskId" TEXT,
    "dependencies" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "KanbanTask_columnId_fkey" FOREIGN KEY ("columnId") REFERENCES "KanbanColumn" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "KanbanTask_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "KanbanTask_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "KanbanTask_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "ProjectMilestone" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "KanbanTask_parentTaskId_fkey" FOREIGN KEY ("parentTaskId") REFERENCES "KanbanTask" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "KnowledgeFile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "parentId" TEXT,
    "content" TEXT,
    "tags" TEXT NOT NULL DEFAULT '',
    "metadata" TEXT,
    "abstract" TEXT,
    "keywords" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT 'other',
    "language" TEXT NOT NULL DEFAULT 'nl',
    "wordCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "KnowledgeFile_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "KnowledgeFile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BrandConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyName" TEXT NOT NULL,
    "logo" TEXT,
    "primaryColor" TEXT NOT NULL DEFAULT '#0066FF',
    "secondaryColor" TEXT NOT NULL DEFAULT '#1A1A2E',
    "favicon" TEXT,
    "toneOfVoice" TEXT,
    "scrapedData" TEXT,
    "branch" TEXT,
    "subBranch" TEXT,
    "targetAudience" TEXT,
    "region" TEXT,
    "coreValues" TEXT,
    "services" TEXT,
    "usps" TEXT,
    "teamMembers" TEXT,
    "mission" TEXT,
    "vision" TEXT,
    "tagline" TEXT,
    "businessModel" TEXT,
    "foundedYear" INTEGER,
    "employeeCount" INTEGER,
    "websiteUrl" TEXT,
    "businessProfile" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "UsageLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "tokens" INTEGER NOT NULL,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "cost" REAL NOT NULL,
    "endpoint" TEXT NOT NULL,
    "agentId" TEXT,
    "latencyMs" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'SUCCESS',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "AppSettings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "ModelConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "modelId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "displayName" TEXT,
    "maxTokensLimit" INTEGER,
    "temperatureDefault" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "DocumentVersion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "knowledgeFileId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tags" TEXT NOT NULL DEFAULT '',
    "editedById" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "sessionId" TEXT,
    "changeNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DocumentVersion_knowledgeFileId_fkey" FOREIGN KEY ("knowledgeFileId") REFERENCES "KnowledgeFile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DocumentVersion_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DocumentAuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "action" TEXT NOT NULL,
    "knowledgeFileId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sessionId" TEXT,
    "messageId" TEXT,
    "source" TEXT NOT NULL,
    "details" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DocumentAuditLog_knowledgeFileId_fkey" FOREIGN KEY ("knowledgeFileId") REFERENCES "KnowledgeFile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DocumentAuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MessageDocumentTag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "messageId" TEXT NOT NULL,
    "knowledgeFileId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MessageDocumentTag_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MessageDocumentTag_knowledgeFileId_fkey" FOREIGN KEY ("knowledgeFileId") REFERENCES "KnowledgeFile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProviderConnection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "provider" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "authType" TEXT NOT NULL DEFAULT 'api_key',
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "expiresAt" DATETIME,
    "profileId" TEXT NOT NULL DEFAULT '',
    "displayName" TEXT,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastUsed" DATETIME,
    "lastError" TEXT,
    "cooldownUntil" DATETIME,
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "email" TEXT,
    "scopes" TEXT NOT NULL DEFAULT '',
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProviderConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AccessGrant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "principalType" TEXT NOT NULL,
    "principalId" TEXT NOT NULL,
    "permission" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "link" TEXT,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "userId" TEXT NOT NULL,
    "actorId" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Department" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "icon" TEXT NOT NULL DEFAULT 'Building2',
    "color" TEXT NOT NULL DEFAULT '#6366F1',
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "prefix" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "privacyVisibility" TEXT NOT NULL DEFAULT 'portal',
    "color" TEXT NOT NULL DEFAULT '#3B82F6',
    "icon" TEXT NOT NULL DEFAULT 'Folder',
    "tags" TEXT NOT NULL DEFAULT '',
    "startDate" DATETIME,
    "endDate" DATETIME,
    "contactId" TEXT,
    "crmLeadId" TEXT,
    "departmentId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "managerId" TEXT,
    "labelTasks" TEXT NOT NULL DEFAULT 'Tasks',
    "allowTaskDependencies" BOOLEAN NOT NULL DEFAULT false,
    "allowMilestones" BOOLEAN NOT NULL DEFAULT false,
    "allowTimesheets" BOOLEAN NOT NULL DEFAULT false,
    "allowRecurringTasks" BOOLEAN NOT NULL DEFAULT false,
    "allocatedHours" REAL NOT NULL DEFAULT 0,
    "taskCounter" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Project_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Project_crmLeadId_fkey" FOREIGN KEY ("crmLeadId") REFERENCES "CrmLead" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Project_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Project_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Project_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProjectMilestone" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "deadline" DATETIME,
    "isReached" BOOLEAN NOT NULL DEFAULT false,
    "reachedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProjectMilestone_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProjectMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MEMBER',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProjectMember_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProjectMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TaskComment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "content" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "agentId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TaskComment_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "KanbanTask" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TaskComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TaskActivity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskId" TEXT NOT NULL,
    "userId" TEXT,
    "agentId" TEXT,
    "action" TEXT NOT NULL,
    "field" TEXT,
    "oldValue" TEXT,
    "newValue" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TaskActivity_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "KanbanTask" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TaskActivity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ChecklistItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL,
    "taskId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ChecklistItem_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "KanbanTask" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentCheckpoint" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "agentTaskId" TEXT,
    "agentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "beforeState" TEXT NOT NULL,
    "afterState" TEXT NOT NULL,
    "rolledBack" BOOLEAN NOT NULL DEFAULT false,
    "rolledBackAt" DATETIME,
    "rolledBackByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AgentCheckpoint_agentTaskId_fkey" FOREIGN KEY ("agentTaskId") REFERENCES "AgentTask" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AgentCheckpoint_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AgentCheckpoint_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SessionAuditEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "sessionId" TEXT,
    "agentId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "summary" TEXT NOT NULL,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SessionAuditEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ClientSandboxConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "maxAgents" INTEGER NOT NULL DEFAULT 10,
    "maxKnowledgeDocs" INTEGER NOT NULL DEFAULT 500,
    "maxProjectCount" INTEGER NOT NULL DEFAULT 20,
    "allowedTools" TEXT NOT NULL DEFAULT '[]',
    "blockedTools" TEXT NOT NULL DEFAULT '[]',
    "permissionLevel" INTEGER NOT NULL DEFAULT 1,
    "customBaseUrl" TEXT,
    "customApiKey" TEXT,
    "maxTokenBudgetDaily" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ClientSandboxConfig_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Plugin" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'external',
    "source" TEXT NOT NULL,
    "manifest" TEXT NOT NULL DEFAULT '{}',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "McpServer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "transport" TEXT NOT NULL DEFAULT 'stdio',
    "command" TEXT,
    "args" TEXT NOT NULL DEFAULT '[]',
    "env" TEXT NOT NULL DEFAULT '{}',
    "url" TEXT,
    "headers" TEXT NOT NULL DEFAULT '{}',
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Goal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "level" TEXT NOT NULL DEFAULT 'TASK',
    "status" TEXT NOT NULL DEFAULT 'planned',
    "parentId" TEXT,
    "ownerAgentId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Goal_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Goal_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Goal" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Goal_ownerAgentId_fkey" FOREIGN KEY ("ownerAgentId") REFERENCES "Agent" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Approval" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "type" TEXT NOT NULL,
    "requestedByAgentId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "payload" TEXT NOT NULL DEFAULT '{}',
    "decisionNote" TEXT,
    "decidedByUserId" TEXT,
    "decidedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Approval_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Approval_requestedByAgentId_fkey" FOREIGN KEY ("requestedByAgentId") REFERENCES "Agent" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CostEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "agentId" TEXT NOT NULL,
    "agentTaskId" TEXT,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "costCents" INTEGER NOT NULL,
    "occurredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CostEvent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CostEvent_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CostEvent_agentTaskId_fkey" FOREIGN KEY ("agentTaskId") REFERENCES "AgentTask" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Routine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "assigneeAgentId" TEXT NOT NULL,
    "goalId" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "cronExpression" TEXT,
    "concurrencyPolicy" TEXT NOT NULL DEFAULT 'coalesce_if_active',
    "catchUpPolicy" TEXT NOT NULL DEFAULT 'skip_missed',
    "status" TEXT NOT NULL DEFAULT 'active',
    "lastTriggeredAt" DATETIME,
    "lastEnqueuedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Routine_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Routine_assigneeAgentId_fkey" FOREIGN KEY ("assigneeAgentId") REFERENCES "Agent" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Routine_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RoutineTrigger" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "routineId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'cron',
    "label" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "cronExpression" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "nextRunAt" DATETIME,
    "lastFiredAt" DATETIME,
    "lastResult" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RoutineTrigger_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "RoutineTrigger_routineId_fkey" FOREIGN KEY ("routineId") REFERENCES "Routine" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HeartbeatRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "agentId" TEXT NOT NULL,
    "invocationSource" TEXT NOT NULL DEFAULT 'on_demand',
    "triggerDetail" TEXT,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "startedAt" DATETIME,
    "finishedAt" DATETIME,
    "error" TEXT,
    "errorCode" TEXT,
    "exitCode" INTEGER,
    "sessionIdBefore" TEXT,
    "sessionIdAfter" TEXT,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "costCents" INTEGER NOT NULL DEFAULT 0,
    "wakeupRequestId" TEXT,
    "retryOfRunId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "HeartbeatRun_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "HeartbeatRun_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "HeartbeatRun_wakeupRequestId_fkey" FOREIGN KEY ("wakeupRequestId") REFERENCES "WakeupRequest" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "HeartbeatRun_retryOfRunId_fkey" FOREIGN KEY ("retryOfRunId") REFERENCES "HeartbeatRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WakeupRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "agentId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "triggerDetail" TEXT,
    "reason" TEXT,
    "payload" TEXT,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "coalescedCount" INTEGER NOT NULL DEFAULT 0,
    "requestedByActorType" TEXT,
    "requestedByActorId" TEXT,
    "idempotencyKey" TEXT,
    "requestedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" DATETIME,
    "finishedAt" DATETIME,
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WakeupRequest_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "WakeupRequest_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BudgetPolicy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "agentId" TEXT NOT NULL,
    "windowKind" TEXT NOT NULL DEFAULT 'monthly',
    "amountCents" INTEGER NOT NULL DEFAULT 0,
    "warnPercent" INTEGER NOT NULL DEFAULT 80,
    "hardStop" BOOLEAN NOT NULL DEFAULT true,
    "notifyEnabled" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BudgetPolicy_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "BudgetPolicy_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ApprovalComment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "approvalId" TEXT NOT NULL,
    "authorAgentId" TEXT,
    "authorUserId" TEXT,
    "body" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ApprovalComment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ApprovalComment_approvalId_fkey" FOREIGN KEY ("approvalId") REFERENCES "Approval" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ApprovalComment_authorAgentId_fkey" FOREIGN KEY ("authorAgentId") REFERENCES "Agent" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentActivityLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "agentId" TEXT NOT NULL,
    "agentTaskId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "details" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AgentActivityLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AgentActivityLog_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AgentActivityLog_agentTaskId_fkey" FOREIGN KEY ("agentTaskId") REFERENCES "AgentTask" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentMemory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "agentId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AgentMemory_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AgentMemory_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentRuntimeState" (
    "agentId" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "adapterType" TEXT NOT NULL,
    "sessionId" TEXT,
    "stateJson" TEXT NOT NULL DEFAULT '{}',
    "lastRunId" TEXT,
    "lastRunStatus" TEXT,
    "totalInputTokens" INTEGER NOT NULL DEFAULT 0,
    "totalOutputTokens" INTEGER NOT NULL DEFAULT 0,
    "totalCachedInputTokens" INTEGER NOT NULL DEFAULT 0,
    "totalCostCents" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AgentRuntimeState_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AgentRuntimeState_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AgentRuntimeState_lastRunId_fkey" FOREIGN KEY ("lastRunId") REFERENCES "HeartbeatRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentTaskSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "agentId" TEXT NOT NULL,
    "adapterType" TEXT NOT NULL,
    "taskKey" TEXT NOT NULL,
    "sessionParamsJson" TEXT,
    "sessionDisplayId" TEXT,
    "lastRunId" TEXT,
    "lastError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AgentTaskSession_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AgentTaskSession_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AgentTaskSession_lastRunId_fkey" FOREIGN KEY ("lastRunId") REFERENCES "HeartbeatRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HeartbeatRunEvent" (
    "id" BIGINT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "runId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "eventType" TEXT NOT NULL,
    "stream" TEXT,
    "level" TEXT,
    "color" TEXT,
    "message" TEXT,
    "payload" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HeartbeatRunEvent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "HeartbeatRunEvent_runId_fkey" FOREIGN KEY ("runId") REFERENCES "HeartbeatRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "HeartbeatRunEvent_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BudgetIncident" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "policyId" TEXT NOT NULL,
    "scopeType" TEXT NOT NULL,
    "scopeId" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "windowKind" TEXT NOT NULL,
    "windowStart" DATETIME NOT NULL,
    "windowEnd" DATETIME NOT NULL,
    "thresholdType" TEXT NOT NULL,
    "amountLimit" INTEGER NOT NULL,
    "amountObserved" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "approvalId" TEXT,
    "resolvedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BudgetIncident_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "BudgetIncident_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "BudgetPolicy" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BudgetIncident_approvalId_fkey" FOREIGN KEY ("approvalId") REFERENCES "Approval" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CompanySkill" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "markdown" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL DEFAULT 'local_path',
    "sourceLocator" TEXT,
    "sourceRef" TEXT,
    "trustLevel" TEXT NOT NULL DEFAULT 'markdown_only',
    "compatibility" TEXT NOT NULL DEFAULT 'compatible',
    "fileInventory" TEXT NOT NULL DEFAULT '[]',
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CompanySkill_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExecutionWorkspace" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "projectId" TEXT,
    "sourceTaskId" TEXT,
    "mode" TEXT NOT NULL,
    "strategyType" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "cwd" TEXT,
    "repoUrl" TEXT,
    "baseRef" TEXT,
    "branchName" TEXT,
    "providerType" TEXT NOT NULL DEFAULT 'local_fs',
    "providerRef" TEXT,
    "derivedFromWorkspaceId" TEXT,
    "lastUsedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" DATETIME,
    "cleanupEligibleAt" DATETIME,
    "cleanupReason" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ExecutionWorkspace_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ExecutionWorkspace_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ExecutionWorkspace_sourceTaskId_fkey" FOREIGN KEY ("sourceTaskId") REFERENCES "AgentTask" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ExecutionWorkspace_derivedFromWorkspaceId_fkey" FOREIGN KEY ("derivedFromWorkspaceId") REFERENCES "ExecutionWorkspace" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BranchTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchKey" TEXT NOT NULL,
    "branchName" TEXT NOT NULL,
    "documents" TEXT NOT NULL,
    "agents" TEXT NOT NULL,
    "departments" TEXT NOT NULL,
    "projects" TEXT NOT NULL,
    "keywords" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Employee" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "jobTitle" TEXT,
    "departmentId" TEXT,
    "managerId" TEXT,
    "jobPositionId" TEXT,
    "contactId" TEXT,
    "userId" TEXT,
    "startDate" DATETIME,
    "address" TEXT,
    "emergencyContact" TEXT,
    "emergencyPhone" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "avatar" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Employee_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Employee_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "Employee" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Employee_jobPositionId_fkey" FOREIGN KEY ("jobPositionId") REFERENCES "JobPosition" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Employee_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Employee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "JobPosition" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "departmentId" TEXT,
    "description" TEXT,
    "requirements" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "employeeCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "JobPosition_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EmployeeSkill" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employeeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'beginner',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EmployeeSkill_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CrmStage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL DEFAULT 1,
    "isWon" BOOLEAN NOT NULL DEFAULT false,
    "rottingThresholdDays" INTEGER NOT NULL DEFAULT 0,
    "requirements" TEXT,
    "fold" BOOLEAN NOT NULL DEFAULT false,
    "color" TEXT NOT NULL DEFAULT '#6366F1',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CrmTeam" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "assignmentEnabled" BOOLEAN NOT NULL DEFAULT false,
    "assignmentOptout" BOOLEAN NOT NULL DEFAULT false,
    "assignmentDomain" TEXT,
    "useLeads" BOOLEAN NOT NULL DEFAULT true,
    "useOpportunities" BOOLEAN NOT NULL DEFAULT true,
    "userId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CrmTeam_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CrmTeamMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "crmTeamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "assignmentOptout" BOOLEAN NOT NULL DEFAULT false,
    "assignmentMax" INTEGER NOT NULL DEFAULT 30,
    "assignmentDomain" TEXT,
    "assignmentDomainPreferred" TEXT,
    "leadDayCount" INTEGER NOT NULL DEFAULT 0,
    "leadMonthCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CrmTeamMember_crmTeamId_fkey" FOREIGN KEY ("crmTeamId") REFERENCES "CrmTeam" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CrmTeamMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CrmLostReason" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CrmTag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#3B82F6',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "CrmActivity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leadId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'call',
    "summary" TEXT NOT NULL,
    "note" TEXT,
    "dueDate" DATETIME NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CrmActivity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "CrmLead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CrmLead" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'lead',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "stageId" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT '0',
    "color" INTEGER NOT NULL DEFAULT 0,
    "tags" TEXT NOT NULL DEFAULT '',
    "expectedRevenue" REAL NOT NULL DEFAULT 0,
    "probability" REAL NOT NULL DEFAULT 10,
    "automatedProbability" REAL NOT NULL DEFAULT 10,
    "recurringRevenue" REAL NOT NULL DEFAULT 0,
    "recurringPlanMonths" INTEGER NOT NULL DEFAULT 0,
    "contactId" TEXT,
    "contactName" TEXT,
    "partnerName" TEXT,
    "email" TEXT,
    "emailNormalized" TEXT,
    "phone" TEXT,
    "mobile" TEXT,
    "website" TEXT,
    "function" TEXT,
    "street" TEXT,
    "street2" TEXT,
    "city" TEXT,
    "zip" TEXT,
    "state" TEXT,
    "country" TEXT,
    "userId" TEXT NOT NULL,
    "teamId" TEXT,
    "source" TEXT,
    "medium" TEXT,
    "campaign" TEXT,
    "dateOpen" DATETIME,
    "dateClosed" DATETIME,
    "dateConversion" DATETIME,
    "dateDeadline" DATETIME,
    "dateLastActivity" DATETIME,
    "dateLastStageUpdate" DATETIME,
    "wonStatus" TEXT NOT NULL DEFAULT 'pending',
    "lostReasonId" TEXT,
    "description" TEXT,
    "referred" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CrmLead_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "CrmStage" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CrmLead_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CrmLead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CrmLead_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "CrmTeam" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CrmLead_lostReasonId_fkey" FOREIGN KEY ("lostReasonId") REFERENCES "CrmLostReason" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlatformModule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "version" TEXT NOT NULL DEFAULT '1.0.0',
    "description" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT 'custom',
    "manifest" TEXT NOT NULL DEFAULT '{}',
    "state" TEXT NOT NULL DEFAULT 'installed',
    "entityType" TEXT,
    "entityIds" TEXT NOT NULL DEFAULT '[]',
    "parentId" TEXT,
    "isTemplate" BOOLEAN NOT NULL DEFAULT false,
    "templateId" TEXT,
    "userId" TEXT NOT NULL,
    "installedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PlatformModule_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "PlatformModule" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PlatformModule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ModuleVersion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "moduleId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "changelog" TEXT NOT NULL DEFAULT '',
    "manifest" TEXT NOT NULL DEFAULT '{}',
    "dataSnapshot" TEXT NOT NULL DEFAULT '{}',
    "migrationType" TEXT NOT NULL DEFAULT 'none',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ModuleVersion_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "PlatformModule" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'person',
    "isCompany" BOOLEAN NOT NULL DEFAULT false,
    "title" TEXT,
    "jobTitle" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "mobile" TEXT,
    "website" TEXT,
    "street" TEXT,
    "street2" TEXT,
    "city" TEXT,
    "zip" TEXT,
    "state" TEXT,
    "country" TEXT,
    "vatNumber" TEXT,
    "companyRegistry" TEXT,
    "ref" TEXT,
    "isCustomer" BOOLEAN NOT NULL DEFAULT false,
    "isSupplier" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT NOT NULL DEFAULT '',
    "color" INTEGER NOT NULL DEFAULT 0,
    "parentId" TEXT,
    "notes" TEXT,
    "avatar" TEXT,
    "userId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Contact_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "number" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'invoice',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "contactId" TEXT,
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT,
    "customerAddress" TEXT,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" DATETIME,
    "amountUntaxed" REAL NOT NULL DEFAULT 0,
    "amountTax" REAL NOT NULL DEFAULT 0,
    "amountTotal" REAL NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "notes" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Invoice_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Invoice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InvoiceLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invoiceId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" REAL NOT NULL DEFAULT 1,
    "unitPrice" REAL NOT NULL DEFAULT 0,
    "taxPercent" REAL NOT NULL DEFAULT 21,
    "subtotal" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InvoiceLine_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invoiceId" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "method" TEXT NOT NULL DEFAULT 'bank',
    "reference" TEXT,
    "status" TEXT NOT NULL DEFAULT 'confirmed',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InvoiceSequence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "prefix" TEXT NOT NULL DEFAULT 'INV',
    "year" INTEGER NOT NULL,
    "nextNumber" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "EmailCampaign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyHtml" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "scheduledDate" DATETIME,
    "sentDate" DATETIME,
    "contactListId" TEXT,
    "userId" TEXT NOT NULL,
    "replyTo" TEXT,
    "senderName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EmailCampaign_contactListId_fkey" FOREIGN KEY ("contactListId") REFERENCES "ContactList" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ContactList" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "EmailContact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "listId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'subscribed',
    "subscribedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unsubscribedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EmailContact_listId_fkey" FOREIGN KEY ("listId") REFERENCES "ContactList" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EmailTrace" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "campaignId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'sent',
    "sentAt" DATETIME,
    "openedAt" DATETIME,
    "clickedAt" DATETIME,
    "errorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmailTrace_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "EmailCampaign" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EmailTrace_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "EmailContact" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CalendarEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "start" DATETIME NOT NULL,
    "stop" DATETIME NOT NULL,
    "allDay" BOOLEAN NOT NULL DEFAULT false,
    "location" TEXT,
    "privacy" TEXT NOT NULL DEFAULT 'public',
    "status" TEXT NOT NULL DEFAULT 'confirmed',
    "showAs" TEXT NOT NULL DEFAULT 'busy',
    "color" TEXT,
    "recurrenceRule" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CalendarEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CalendarAttendee" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "userId" TEXT,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "status" TEXT NOT NULL DEFAULT 'needsAction',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CalendarAttendee_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "CalendarEvent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CalendarAttendee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SaleOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "number" TEXT NOT NULL,
    "contactId" TEXT,
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT,
    "customerAddress" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "dateOrder" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validityDate" DATETIME,
    "paymentTerms" TEXT,
    "amountUntaxed" REAL NOT NULL DEFAULT 0,
    "amountTax" REAL NOT NULL DEFAULT 0,
    "amountTotal" REAL NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "notes" TEXT,
    "clientOrderRef" TEXT,
    "invoiceId" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SaleOrder_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SaleOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SaleOrderLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL DEFAULT 10,
    "productName" TEXT NOT NULL,
    "description" TEXT,
    "quantity" REAL NOT NULL DEFAULT 1,
    "unitPrice" REAL NOT NULL DEFAULT 0,
    "taxPercent" REAL NOT NULL DEFAULT 21,
    "discount" REAL NOT NULL DEFAULT 0,
    "subtotal" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SaleOrderLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "SaleOrder" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SaleOrderSequence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "prefix" TEXT NOT NULL DEFAULT 'SO',
    "year" INTEGER NOT NULL,
    "nextNumber" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "InventoryProduct" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "description" TEXT,
    "category" TEXT NOT NULL DEFAULT 'Algemeen',
    "unitPrice" REAL NOT NULL DEFAULT 0,
    "costPrice" REAL NOT NULL DEFAULT 0,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "minStock" INTEGER NOT NULL DEFAULT 0,
    "unit" TEXT NOT NULL DEFAULT 'stuks',
    "weight" REAL,
    "imageUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "StockMove" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'in',
    "quantity" INTEGER NOT NULL,
    "fromLocationId" TEXT,
    "toLocationId" TEXT,
    "reference" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StockMove_productId_fkey" FOREIGN KEY ("productId") REFERENCES "InventoryProduct" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StockMove_fromLocationId_fkey" FOREIGN KEY ("fromLocationId") REFERENCES "StockLocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "StockMove_toLocationId_fkey" FOREIGN KEY ("toLocationId") REFERENCES "StockLocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StockLocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'internal',
    "parentId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StockLocation_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "StockLocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WebPage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "pageType" TEXT NOT NULL DEFAULT 'page',
    "metaTitle" TEXT,
    "metaDescription" TEXT,
    "userId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "WebProduct" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "price" REAL NOT NULL DEFAULT 0,
    "comparePrice" REAL,
    "images" TEXT NOT NULL DEFAULT '[]',
    "categoryId" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WebProduct_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "WebCategory" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WebCategory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "parentId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WebCategory_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "WebCategory" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WebCart" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "userId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "WebCartItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cartId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitPrice" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WebCartItem_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "WebCart" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WebCartItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "WebProduct" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WebOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderNumber" TEXT NOT NULL,
    "cartId" TEXT NOT NULL,
    "contactId" TEXT,
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT,
    "customerPhone" TEXT,
    "shippingAddress" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "notes" TEXT,
    "userId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WebOrder_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "WebCart" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WebOrder_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WebOrderSequence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "prefix" TEXT NOT NULL DEFAULT 'WEB',
    "year" INTEGER NOT NULL,
    "nextNumber" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "BillOfMaterials" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "quantity" REAL NOT NULL DEFAULT 1,
    "unit" TEXT NOT NULL DEFAULT 'stuks',
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "BomLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bomId" TEXT NOT NULL,
    "componentName" TEXT NOT NULL,
    "quantity" REAL NOT NULL DEFAULT 1,
    "unit" TEXT NOT NULL DEFAULT 'stuks',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BomLine_bomId_fkey" FOREIGN KEY ("bomId") REFERENCES "BillOfMaterials" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ManufacturingOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "number" TEXT NOT NULL,
    "bomId" TEXT,
    "productName" TEXT NOT NULL,
    "quantity" REAL NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "priority" TEXT NOT NULL DEFAULT '0',
    "plannedStart" DATETIME,
    "plannedEnd" DATETIME,
    "actualStart" DATETIME,
    "actualEnd" DATETIME,
    "userId" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ManufacturingOrder_bomId_fkey" FOREIGN KEY ("bomId") REFERENCES "BillOfMaterials" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ManufacturingOrderSequence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "prefix" TEXT NOT NULL DEFAULT 'MO',
    "year" INTEGER NOT NULL,
    "nextNumber" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PosSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'opened',
    "openingBalance" REAL NOT NULL DEFAULT 0,
    "closingBalance" REAL,
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" DATETIME,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PosOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "contactId" TEXT,
    "customerName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "amountTotal" REAL NOT NULL DEFAULT 0,
    "amountPaid" REAL NOT NULL DEFAULT 0,
    "paymentMethod" TEXT NOT NULL DEFAULT 'cash',
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PosOrder_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "PosSession" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PosOrder_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PosOrderLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "quantity" REAL NOT NULL DEFAULT 1,
    "unitPrice" REAL NOT NULL DEFAULT 0,
    "discount" REAL NOT NULL DEFAULT 0,
    "subtotal" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PosOrderLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "PosOrder" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PosOrderSequence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "prefix" TEXT NOT NULL DEFAULT 'POS',
    "year" INTEGER NOT NULL,
    "nextNumber" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Vehicle" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "licensePlate" TEXT,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "year" INTEGER,
    "fuelType" TEXT NOT NULL DEFAULT 'diesel',
    "mileage" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "driverName" TEXT,
    "acquisitionDate" DATETIME,
    "notes" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "VehicleLogFuel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vehicleId" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fuelQuantity" REAL NOT NULL,
    "pricePerUnit" REAL NOT NULL DEFAULT 0,
    "totalCost" REAL NOT NULL DEFAULT 0,
    "mileage" INTEGER,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "VehicleLogFuel_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VehicleLogService" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vehicleId" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serviceType" TEXT NOT NULL,
    "description" TEXT,
    "cost" REAL NOT NULL DEFAULT 0,
    "vendor" TEXT,
    "mileage" INTEGER,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "VehicleLogService_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppToggle" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "appId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "icon" TEXT NOT NULL DEFAULT '',
    "href" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT 'apps',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Company_issuePrefix_key" ON "Company"("issuePrefix");

-- CreateIndex
CREATE UNIQUE INDEX "ChatSession_shareId_key" ON "ChatSession"("shareId");

-- CreateIndex
CREATE INDEX "Agent_companyId_status_idx" ON "Agent"("companyId", "status");

-- CreateIndex
CREATE INDEX "Agent_companyId_reportsTo_idx" ON "Agent"("companyId", "reportsTo");

-- CreateIndex
CREATE INDEX "AgentTask_companyId_idx" ON "AgentTask"("companyId");

-- CreateIndex
CREATE INDEX "AgentTask_goalId_idx" ON "AgentTask"("goalId");

-- CreateIndex
CREATE INDEX "AgentTask_originKind_idx" ON "AgentTask"("originKind");

-- CreateIndex
CREATE INDEX "AgentTask_checkoutRunId_idx" ON "AgentTask"("checkoutRunId");

-- CreateIndex
CREATE INDEX "AgentTask_kanbanTaskId_idx" ON "AgentTask"("kanbanTaskId");

-- CreateIndex
CREATE INDEX "AgentTask_status_idx" ON "AgentTask"("status");

-- CreateIndex
CREATE INDEX "KanbanTask_partnerId_idx" ON "KanbanTask"("partnerId");

-- CreateIndex
CREATE INDEX "KanbanTask_milestoneId_idx" ON "KanbanTask"("milestoneId");

-- CreateIndex
CREATE INDEX "KanbanTask_state_idx" ON "KanbanTask"("state");

-- CreateIndex
CREATE UNIQUE INDEX "AppSettings_key_key" ON "AppSettings"("key");

-- CreateIndex
CREATE UNIQUE INDEX "ModelConfig_modelId_key" ON "ModelConfig"("modelId");

-- CreateIndex
CREATE UNIQUE INDEX "MessageDocumentTag_messageId_knowledgeFileId_key" ON "MessageDocumentTag"("messageId", "knowledgeFileId");

-- CreateIndex
CREATE INDEX "ProviderConnection_userId_provider_idx" ON "ProviderConnection"("userId", "provider");

-- CreateIndex
CREATE INDEX "ProviderConnection_userId_provider_isActive_idx" ON "ProviderConnection"("userId", "provider", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderConnection_userId_profileId_key" ON "ProviderConnection"("userId", "profileId");

-- CreateIndex
CREATE INDEX "AccessGrant_resourceType_resourceId_idx" ON "AccessGrant"("resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "AccessGrant_principalType_principalId_idx" ON "AccessGrant"("principalType", "principalId");

-- CreateIndex
CREATE UNIQUE INDEX "AccessGrant_resourceType_resourceId_principalType_principalId_permission_key" ON "AccessGrant"("resourceType", "resourceId", "principalType", "principalId", "permission");

-- CreateIndex
CREATE INDEX "Notification_userId_read_idx" ON "Notification"("userId", "read");

-- CreateIndex
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Department_slug_key" ON "Department"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Project_prefix_key" ON "Project"("prefix");

-- CreateIndex
CREATE INDEX "Project_contactId_idx" ON "Project"("contactId");

-- CreateIndex
CREATE INDEX "Project_crmLeadId_idx" ON "Project"("crmLeadId");

-- CreateIndex
CREATE INDEX "Project_managerId_idx" ON "Project"("managerId");

-- CreateIndex
CREATE INDEX "ProjectMilestone_projectId_deadline_idx" ON "ProjectMilestone"("projectId", "deadline");

-- CreateIndex
CREATE INDEX "ProjectMilestone_projectId_isReached_idx" ON "ProjectMilestone"("projectId", "isReached");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMember_projectId_userId_key" ON "ProjectMember"("projectId", "userId");

-- CreateIndex
CREATE INDEX "AgentCheckpoint_userId_createdAt_idx" ON "AgentCheckpoint"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentCheckpoint_agentTaskId_idx" ON "AgentCheckpoint"("agentTaskId");

-- CreateIndex
CREATE INDEX "AgentCheckpoint_entityType_entityId_idx" ON "AgentCheckpoint"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "SessionAuditEntry_userId_createdAt_idx" ON "SessionAuditEntry"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "SessionAuditEntry_action_idx" ON "SessionAuditEntry"("action");

-- CreateIndex
CREATE INDEX "SessionAuditEntry_entityType_entityId_idx" ON "SessionAuditEntry"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "ClientSandboxConfig_userId_key" ON "ClientSandboxConfig"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Plugin_name_key" ON "Plugin"("name");

-- CreateIndex
CREATE INDEX "Plugin_enabled_idx" ON "Plugin"("enabled");

-- CreateIndex
CREATE UNIQUE INDEX "McpServer_name_key" ON "McpServer"("name");

-- CreateIndex
CREATE INDEX "McpServer_isEnabled_idx" ON "McpServer"("isEnabled");

-- CreateIndex
CREATE INDEX "Goal_companyId_idx" ON "Goal"("companyId");

-- CreateIndex
CREATE INDEX "Goal_ownerAgentId_idx" ON "Goal"("ownerAgentId");

-- CreateIndex
CREATE INDEX "Goal_parentId_idx" ON "Goal"("parentId");

-- CreateIndex
CREATE INDEX "Approval_companyId_idx" ON "Approval"("companyId");

-- CreateIndex
CREATE INDEX "Approval_status_idx" ON "Approval"("status");

-- CreateIndex
CREATE INDEX "Approval_requestedByAgentId_idx" ON "Approval"("requestedByAgentId");

-- CreateIndex
CREATE INDEX "CostEvent_companyId_occurredAt_idx" ON "CostEvent"("companyId", "occurredAt");

-- CreateIndex
CREATE INDEX "CostEvent_agentId_occurredAt_idx" ON "CostEvent"("agentId", "occurredAt");

-- CreateIndex
CREATE INDEX "CostEvent_agentTaskId_idx" ON "CostEvent"("agentTaskId");

-- CreateIndex
CREATE INDEX "CostEvent_provider_occurredAt_idx" ON "CostEvent"("provider", "occurredAt");

-- CreateIndex
CREATE INDEX "Routine_companyId_idx" ON "Routine"("companyId");

-- CreateIndex
CREATE INDEX "Routine_assigneeAgentId_idx" ON "Routine"("assigneeAgentId");

-- CreateIndex
CREATE INDEX "Routine_status_idx" ON "Routine"("status");

-- CreateIndex
CREATE INDEX "Routine_goalId_idx" ON "Routine"("goalId");

-- CreateIndex
CREATE INDEX "RoutineTrigger_companyId_idx" ON "RoutineTrigger"("companyId");

-- CreateIndex
CREATE INDEX "RoutineTrigger_routineId_idx" ON "RoutineTrigger"("routineId");

-- CreateIndex
CREATE INDEX "RoutineTrigger_nextRunAt_idx" ON "RoutineTrigger"("nextRunAt");

-- CreateIndex
CREATE INDEX "HeartbeatRun_companyId_createdAt_idx" ON "HeartbeatRun"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "HeartbeatRun_agentId_startedAt_idx" ON "HeartbeatRun"("agentId", "startedAt");

-- CreateIndex
CREATE INDEX "HeartbeatRun_status_idx" ON "HeartbeatRun"("status");

-- CreateIndex
CREATE INDEX "HeartbeatRun_wakeupRequestId_idx" ON "HeartbeatRun"("wakeupRequestId");

-- CreateIndex
CREATE INDEX "WakeupRequest_companyId_requestedAt_idx" ON "WakeupRequest"("companyId", "requestedAt");

-- CreateIndex
CREATE INDEX "WakeupRequest_agentId_status_idx" ON "WakeupRequest"("agentId", "status");

-- CreateIndex
CREATE INDEX "WakeupRequest_requestedAt_idx" ON "WakeupRequest"("requestedAt");

-- CreateIndex
CREATE INDEX "WakeupRequest_idempotencyKey_idx" ON "WakeupRequest"("idempotencyKey");

-- CreateIndex
CREATE INDEX "BudgetPolicy_companyId_isActive_idx" ON "BudgetPolicy"("companyId", "isActive");

-- CreateIndex
CREATE INDEX "BudgetPolicy_agentId_isActive_idx" ON "BudgetPolicy"("agentId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "BudgetPolicy_agentId_windowKind_key" ON "BudgetPolicy"("agentId", "windowKind");

-- CreateIndex
CREATE INDEX "ApprovalComment_companyId_idx" ON "ApprovalComment"("companyId");

-- CreateIndex
CREATE INDEX "ApprovalComment_approvalId_idx" ON "ApprovalComment"("approvalId");

-- CreateIndex
CREATE INDEX "ApprovalComment_authorAgentId_idx" ON "ApprovalComment"("authorAgentId");

-- CreateIndex
CREATE INDEX "AgentActivityLog_companyId_createdAt_idx" ON "AgentActivityLog"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentActivityLog_agentId_createdAt_idx" ON "AgentActivityLog"("agentId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentActivityLog_agentTaskId_idx" ON "AgentActivityLog"("agentTaskId");

-- CreateIndex
CREATE INDEX "AgentActivityLog_entityType_entityId_idx" ON "AgentActivityLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AgentActivityLog_createdAt_idx" ON "AgentActivityLog"("createdAt");

-- CreateIndex
CREATE INDEX "AgentMemory_companyId_idx" ON "AgentMemory"("companyId");

-- CreateIndex
CREATE INDEX "AgentMemory_agentId_idx" ON "AgentMemory"("agentId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentMemory_agentId_key_key" ON "AgentMemory"("agentId", "key");

-- CreateIndex
CREATE INDEX "AgentRuntimeState_companyId_agentId_idx" ON "AgentRuntimeState"("companyId", "agentId");

-- CreateIndex
CREATE INDEX "AgentRuntimeState_companyId_updatedAt_idx" ON "AgentRuntimeState"("companyId", "updatedAt");

-- CreateIndex
CREATE INDEX "AgentTaskSession_companyId_agentId_updatedAt_idx" ON "AgentTaskSession"("companyId", "agentId", "updatedAt");

-- CreateIndex
CREATE INDEX "AgentTaskSession_companyId_taskKey_updatedAt_idx" ON "AgentTaskSession"("companyId", "taskKey", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AgentTaskSession_companyId_agentId_adapterType_taskKey_key" ON "AgentTaskSession"("companyId", "agentId", "adapterType", "taskKey");

-- CreateIndex
CREATE INDEX "HeartbeatRunEvent_runId_seq_idx" ON "HeartbeatRunEvent"("runId", "seq");

-- CreateIndex
CREATE INDEX "HeartbeatRunEvent_companyId_runId_idx" ON "HeartbeatRunEvent"("companyId", "runId");

-- CreateIndex
CREATE INDEX "HeartbeatRunEvent_companyId_createdAt_idx" ON "HeartbeatRunEvent"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "BudgetIncident_companyId_status_idx" ON "BudgetIncident"("companyId", "status");

-- CreateIndex
CREATE INDEX "BudgetIncident_companyId_scopeType_scopeId_status_idx" ON "BudgetIncident"("companyId", "scopeType", "scopeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "BudgetIncident_policyId_windowStart_thresholdType_key" ON "BudgetIncident"("policyId", "windowStart", "thresholdType");

-- CreateIndex
CREATE INDEX "CompanySkill_companyId_name_idx" ON "CompanySkill"("companyId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "CompanySkill_companyId_key_key" ON "CompanySkill"("companyId", "key");

-- CreateIndex
CREATE INDEX "ExecutionWorkspace_companyId_projectId_status_idx" ON "ExecutionWorkspace"("companyId", "projectId", "status");

-- CreateIndex
CREATE INDEX "ExecutionWorkspace_companyId_sourceTaskId_idx" ON "ExecutionWorkspace"("companyId", "sourceTaskId");

-- CreateIndex
CREATE INDEX "ExecutionWorkspace_companyId_lastUsedAt_idx" ON "ExecutionWorkspace"("companyId", "lastUsedAt");

-- CreateIndex
CREATE INDEX "ExecutionWorkspace_companyId_branchName_idx" ON "ExecutionWorkspace"("companyId", "branchName");

-- CreateIndex
CREATE UNIQUE INDEX "BranchTemplate_branchKey_key" ON "BranchTemplate"("branchKey");

-- CreateIndex
CREATE INDEX "Employee_departmentId_idx" ON "Employee"("departmentId");

-- CreateIndex
CREATE INDEX "Employee_managerId_idx" ON "Employee"("managerId");

-- CreateIndex
CREATE INDEX "Employee_status_idx" ON "Employee"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_userId_key" ON "Employee"("userId");

-- CreateIndex
CREATE INDEX "JobPosition_departmentId_idx" ON "JobPosition"("departmentId");

-- CreateIndex
CREATE INDEX "JobPosition_status_idx" ON "JobPosition"("status");

-- CreateIndex
CREATE INDEX "EmployeeSkill_employeeId_idx" ON "EmployeeSkill"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeSkill_employeeId_name_key" ON "EmployeeSkill"("employeeId", "name");

-- CreateIndex
CREATE INDEX "CrmTeam_active_idx" ON "CrmTeam"("active");

-- CreateIndex
CREATE INDEX "CrmTeam_userId_idx" ON "CrmTeam"("userId");

-- CreateIndex
CREATE INDEX "CrmTeamMember_userId_idx" ON "CrmTeamMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CrmTeamMember_crmTeamId_userId_key" ON "CrmTeamMember"("crmTeamId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "CrmTag_name_key" ON "CrmTag"("name");

-- CreateIndex
CREATE INDEX "CrmActivity_leadId_idx" ON "CrmActivity"("leadId");

-- CreateIndex
CREATE INDEX "CrmActivity_userId_dueDate_idx" ON "CrmActivity"("userId", "dueDate");

-- CreateIndex
CREATE INDEX "CrmLead_stageId_idx" ON "CrmLead"("stageId");

-- CreateIndex
CREATE INDEX "CrmLead_userId_idx" ON "CrmLead"("userId");

-- CreateIndex
CREATE INDEX "CrmLead_teamId_idx" ON "CrmLead"("teamId");

-- CreateIndex
CREATE INDEX "CrmLead_wonStatus_idx" ON "CrmLead"("wonStatus");

-- CreateIndex
CREATE INDEX "CrmLead_type_idx" ON "CrmLead"("type");

-- CreateIndex
CREATE INDEX "CrmLead_priority_createdAt_idx" ON "CrmLead"("priority", "createdAt");

-- CreateIndex
CREATE INDEX "CrmLead_contactId_idx" ON "CrmLead"("contactId");

-- CreateIndex
CREATE INDEX "CrmLead_emailNormalized_idx" ON "CrmLead"("emailNormalized");

-- CreateIndex
CREATE UNIQUE INDEX "PlatformModule_name_key" ON "PlatformModule"("name");

-- CreateIndex
CREATE INDEX "PlatformModule_userId_state_idx" ON "PlatformModule"("userId", "state");

-- CreateIndex
CREATE INDEX "PlatformModule_category_idx" ON "PlatformModule"("category");

-- CreateIndex
CREATE INDEX "ModuleVersion_moduleId_version_idx" ON "ModuleVersion"("moduleId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "ModuleVersion_moduleId_version_key" ON "ModuleVersion"("moduleId", "version");

-- CreateIndex
CREATE INDEX "Contact_userId_idx" ON "Contact"("userId");

-- CreateIndex
CREATE INDEX "Contact_type_idx" ON "Contact"("type");

-- CreateIndex
CREATE INDEX "Contact_isCustomer_idx" ON "Contact"("isCustomer");

-- CreateIndex
CREATE INDEX "Contact_isSupplier_idx" ON "Contact"("isSupplier");

-- CreateIndex
CREATE INDEX "Contact_parentId_idx" ON "Contact"("parentId");

-- CreateIndex
CREATE INDEX "Contact_active_idx" ON "Contact"("active");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_number_key" ON "Invoice"("number");

-- CreateIndex
CREATE INDEX "Invoice_userId_idx" ON "Invoice"("userId");

-- CreateIndex
CREATE INDEX "Invoice_status_idx" ON "Invoice"("status");

-- CreateIndex
CREATE INDEX "Invoice_dueDate_idx" ON "Invoice"("dueDate");

-- CreateIndex
CREATE INDEX "Invoice_customerName_idx" ON "Invoice"("customerName");

-- CreateIndex
CREATE INDEX "Invoice_contactId_idx" ON "Invoice"("contactId");

-- CreateIndex
CREATE INDEX "InvoiceLine_invoiceId_idx" ON "InvoiceLine"("invoiceId");

-- CreateIndex
CREATE INDEX "Payment_invoiceId_idx" ON "Payment"("invoiceId");

-- CreateIndex
CREATE INDEX "Payment_status_idx" ON "Payment"("status");

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceSequence_prefix_year_key" ON "InvoiceSequence"("prefix", "year");

-- CreateIndex
CREATE INDEX "EmailCampaign_userId_idx" ON "EmailCampaign"("userId");

-- CreateIndex
CREATE INDEX "EmailCampaign_status_idx" ON "EmailCampaign"("status");

-- CreateIndex
CREATE INDEX "EmailCampaign_contactListId_idx" ON "EmailCampaign"("contactListId");

-- CreateIndex
CREATE INDEX "ContactList_userId_idx" ON "ContactList"("userId");

-- CreateIndex
CREATE INDEX "EmailContact_listId_idx" ON "EmailContact"("listId");

-- CreateIndex
CREATE INDEX "EmailContact_status_idx" ON "EmailContact"("status");

-- CreateIndex
CREATE UNIQUE INDEX "EmailContact_email_listId_key" ON "EmailContact"("email", "listId");

-- CreateIndex
CREATE INDEX "EmailTrace_campaignId_idx" ON "EmailTrace"("campaignId");

-- CreateIndex
CREATE INDEX "EmailTrace_contactId_idx" ON "EmailTrace"("contactId");

-- CreateIndex
CREATE INDEX "EmailTrace_status_idx" ON "EmailTrace"("status");

-- CreateIndex
CREATE INDEX "CalendarEvent_userId_start_idx" ON "CalendarEvent"("userId", "start");

-- CreateIndex
CREATE INDEX "CalendarEvent_start_stop_idx" ON "CalendarEvent"("start", "stop");

-- CreateIndex
CREATE INDEX "CalendarAttendee_eventId_idx" ON "CalendarAttendee"("eventId");

-- CreateIndex
CREATE INDEX "CalendarAttendee_userId_idx" ON "CalendarAttendee"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CalendarAttendee_eventId_email_key" ON "CalendarAttendee"("eventId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "SaleOrder_number_key" ON "SaleOrder"("number");

-- CreateIndex
CREATE INDEX "SaleOrder_userId_idx" ON "SaleOrder"("userId");

-- CreateIndex
CREATE INDEX "SaleOrder_status_idx" ON "SaleOrder"("status");

-- CreateIndex
CREATE INDEX "SaleOrder_dateOrder_idx" ON "SaleOrder"("dateOrder");

-- CreateIndex
CREATE INDEX "SaleOrder_customerName_idx" ON "SaleOrder"("customerName");

-- CreateIndex
CREATE INDEX "SaleOrder_contactId_idx" ON "SaleOrder"("contactId");

-- CreateIndex
CREATE INDEX "SaleOrderLine_orderId_idx" ON "SaleOrderLine"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "SaleOrderSequence_prefix_year_key" ON "SaleOrderSequence"("prefix", "year");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryProduct_sku_key" ON "InventoryProduct"("sku");

-- CreateIndex
CREATE INDEX "InventoryProduct_userId_idx" ON "InventoryProduct"("userId");

-- CreateIndex
CREATE INDEX "InventoryProduct_category_idx" ON "InventoryProduct"("category");

-- CreateIndex
CREATE INDEX "InventoryProduct_isActive_idx" ON "InventoryProduct"("isActive");

-- CreateIndex
CREATE INDEX "StockMove_productId_idx" ON "StockMove"("productId");

-- CreateIndex
CREATE INDEX "StockMove_status_idx" ON "StockMove"("status");

-- CreateIndex
CREATE INDEX "StockMove_type_idx" ON "StockMove"("type");

-- CreateIndex
CREATE INDEX "StockMove_date_idx" ON "StockMove"("date");

-- CreateIndex
CREATE INDEX "StockMove_userId_idx" ON "StockMove"("userId");

-- CreateIndex
CREATE INDEX "StockLocation_type_idx" ON "StockLocation"("type");

-- CreateIndex
CREATE INDEX "StockLocation_parentId_idx" ON "StockLocation"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "WebPage_slug_key" ON "WebPage"("slug");

-- CreateIndex
CREATE INDEX "WebPage_userId_idx" ON "WebPage"("userId");

-- CreateIndex
CREATE INDEX "WebPage_pageType_idx" ON "WebPage"("pageType");

-- CreateIndex
CREATE INDEX "WebPage_isPublished_idx" ON "WebPage"("isPublished");

-- CreateIndex
CREATE UNIQUE INDEX "WebProduct_slug_key" ON "WebProduct"("slug");

-- CreateIndex
CREATE INDEX "WebProduct_userId_idx" ON "WebProduct"("userId");

-- CreateIndex
CREATE INDEX "WebProduct_categoryId_idx" ON "WebProduct"("categoryId");

-- CreateIndex
CREATE INDEX "WebProduct_isPublished_idx" ON "WebProduct"("isPublished");

-- CreateIndex
CREATE INDEX "WebProduct_isFeatured_idx" ON "WebProduct"("isFeatured");

-- CreateIndex
CREATE UNIQUE INDEX "WebCategory_slug_key" ON "WebCategory"("slug");

-- CreateIndex
CREATE INDEX "WebCategory_parentId_idx" ON "WebCategory"("parentId");

-- CreateIndex
CREATE INDEX "WebCart_sessionId_idx" ON "WebCart"("sessionId");

-- CreateIndex
CREATE INDEX "WebCart_userId_idx" ON "WebCart"("userId");

-- CreateIndex
CREATE INDEX "WebCart_status_idx" ON "WebCart"("status");

-- CreateIndex
CREATE INDEX "WebCartItem_cartId_idx" ON "WebCartItem"("cartId");

-- CreateIndex
CREATE INDEX "WebCartItem_productId_idx" ON "WebCartItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "WebOrder_orderNumber_key" ON "WebOrder"("orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "WebOrder_cartId_key" ON "WebOrder"("cartId");

-- CreateIndex
CREATE INDEX "WebOrder_userId_idx" ON "WebOrder"("userId");

-- CreateIndex
CREATE INDEX "WebOrder_status_idx" ON "WebOrder"("status");

-- CreateIndex
CREATE INDEX "WebOrder_createdAt_idx" ON "WebOrder"("createdAt");

-- CreateIndex
CREATE INDEX "WebOrder_contactId_idx" ON "WebOrder"("contactId");

-- CreateIndex
CREATE UNIQUE INDEX "WebOrderSequence_prefix_year_key" ON "WebOrderSequence"("prefix", "year");

-- CreateIndex
CREATE INDEX "BillOfMaterials_userId_idx" ON "BillOfMaterials"("userId");

-- CreateIndex
CREATE INDEX "BillOfMaterials_isActive_idx" ON "BillOfMaterials"("isActive");

-- CreateIndex
CREATE INDEX "BomLine_bomId_idx" ON "BomLine"("bomId");

-- CreateIndex
CREATE UNIQUE INDEX "ManufacturingOrder_number_key" ON "ManufacturingOrder"("number");

-- CreateIndex
CREATE INDEX "ManufacturingOrder_userId_idx" ON "ManufacturingOrder"("userId");

-- CreateIndex
CREATE INDEX "ManufacturingOrder_status_idx" ON "ManufacturingOrder"("status");

-- CreateIndex
CREATE INDEX "ManufacturingOrder_bomId_idx" ON "ManufacturingOrder"("bomId");

-- CreateIndex
CREATE INDEX "ManufacturingOrder_plannedStart_idx" ON "ManufacturingOrder"("plannedStart");

-- CreateIndex
CREATE UNIQUE INDEX "ManufacturingOrderSequence_prefix_year_key" ON "ManufacturingOrderSequence"("prefix", "year");

-- CreateIndex
CREATE INDEX "PosSession_userId_idx" ON "PosSession"("userId");

-- CreateIndex
CREATE INDEX "PosSession_status_idx" ON "PosSession"("status");

-- CreateIndex
CREATE UNIQUE INDEX "PosOrder_number_key" ON "PosOrder"("number");

-- CreateIndex
CREATE INDEX "PosOrder_sessionId_idx" ON "PosOrder"("sessionId");

-- CreateIndex
CREATE INDEX "PosOrder_userId_idx" ON "PosOrder"("userId");

-- CreateIndex
CREATE INDEX "PosOrder_status_idx" ON "PosOrder"("status");

-- CreateIndex
CREATE INDEX "PosOrder_date_idx" ON "PosOrder"("date");

-- CreateIndex
CREATE INDEX "PosOrder_contactId_idx" ON "PosOrder"("contactId");

-- CreateIndex
CREATE INDEX "PosOrderLine_orderId_idx" ON "PosOrderLine"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "PosOrderSequence_prefix_year_key" ON "PosOrderSequence"("prefix", "year");

-- CreateIndex
CREATE INDEX "Vehicle_userId_idx" ON "Vehicle"("userId");

-- CreateIndex
CREATE INDEX "Vehicle_status_idx" ON "Vehicle"("status");

-- CreateIndex
CREATE INDEX "Vehicle_licensePlate_idx" ON "Vehicle"("licensePlate");

-- CreateIndex
CREATE INDEX "VehicleLogFuel_vehicleId_idx" ON "VehicleLogFuel"("vehicleId");

-- CreateIndex
CREATE INDEX "VehicleLogFuel_date_idx" ON "VehicleLogFuel"("date");

-- CreateIndex
CREATE INDEX "VehicleLogService_vehicleId_idx" ON "VehicleLogService"("vehicleId");

-- CreateIndex
CREATE INDEX "VehicleLogService_date_idx" ON "VehicleLogService"("date");

-- CreateIndex
CREATE UNIQUE INDEX "AppToggle_appId_key" ON "AppToggle"("appId");

