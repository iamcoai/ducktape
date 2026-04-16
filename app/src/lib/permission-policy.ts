/**
 * COCREATORS Permission Policy
 *
 * Gebaseerd op claw-code-main/rust/crates/runtime/src/permissions.rs
 *
 * Centraal permission systeem — vervangt alle inline if(role !== ADMIN) checks.
 * Per-tool allow/deny/ask per role. Configureerbaar via Admin panel "Rechten" tab.
 */

import { NextResponse } from 'next/server';

// ---------------------------------------------------------------------------
// Permission modes (direct vertaald vanuit Rust enum — ordening is belangrijk)
// ---------------------------------------------------------------------------

export enum PermissionMode {
  ReadOnly = 0,
  WorkspaceWrite = 1,
  DangerFullAccess = 2,
  Prompt = 3,
  Allow = 4,
}

export function permissionModeLabel(mode: PermissionMode): string {
  switch (mode) {
    case PermissionMode.ReadOnly:       return 'read-only';
    case PermissionMode.WorkspaceWrite: return 'workspace-write';
    case PermissionMode.DangerFullAccess: return 'danger-full-access';
    case PermissionMode.Prompt:         return 'prompt';
    case PermissionMode.Allow:          return 'allow';
  }
}

// ---------------------------------------------------------------------------
// Request / outcome types (vertaald vanuit Rust structs)
// ---------------------------------------------------------------------------

export interface PermissionRequest {
  toolName: string;
  input?: string;
  currentMode: PermissionMode;
  requiredMode: PermissionMode;
}

export type PermissionOutcome =
  | { allowed: true }
  | { allowed: false; reason: string };

export type PermissionPrompter = (request: PermissionRequest) => { allow: true } | { allow: false; reason: string };

// ---------------------------------------------------------------------------
// PermissionPolicy class (vertaald vanuit Rust struct + impl)
// ---------------------------------------------------------------------------

export class PermissionPolicy {
  private readonly activeMode: PermissionMode;
  private readonly toolRequirements: Map<string, PermissionMode>;

  constructor(activeMode: PermissionMode, toolRequirements?: Map<string, PermissionMode>) {
    this.activeMode = activeMode;
    this.toolRequirements = toolRequirements ?? new Map();
  }

  withToolRequirement(toolName: string, requiredMode: PermissionMode): PermissionPolicy {
    const next = new Map(this.toolRequirements);
    next.set(toolName, requiredMode);
    return new PermissionPolicy(this.activeMode, next);
  }

  getActiveMode(): PermissionMode {
    return this.activeMode;
  }

  requiredModeFor(toolName: string): PermissionMode {
    return this.toolRequirements.get(toolName) ?? PermissionMode.DangerFullAccess;
  }

  /**
   * Determine whether the active mode permits running toolName.
   * Optional prompter callback invoked when escalation requires human approval.
   *
   * Logic gelijk aan Rust authorize():
   * - Allow mode bypasses everything
   * - active >= required → granted
   * - Prompt mode or WorkspaceWrite→DangerFullAccess → delegate to prompter
   * - Otherwise → deny
   */
  authorize(toolName: string, input?: string, prompter?: PermissionPrompter): PermissionOutcome {
    const currentMode = this.activeMode;
    const requiredMode = this.requiredModeFor(toolName);

    if (currentMode === PermissionMode.Allow || currentMode >= requiredMode) {
      return { allowed: true };
    }

    const request: PermissionRequest = { toolName, input, currentMode, requiredMode };

    const needsPrompt =
      currentMode === PermissionMode.Prompt ||
      (currentMode === PermissionMode.WorkspaceWrite && requiredMode === PermissionMode.DangerFullAccess);

    if (needsPrompt) {
      if (prompter) {
        const decision = prompter(request);
        if (decision.allow) return { allowed: true };
        return { allowed: false, reason: decision.reason };
      }
      return {
        allowed: false,
        reason: `tool '${toolName}' requires approval to escalate from ${permissionModeLabel(currentMode)} to ${permissionModeLabel(requiredMode)}`,
      };
    }

    return {
      allowed: false,
      reason: `tool '${toolName}' requires ${permissionModeLabel(requiredMode)} permission; current mode is ${permissionModeLabel(currentMode)}`,
    };
  }
}

// ---------------------------------------------------------------------------
// COCREATORS default tool requirements
// Elke API-operatie wordt hier geregistreerd met zijn minimum vereiste mode.
// ---------------------------------------------------------------------------

export const COCREATORS_TOOL_REQUIREMENTS: Record<string, PermissionMode> = {
  // Admin routes — alleen ADMIN (DangerFullAccess)
  'admin:users':           PermissionMode.DangerFullAccess,
  'admin:branding':        PermissionMode.DangerFullAccess,
  'admin:providers':       PermissionMode.DangerFullAccess,
  'admin:openrouter':      PermissionMode.DangerFullAccess,
  'admin:audit-log':       PermissionMode.DangerFullAccess,
  'admin:crawl':           PermissionMode.DangerFullAccess,
  'admin:deploy':          PermissionMode.DangerFullAccess,
  // Auth provider management — alleen ADMIN
  'auth:provider:connect':    PermissionMode.DangerFullAccess,
  'auth:provider:disconnect': PermissionMode.DangerFullAccess,
  'auth:provider:refresh':    PermissionMode.DangerFullAccess,
  'auth:provider:list':       PermissionMode.DangerFullAccess,
  // Paperclip governance — alleen ADMIN
  'paperclip:approvals':   PermissionMode.DangerFullAccess,
  'paperclip:heartbeat':   PermissionMode.DangerFullAccess,
  'paperclip:goals':       PermissionMode.DangerFullAccess,
  // Analytics — alleen ADMIN
  'analytics:read':        PermissionMode.DangerFullAccess,
  // Departments — alleen ADMIN kan aanmaken
  'departments:write':     PermissionMode.DangerFullAccess,
  // Knowledge — lezen voor iedereen, schrijven voor WorkspaceWrite+
  'knowledge:read':        PermissionMode.ReadOnly,
  'knowledge:write':       PermissionMode.WorkspaceWrite,
  // Agents — uitvoeren en aanmaken voor WorkspaceWrite+
  'agent:execute':         PermissionMode.WorkspaceWrite,
  'agent:write':           PermissionMode.WorkspaceWrite,
  'agent:read':            PermissionMode.ReadOnly,
  // Chat
  'chat:read':             PermissionMode.ReadOnly,
  'chat:write':            PermissionMode.WorkspaceWrite,
  // Kanban / tasks
  'kanban:read':           PermissionMode.ReadOnly,
  'kanban:write':          PermissionMode.WorkspaceWrite,
  // Projects
  'projects:read':         PermissionMode.ReadOnly,
  'projects:write':        PermissionMode.WorkspaceWrite,
  // Notifications
  'notifications:read':    PermissionMode.ReadOnly,
  'notifications:write':   PermissionMode.WorkspaceWrite,
  // Settings (own profile)
  'settings:profile':      PermissionMode.WorkspaceWrite,
};

// ---------------------------------------------------------------------------
// Factory: maak policy op basis van user role
// ---------------------------------------------------------------------------

/**
 * Geeft een PermissionPolicy terug voor de opgegeven user role.
 *
 * ADMIN → Allow (volledige toegang, bypasses alle checks)
 * USER met canAccessKnowledge → WorkspaceWrite + knowledge:write toegestaan
 * USER zonder canAccessKnowledge → ReadOnly
 */
export function policyForRole(
  role: string,
  options: { canAccessKnowledge?: boolean; aiEnabled?: boolean } = {}
): PermissionPolicy {
  if (role === 'ADMIN') {
    return new PermissionPolicy(PermissionMode.Allow);
  }

  // Basis USER policy — ReadOnly met workspace-write voor eigen operaties
  let policy = new PermissionPolicy(PermissionMode.WorkspaceWrite);

  // Knowledge schrijven vereist expliciete toestemming
  if (!options.canAccessKnowledge) {
    policy = policy.withToolRequirement('knowledge:write', PermissionMode.DangerFullAccess);
  }

  // Laad default tool requirements
  for (const [tool, mode] of Object.entries(COCREATORS_TOOL_REQUIREMENTS)) {
    policy = policy.withToolRequirement(tool, mode);
  }

  return policy;
}

// ---------------------------------------------------------------------------
// Factory: maak policy voor Paperclip agent (allowedTools JSON field)
// ---------------------------------------------------------------------------

/**
 * Geeft een PermissionPolicy terug voor een Paperclip agent.
 * allowedTools is een JSON string als: ["knowledge:read","agent:execute"]
 * Alleen de genoemde tools krijgen WorkspaceWrite; rest is DangerFullAccess (deny voor agents).
 */
export function policyForAgent(allowedToolsJson: string | null | undefined): PermissionPolicy {
  // Agents starten in ReadOnly; alleen expliciet toegestane tools worden opgegradeerd
  let policy = new PermissionPolicy(PermissionMode.ReadOnly);

  let allowedTools: string[] = [];
  if (allowedToolsJson) {
    try {
      const parsed = JSON.parse(allowedToolsJson);
      if (Array.isArray(parsed)) {
        allowedTools = parsed;
      } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.allowedTools)) {
        allowedTools = parsed.allowedTools;
      }
    } catch {
      // ongeldig JSON → geen extra rechten
    }
  }

  for (const tool of allowedTools) {
    policy = policy.withToolRequirement(tool, PermissionMode.ReadOnly);
  }

  // Standaard tool requirements toepassen als fallback
  for (const [tool, mode] of Object.entries(COCREATORS_TOOL_REQUIREMENTS)) {
    if (!allowedTools.includes(tool)) {
      policy = policy.withToolRequirement(tool, mode);
    }
  }

  return policy;
}

// ---------------------------------------------------------------------------
// API route helper — drop-in vervanging voor inline role checks
// ---------------------------------------------------------------------------

type SessionLike = {
  user?: {
    id?: string;
    role?: string;
    canAccessKnowledge?: boolean;
    aiEnabled?: boolean;
  };
} | null;

/**
 * Controleer of de sessie toegang heeft tot de opgegeven tool.
 *
 * Gebruik in API routes:
 *   const denied = requirePermission(session, 'admin:users');
 *   if (denied) return denied;
 *
 * Geeft null terug als toegang is toegestaan.
 * Geeft een NextResponse (401 of 403) terug als toegang geweigerd.
 */
export function requirePermission(
  session: SessionLike,
  toolName: string
): NextResponse | null {
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Niet ingelogd' }, { status: 401 });
  }

  const policy = policyForRole(session.user.role ?? 'USER', {
    canAccessKnowledge: session.user.canAccessKnowledge,
    aiEnabled: session.user.aiEnabled,
  });

  const outcome = policy.authorize(toolName);
  if (!outcome.allowed) {
    return NextResponse.json(
      { error: 'Geen toegang', reason: outcome.reason },
      { status: 403 }
    );
  }

  return null;
}
