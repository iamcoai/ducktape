'use client';

import { X } from 'lucide-react';
import type { FallbackEvent } from './hooks/usePortraitSocket';

const PROVIDER_LABELS: Record<string, string> = {
  openai: 'OpenAI',
  'fal-seedream': 'Seedream 4.5',
  'fal-seedance': 'Seedance 2.0',
};

const REASON_LABELS: Record<string, string> = {
  content_policy: 'content policy',
  rate_limit: 'rate limit',
  network_transient: 'netwerk hiccup',
};

export function FallbackToast(props: { event: FallbackEvent; onClose: () => void }) {
  const from = PROVIDER_LABELS[props.event.fromProvider] ?? props.event.fromProvider;
  const to = PROVIDER_LABELS[props.event.toProvider] ?? props.event.toProvider;
  const reason = REASON_LABELS[props.event.reason] ?? props.event.reason;
  return (
    <div
      role="alert"
      className="fixed bottom-[1rem] right-[1rem] max-w-[22rem] rounded-[0.75rem] border border-amber-200 bg-amber-50 p-[0.75rem_1rem] shadow-lg z-50"
    >
      <div className="flex items-start gap-[0.5rem]">
        <div className="flex-1">
          <p className="text-[0.8125rem] font-semibold text-amber-900">
            {from} weigerde — {to} nam het over
          </p>
          <p className="text-[0.75rem] text-amber-800 mt-[0.25rem]">
            Reden: {reason}. Geen extra kosten voor de geweigerde poging.
          </p>
        </div>
        <button
          type="button"
          onClick={props.onClose}
          className="text-amber-700 hover:text-amber-900"
          aria-label="Sluit"
        >
          <X className="h-[1rem] w-[1rem]" />
        </button>
      </div>
    </div>
  );
}
