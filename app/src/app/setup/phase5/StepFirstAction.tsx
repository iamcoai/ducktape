'use client';

/**
 * Phase 5 Step 11 — First action after onboarding.
 *
 * Dynamic CTA based on completeness:
 * - High (≥70%): "Chat met je team" / "Bekijk je projecten"
 * - Low (<70%): "Vul [sectie] aan" suggestions
 */

import { useRouter } from 'next/navigation';
import { MessageSquare, FolderKanban, BookOpen, BarChart3, Sparkles } from 'lucide-react';
import { useSetupStore } from '@/lib/stores/setup-store';
import { WikiSynthesisCard } from '@/components/onboarding/WikiSynthesisCard';

const ACTIONS = [
  { href: '/chat', icon: MessageSquare, label: 'Chat met je team', description: 'Start een gesprek met je AI medewerkers', color: '#3BA7E0' },
  { href: '/projects', icon: FolderKanban, label: 'Bekijk je projecten', description: 'Zie je kanban boards en taken', color: '#22C55E' },
  { href: '/knowledge', icon: BookOpen, label: 'Open de kennisbank', description: 'Bekijk je documenten en wiki', color: '#2563EB' },
  { href: '/crm', icon: BarChart3, label: 'Bekijk je CRM', description: 'Zie je pipeline en contacten', color: '#14B8A6' },
];

export function StepFirstAction() {
  const _router = useRouter();
  const overallCompleteness = useSetupStore.getState().getOverallCompleteness();

  return (
    <div className="mx-auto max-w-[36rem]">
      {/* Wiki synthese loopt op de achtergrond — toon progress */}
      <WikiSynthesisCard />

      <div className="text-center">
        <div className="mb-[1.5rem]">
          <div className="mb-[0.75rem] flex justify-center">
            <div className="flex h-[4rem] w-[4rem] items-center justify-center rounded-full bg-emerald-100">
              <Sparkles className="h-[2rem] w-[2rem] text-emerald-600" />
            </div>
          </div>
          <h1 className="sf-display text-[2rem]">
            {overallCompleteness >= 0.7
              ? 'Je workspace is klaar!'
              : 'Je workspace is opgezet!'}
          </h1>
          <p className="mt-[0.5rem] text-[0.875rem] text-zinc-500">
            {overallCompleteness >= 0.7
              ? 'Je AI team kent je bedrijf en is klaar om te helpen. Wat wil je als eerste doen?'
              : `Je bedrijf is ${Math.round(overallCompleteness * 100)}% compleet. Je kunt altijd later meer invullen via de instellingen.`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-[0.75rem]">
          {ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.href}
                type="button"
                onClick={() => { window.location.href = action.href; }}
                className="sf-card group flex flex-col items-center p-[1.25rem] text-center transition hover:scale-[1.02]"
                style={{ borderTopColor: action.color }}
              >
                <div
                  className="mb-[0.5rem] flex h-[2.5rem] w-[2.5rem] items-center justify-center rounded-full transition"
                  style={{ background: `${action.color}15` }}
                >
                  <Icon className="h-[1.25rem] w-[1.25rem]" style={{ color: action.color }} />
                </div>
                <div className="text-[0.875rem] font-semibold text-zinc-900">{action.label}</div>
                <div className="mt-[0.125rem] text-[0.75rem] text-zinc-500">{action.description}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
