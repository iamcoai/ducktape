/**
 * Per-user daily portrait spend cap (shared across images + videos).
 * Default cap: $50/day. Bumpable by admin via PATCH /api/portrait-studio/budget.
 */

import { prisma } from '@/lib/prisma';
import type { MediaProvider } from './providers/types';

const DEFAULT_CAP_CENTS = 5000;

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface BudgetSnapshot {
  date: string;
  spentCents: number;
  capCents: number;
  breakdownByProvider: Record<string, number>;
}

export async function getTodayBudget(userId: string): Promise<BudgetSnapshot> {
  const date = todayUtc();
  const row = await prisma.portraitBudget.findUnique({
    where: { userId_date: { userId, date } },
  });
  return {
    date,
    spentCents: row?.spentCents ?? 0,
    capCents: row?.capCents ?? DEFAULT_CAP_CENTS,
    breakdownByProvider:
      (row?.breakdownByProvider as Record<string, number> | null) ?? {},
  };
}

export interface ReserveResult {
  ok: boolean;
  spent: number;
  cap: number;
  exceeded: boolean;
}

export async function reserveBudget(
  userId: string,
  cents: number
): Promise<ReserveResult> {
  const snap = await getTodayBudget(userId);
  const next = snap.spentCents + cents;
  if (next > snap.capCents) {
    return {
      ok: false,
      spent: snap.spentCents,
      cap: snap.capCents,
      exceeded: true,
    };
  }
  return { ok: true, spent: snap.spentCents, cap: snap.capCents, exceeded: false };
}

export async function chargeBudget(
  userId: string,
  cents: number,
  provider: MediaProvider
): Promise<void> {
  const date = todayUtc();
  const existing = await prisma.portraitBudget.findUnique({
    where: { userId_date: { userId, date } },
  });
  const breakdown =
    (existing?.breakdownByProvider as Record<string, number> | null) ?? {};
  breakdown[provider] = (breakdown[provider] ?? 0) + cents;

  await prisma.portraitBudget.upsert({
    where: { userId_date: { userId, date } },
    create: {
      userId,
      date,
      spentCents: cents,
      capCents: DEFAULT_CAP_CENTS,
      breakdownByProvider: breakdown,
    },
    update: {
      spentCents: { increment: cents },
      breakdownByProvider: breakdown,
    },
  });
}

export async function refundBudget(
  userId: string,
  cents: number,
  provider: MediaProvider
): Promise<void> {
  const date = todayUtc();
  const existing = await prisma.portraitBudget.findUnique({
    where: { userId_date: { userId, date } },
  });
  if (!existing) return;
  const breakdown =
    (existing.breakdownByProvider as Record<string, number> | null) ?? {};
  breakdown[provider] = Math.max(0, (breakdown[provider] ?? 0) - cents);
  await prisma.portraitBudget.update({
    where: { userId_date: { userId, date } },
    data: {
      spentCents: Math.max(0, existing.spentCents - cents),
      breakdownByProvider: breakdown,
    },
  });
}

export async function setBudgetCap(
  userId: string,
  capCents: number
): Promise<void> {
  const date = todayUtc();
  await prisma.portraitBudget.upsert({
    where: { userId_date: { userId, date } },
    create: {
      userId,
      date,
      spentCents: 0,
      capCents,
    },
    update: { capCents },
  });
}
