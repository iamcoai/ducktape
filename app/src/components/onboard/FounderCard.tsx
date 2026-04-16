'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { Founder } from '@/lib/onboard/team';

export function FounderCard({
  founder,
  side,
  dimmed,
  onHover,
  onChoose,
}: {
  founder: Founder;
  side: 'left' | 'right';
  dimmed: boolean;
  onHover: () => void;
  onChoose: () => void;
}) {
  const { color } = founder;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoPlayed, setVideoPlayed] = useState(false);

  function handleEnter() {
    onHover();
    if (founder.video && !videoPlayed && videoRef.current) {
      setVideoPlayed(true);
      videoRef.current.currentTime = 0;
      void videoRef.current.play().catch(() => {});
    }
  }

  return (
    <div
      data-side={side}
      onMouseEnter={handleEnter}
      className="onboard-card group relative cursor-pointer overflow-hidden rounded-[0.5rem] border border-zinc-200 bg-white shadow-[0_0.75rem_2rem_rgba(24,24,27,0.06)] backdrop-blur transition-all duration-500 ease-out hover:shadow-[0_1.25rem_3rem_rgba(24,24,27,0.1)]"
      style={{
        opacity: dimmed ? 0.55 : 1,
        filter: dimmed ? 'saturate(0.7) blur(0.5px)' : 'none',
      }}
      onClick={onChoose}
    >
      {/* Accent backlight */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40 transition group-hover:opacity-70"
        style={{
          background: `radial-gradient(circle at ${side === 'left' ? '30%' : '70%'} 40%, ${color.dominant}1F 0%, transparent 65%)`,
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-30 transition group-hover:opacity-50"
        style={{
          background: `radial-gradient(circle at ${side === 'left' ? '70%' : '30%'} 80%, ${color.secondary}18 0%, transparent 55%)`,
        }}
      />

      {/* Shimmer sweep */}
      <div className="sweep" />

      {/* Content layout — portrait on top, compact info below */}
      <div className="relative flex flex-col">
        {/* Character visual */}
        <div
          className="relative w-full overflow-hidden"
          style={{ aspectRatio: '3 / 4', height: 'clamp(22rem, 54vh, 36rem)' }}
        >
          {founder.video ? (
            <video
              ref={videoRef}
              src={`/api/team-clip/${founder.id}`}
              poster={`/api/team-image/${founder.id}`}
              muted
              playsInline
              preload="auto"
              onEnded={() => setVideoPlayed(true)}
              onLoadedMetadata={(e) => {
                try {
                  e.currentTarget.currentTime = 0;
                } catch {}
              }}
              className="absolute inset-0 h-full w-full object-cover object-top"
            />
          ) : (
            <Image
              src={`/api/team-image/${founder.id}`}
              alt={founder.name}
              fill
              sizes="(max-width: 768px) 100vw, 45vw"
              className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              priority
            />
          )}
          {/* Color wash */}
          <div
            className="pointer-events-none absolute inset-0 opacity-20 mix-blend-multiply transition group-hover:opacity-5"
            style={{
              background: `linear-gradient(165deg, ${color.dominant}00 0%, ${color.dominant}33 100%)`,
            }}
          />
          {/* Bottom fade */}
          <div className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-black/75 via-black/35 to-transparent" />
          {/* Corner frame accents */}
          <div
            className="pointer-events-none absolute left-[0.75rem] top-[0.75rem] h-[1.25rem] w-[1.25rem] border-l-2 border-t-2 transition group-hover:h-[1.75rem] group-hover:w-[1.75rem]"
            style={{ borderColor: color.accent }}
          />
          <div
            className="pointer-events-none absolute right-[0.75rem] top-[0.75rem] h-[1.25rem] w-[1.25rem] border-r-2 border-t-2 transition group-hover:h-[1.75rem] group-hover:w-[1.75rem]"
            style={{ borderColor: color.accent }}
          />
          {/* Pronoun badge */}
          <div
            className="onboard-mono absolute right-[0.75rem] top-[2.5rem] rounded-[0.1875rem] border px-[0.5rem] py-[0.125rem] text-[0.5625rem] uppercase tracking-[0.25em] backdrop-blur"
            style={{
              borderColor: color.accent,
              color: color.accent,
              background: 'rgba(255,255,255,0.88)',
            }}
          >
            {founder.pronoun === 'hij' ? 'HIJ · him' : 'ZIJ · her'}
          </div>
          {/* Name plate */}
          <div className="absolute inset-x-0 bottom-0 px-[1.25rem] pb-[1rem] text-white">
            <div
              className="onboard-mono text-[0.625rem] uppercase tracking-[0.3em]"
              style={{ color: color.accent }}
            >
              {founder.role}
            </div>
            <div className="onboard-display text-[2rem] leading-[0.95] md:text-[2.5rem]">
              {founder.name}
            </div>
            <div className="mt-[0.125rem] text-[0.75rem] italic text-white/85">
              &ldquo;{founder.title}&rdquo; · {founder.experience}
            </div>
          </div>
        </div>

        {/* Bio panel */}
        <div className="relative border-t border-zinc-200 bg-white px-[1rem] pt-[0.75rem] pb-[0.875rem]">
          <p className="text-[0.8125rem] leading-[1.45] text-zinc-700">
            {founder.bio}{' '}
            <span
              className="italic text-zinc-500"
              style={{ borderLeft: `2px solid ${color.accent}` }}
            >
              <span className="ml-[0.375rem]">{founder.quote}</span>
            </span>
          </p>

          {/* Stats strip */}
          <div className="mt-[0.625rem] grid grid-cols-4 gap-x-[0.75rem]">
            {founder.stats.map((stat) => (
              <StatBar key={stat.label} stat={stat} color={color.dominant} />
            ))}
          </div>

          {/* Signature moves */}
          <div className="mt-[0.625rem] flex flex-wrap items-center gap-x-[0.375rem] gap-y-[0.25rem]">
            <span className="onboard-mono text-[0.5625rem] uppercase tracking-[0.3em] text-zinc-500">
              Moves:
            </span>
            {founder.signatureMoves.map((move) => (
              <span
                key={move}
                className="rounded-[0.1875rem] border px-[0.4375rem] py-[0.0625rem] text-[0.625rem]"
                style={{
                  borderColor: `${color.dominant}33`,
                  color: color.dominant,
                  background: `${color.dominant}0D`,
                }}
              >
                {move}
              </span>
            ))}
          </div>

          {/* CTA */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChoose();
            }}
            className="group/cta relative mt-[0.75rem] flex w-full items-center justify-between gap-[0.75rem] overflow-hidden rounded-[0.25rem] border px-[1rem] py-[0.625rem] text-[0.75rem] uppercase tracking-[0.2em] text-white transition hover:brightness-110"
            style={{
              borderColor: color.dominant,
              background: `linear-gradient(90deg, ${color.dominant} 0%, ${color.secondary} 100%)`,
            }}
          >
            <span className="relative z-10 flex items-center gap-[0.5rem] font-medium">
              <Sparkles className="h-[0.8125rem] w-[0.8125rem]" />
              Kies {founder.name}
            </span>
            <ArrowRight className="relative z-10 h-[0.9375rem] w-[0.9375rem] transition group-hover/cta:translate-x-[0.25rem]" />
            <span
              className="absolute inset-0 translate-x-[-100%] transition duration-500 group-hover/cta:translate-x-0"
              style={{
                background: `linear-gradient(90deg, transparent, ${color.accent}55, transparent)`,
              }}
            />
          </button>
        </div>
      </div>
    </div>
  );
}

function StatBar({
  stat,
  color,
}: {
  stat: { label: string; value: string };
  color: string;
}) {
  const pct = Math.max(0, Math.min(100, parseInt(stat.value, 10) || 0));
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="onboard-mono text-[0.625rem] uppercase tracking-[0.2em] text-zinc-500">
          {stat.label}
        </span>
        <span className="onboard-mono text-[0.75rem] font-semibold" style={{ color }}>
          {stat.value}
        </span>
      </div>
      <div
        className="mt-[0.25rem] h-[0.25rem] overflow-hidden rounded-full"
        style={{ background: `${color}1A` }}
      >
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  );
}
