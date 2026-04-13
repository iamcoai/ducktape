'use client';

import type { ReactNode } from 'react';

export type PluginSlot = {
  id: string;
  pluginKey: string;
  displayName: string;
};

export function usePluginSlots(_params: {
  slotTypes: string[];
  entityType: string;
  companyId?: string | null;
  enabled?: boolean;
}) {
  return { slots: [] as PluginSlot[] };
}

export function PluginSlotOutlet(_props: {
  slotTypes: string[];
  entityType: string;
  context: Record<string, unknown>;
  className?: string;
  itemClassName?: string;
  missingBehavior?: 'placeholder' | 'skip';
}) {
  return null;
}

export function PluginSlotMount(_props: {
  slot: PluginSlot;
  context: Record<string, unknown>;
  missingBehavior?: 'placeholder' | 'skip';
}) {
  return null;
}

export function PluginSlotProvider({ children }: { children: ReactNode }) {
  return children;
}
