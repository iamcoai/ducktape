export const INBOX_MINE_ISSUE_STATUS_FILTER = [
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'blocked',
  'done',
].join(',');

export type Issue = {
  id: string;
  companyId?: string | null;
  projectId?: string | null;
  projectWorkspaceId?: string | null;
  goalId?: string | null;
  parentId?: string | null;
  ancestors?: IssueAncestor[];
  title: string;
  description?: string | null;
  status: string;
  priority?: string | null;
  updatedAt: string;
  createdAt: string;
  identifier?: string | null;
  isUnreadForMe: boolean;
  lastExternalCommentAt?: string | null;
  agentId?: string | null;
  assigneeAgentId?: string | null;
  assigneeUserId?: string | null;
  checkoutRunId?: string | null;
  executionWorkspaceId?: string | null;
  executionWorkspacePreference?: string | null;
  executionWorkspaceSettings?: Record<string, unknown> | null;
  currentExecutionWorkspace?: Record<string, unknown> | null;
  originKind?: string | null;
  originId?: string | null;
  hiddenAt?: string | null;
  labels?: IssueLabel[];
  labelIds?: string[];
  documentSummaries?: IssueDocumentSummary[];
  legacyPlanDocument?: { key: 'plan'; body: string; source: string } | null;
};

export type IssueAncestor = {
  id: string;
  identifier?: string | null;
  title: string;
  description?: string | null;
  status: string;
  priority?: string | null;
  assigneeAgentId?: string | null;
  assigneeUserId?: string | null;
  projectId?: string | null;
  goalId?: string | null;
};

export type IssueLabel = {
  id: string;
  companyId?: string | null;
  name: string;
  color: string;
  createdAt: string;
  updatedAt: string;
};

export type IssueDocumentSummary = {
  id: string;
  companyId?: string | null;
  issueId: string;
  key: string;
  title: string | null;
  format: string;
  latestRevisionId: string | null;
  latestRevisionNumber: number;
  createdByAgentId: string | null;
  createdByUserId: string | null;
  updatedByAgentId: string | null;
  updatedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type IssueDocument = IssueDocumentSummary & {
  body: string;
};

export type DocumentRevision = {
  id: string;
  companyId?: string | null;
  documentId: string;
  issueId: string;
  key: string;
  revisionNumber: number;
  title: string | null;
  format: string;
  body: string;
  changeSummary?: string | null;
  createdByAgentId: string | null;
  createdByUserId: string | null;
  createdAt: string;
};

export type IssueComment = {
  id: string;
  companyId?: string | null;
  issueId: string;
  authorAgentId: string | null;
  authorUserId: string | null;
  body: string;
  createdAt: string;
  updatedAt: string;
};

export type IssueAttachment = {
  id: string;
  companyId?: string | null;
  issueId: string;
  issueCommentId?: string | null;
  provider: string;
  objectKey: string;
  contentType: string;
  byteSize: number;
  sha256: string;
  originalFilename: string | null;
  createdByAgentId: string | null;
  createdByUserId: string | null;
  createdAt: string;
  updatedAt: string;
  contentPath: string;
};

export type Approval = {
  id: string;
  status: string;
  type: string;
  createdAt: string;
  updatedAt: string;
  requestedByAgentId?: string | null;
  requestedByUserId?: string | null;
  decisionNote?: string | null;
  payload?: Record<string, unknown> | null;
};

export type ApprovalComment = {
  id: string;
  approvalId: string;
  authorAgentId?: string | null;
  authorUserId?: string | null;
  body: string;
  createdAt: string;
  updatedAt: string;
  authorUser?: { id: string; name: string | null; email: string } | null;
  authorAgent?: { id: string; name: string; user?: { id: string; name: string | null; email: string } | null } | null;
};

export type HeartbeatRun = {
  id: string;
  companyId?: string | null;
  agentId: string;
  status: string;
  createdAt: string;
  startedAt?: string | null;
  finishedAt?: string | null;
  agent?: { id: string; name: string } | null;
  error?: string | null;
  stderrExcerpt?: string | null;
  contextSnapshot?: Record<string, unknown> | null;
};

export type JoinRequest = {
  id: string;
  createdAt: string;
  requestType?: 'human' | 'agent' | string;
  agentName?: string | null;
  adapterType?: string | null;
  requestIp?: string | null;
};

export type DashboardSummary = {
  companyId: string;
  agents: {
    active: number;
    running: number;
    paused: number;
    error: number;
  };
  tasks: {
    open: number;
    inProgress: number;
    blocked: number;
    done: number;
  };
  costs: {
    monthSpendCents: number;
    monthBudgetCents: number;
    monthUtilizationPercent: number;
  };
  pendingApprovals: number;
  budgets: {
    activeIncidents: number;
    pendingApprovals: number;
    pausedAgents: number;
    pausedProjects: number;
  };
};

export type Agent = {
  id: string;
  name: string;
  status?: string;
  icon?: string | null;
};

export type ActivityEvent = {
  id: string;
  companyId?: string | null;
  actorType: 'agent' | 'user' | 'system' | string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown> | null;
  createdAt: string;
};
