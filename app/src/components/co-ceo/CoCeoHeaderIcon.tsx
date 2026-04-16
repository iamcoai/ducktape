'use client';

import { useCoCeo } from './CoCeoProvider';

/**
 * Alex's avatar icon — rendered INSIDE the AppHeader as a flex item.
 * Clicking toggles the slide-in Co-CEO panel.
 */
const FOUNDER_COLORS = {
  alex: '#3BA7E0',
  linn: '#7ED957',
} as const;

export function CoCeoHeaderIcon() {
  const { isOpen, toggleOpen, showIntro, founderId, hasAlerts } = useCoCeo();
  const color = FOUNDER_COLORS[founderId] || FOUNDER_COLORS.alex;
  const image = `/api/team-image/${founderId}`;

  return (
    <button
      onClick={toggleOpen}
      className="relative group"
      aria-label="Open Co-CEO advisor"
    >
      <div
        className="w-[2rem] h-[2rem] rounded-[0.5rem] overflow-hidden transition-all duration-200 group-hover:scale-110"
        style={{
          border: `2px solid ${color}`,
          boxShadow: isOpen
            ? `0 0 12px ${color}66, 0 0 0 2px ${color}1F`
            : `0 1px 4px ${color}26`,
        }}
      >
        <img
          src={image}
          alt={`${founderId === 'linn' ? 'Linn' : 'Alex'} — Co-CEO`}
          className="w-full h-full object-cover object-top"
        />
      </div>
      {(showIntro || hasAlerts) && !isOpen && (
        <span
          className="absolute -top-[0.125rem] -right-[0.125rem] w-[0.5rem] h-[0.5rem] rounded-full"
          style={{
            background: color,
            boxShadow: `0 0 6px ${color}80`,
            animation: 'sf-pulse-live 2s ease-in-out infinite',
          }}
        />
      )}
    </button>
  );
}
