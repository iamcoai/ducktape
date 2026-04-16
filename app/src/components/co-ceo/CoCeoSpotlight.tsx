'use client';

import { useCoCeo } from './CoCeoProvider';
import { X, ChevronRight } from 'lucide-react';

/**
 * Full-screen spotlight overlay that highlights a UI element
 * with a dark backdrop + glowing cutout + Co-CEO speech bubble.
 */
export function CoCeoSpotlight() {
  const { spotlight, nextSpotlight, closeSpotlight, spotlightIndex, spotlightTotal } = useCoCeo();

  if (!spotlight || !spotlight.rect) return null;

  const { rect, target } = spotlight;
  const pad = 8; // padding around the element

  // Position the tip bubble relative to the target
  const pos = target.position ?? 'bottom';
  const tipStyle: React.CSSProperties = {};
  if (pos === 'bottom') {
    tipStyle.top = rect.bottom + pad + 12;
    tipStyle.left = Math.max(16, rect.left);
  } else if (pos === 'top') {
    tipStyle.bottom = window.innerHeight - rect.top + pad + 12;
    tipStyle.left = Math.max(16, rect.left);
  } else if (pos === 'right') {
    tipStyle.top = rect.top;
    tipStyle.left = rect.right + pad + 12;
  } else {
    tipStyle.top = rect.top;
    tipStyle.right = window.innerWidth - rect.left + pad + 12;
  }

  return (
    <div className="fixed inset-0 z-[200]" onClick={closeSpotlight}>
      {/* Dark backdrop */}
      <div className="absolute inset-0 bg-black/40 transition-opacity duration-300" />

      {/* Glowing highlight around target */}
      <div
        className="absolute rounded-[0.5rem] pointer-events-none"
        style={{
          top: rect.top - pad,
          left: rect.left - pad,
          width: rect.width + pad * 2,
          height: rect.height + pad * 2,
          border: '2px solid #3BA7E0',
          boxShadow: '0 0 24px rgba(59,167,224,0.4), 0 0 48px rgba(59,167,224,0.15), inset 0 0 12px rgba(59,167,224,0.1)',
          background: 'rgba(255,255,255,0.05)',
        }}
      />

      {/* Clear cutout over the target so it's clickable */}
      <div
        className="absolute bg-transparent"
        style={{
          top: rect.top - pad,
          left: rect.left - pad,
          width: rect.width + pad * 2,
          height: rect.height + pad * 2,
          zIndex: 1,
        }}
      />

      {/* Co-CEO speech bubble */}
      <div
        className="absolute max-w-[22rem] z-10"
        style={tipStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="rounded-[0.75rem] p-[1rem] sf-animate-in"
          style={{
            background: 'rgba(255,255,255,0.95)',
            backdropFilter: 'blur(12px)',
            border: '1.5px solid rgba(59,167,224,0.25)',
            boxShadow: '0 8px 32px rgba(59,167,224,0.12), 0 2px 8px rgba(0,0,0,0.06)',
          }}
        >
          {/* Alex avatar + message */}
          <div className="flex gap-[0.75rem]">
            <img
              src="/api/team-image/alex"
              alt="Alex"
              className="w-[2.5rem] h-[2.5rem] rounded-[0.5rem] object-cover object-top shrink-0"
              style={{ border: '2px solid #3BA7E0' }}
            />
            <div className="flex-1 min-w-0">
              <p className="sf-label text-[#3BA7E0] mb-[0.25rem]">Alex</p>
              <p className="text-[0.8125rem] text-[#334155] leading-relaxed">
                {target.message}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between mt-[0.75rem] pt-[0.75rem]" style={{ borderTop: '1px solid rgba(59,167,224,0.1)' }}>
            <span className="text-[0.625rem] text-[#94A3B8] font-medium">
              {spotlightIndex + 1} / {spotlightTotal}
            </span>
            <div className="flex gap-[0.5rem]">
              <button
                onClick={closeSpotlight}
                className="flex items-center gap-[0.25rem] px-[0.5rem] py-[0.25rem] text-[0.6875rem] font-medium text-[#94A3B8] hover:text-[#64748B] transition-colors"
              >
                <X className="h-[0.75rem] w-[0.75rem]" />
                Sluiten
              </button>
              {spotlightIndex < spotlightTotal - 1 && (
                <button
                  onClick={nextSpotlight}
                  className="flex items-center gap-[0.25rem] px-[0.625rem] py-[0.25rem] rounded-[0.375rem] text-[0.6875rem] font-bold text-white"
                  style={{
                    background: '#3BA7E0',
                    boxShadow: '0 2px 6px rgba(59,167,224,0.3)',
                    clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.2rem), calc(100% - 0.2rem) 100%, 0 100%)',
                  }}
                >
                  Volgende
                  <ChevronRight className="h-[0.75rem] w-[0.75rem]" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
