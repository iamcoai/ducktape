'use client';

import { Lightbulb, ShieldAlert, ShieldCheck, UserPlus } from 'lucide-react';

export const typeLabel: Record<string, string> = {
  hire_agent: 'Hire Agent',
  approve_ceo_strategy: 'CEO Strategy',
  budget_override_required: 'Budget Override',
};

export function approvalLabel(type: string, payload?: Record<string, unknown> | null): string {
  const base = typeLabel[type] ?? type;
  if (type === 'hire_agent' && payload?.name) {
    return `${base}: ${String(payload.name)}`;
  }
  if (type === 'hire_agent' && payload?.agentName) {
    return `${base}: ${String(payload.agentName)}`;
  }
  return base;
}

export const typeIcon: Record<string, typeof UserPlus> = {
  hire_agent: UserPlus,
  approve_ceo_strategy: Lightbulb,
  budget_override_required: ShieldAlert,
};

export const defaultTypeIcon = ShieldCheck;

function euroFromCents(value: unknown) {
  return typeof value === 'number' ? `EUR ${(value / 100).toFixed(2)}` : 'EUR -';
}

export function ApprovalPayloadRenderer({ type, payload }: { type: string; payload: Record<string, unknown> }) {
  if (type === 'budget_override_required') {
    return (
      <div className="mt-2 rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        Limit {euroFromCents(payload.budgetAmount ?? payload.budgetMonthlyCents)} · Observed {euroFromCents(payload.observedAmount ?? payload.spentMonthlyCents)}
      </div>
    );
  }

  if (type === 'hire_agent') {
    return (
      <div className="mt-2 space-y-1 text-xs text-muted-foreground">
        {payload.role ? <p>Role: {String(payload.role)}</p> : null}
        {payload.title ? <p>Title: {String(payload.title)}</p> : null}
        {payload.capabilities ? <p>Capabilities: {String(payload.capabilities)}</p> : null}
      </div>
    );
  }

  return (
    <pre className="mt-2 rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground overflow-x-auto">
      {JSON.stringify(payload, null, 2)}
    </pre>
  );
}
