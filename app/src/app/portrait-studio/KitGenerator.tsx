'use client';

/**
 * Character Kit Generator — batch turnaround for Higgsfield / Seedance pipelines.
 * Renders as a standalone section inside the CharacterEditor.
 */

import { useMemo, useState } from 'react';
import type { Character } from '@/lib/chat/character-routing';
import {
  Camera,
  CheckCircle2,
  CircleAlert,
  Download,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  useGenerateKit,
  usePacks,
  type Pack,
  type PackShot,
} from './hooks/useGenerateKit';
import { formatCents } from '@/lib/portrait-studio/pricing';
import { humanize } from './identity-options';

type AnglePreset = 'basic' | 'standard' | 'full_turnaround';
type ExpressionPreset = 'minimal' | 'standard' | 'full';
type OutputMode = 'portrait' | 'fullbody' | 'higgsfield';

const ANGLE_COUNTS: Record<AnglePreset, number> = {
  basic: 3,
  standard: 5,
  full_turnaround: 8,
};
const EXPRESSION_COUNTS: Record<ExpressionPreset, number> = {
  minimal: 1,
  standard: 3,
  full: 5,
};

/** Integer-cent price table mirror of pricing.ts — kept inline for cost preview. */
const OPENAI_UNIT: Record<string, number> = {
  low_1024x1024: 1,
  medium_1024x1024: 4,
  high_1024x1024: 14,
  low_1024x1536: 2,
  medium_1024x1536: 6,
  high_1024x1536: 20,
  low_1536x1024: 2,
  medium_1536x1024: 6,
  high_1536x1024: 20,
};

function unitCostCents(
  provider: 'openai' | 'fal-seedream' | 'auto',
  quality: 'low' | 'medium' | 'high',
  size: '1024x1024' | '1024x1536' | '1536x1024'
): number {
  if (provider === 'fal-seedream') return 4;
  return OPENAI_UNIT[`${quality}_${size}`] ?? 14;
}

export function KitGenerator(props: {
  character: Character;
  openaiReady: boolean;
  falReady: boolean;
}) {
  const { character } = props;
  const [anglePreset, setAnglePreset] = useState<AnglePreset>('standard');
  const [expressionPreset, setExpressionPreset] =
    useState<ExpressionPreset>('standard');
  const [outputMode, setOutputMode] = useState<OutputMode>('higgsfield');
  const [higgsfieldOptimized, setHiggsfieldOptimized] = useState(true);
  const [provider, setProvider] = useState<'openai' | 'fal-seedream' | 'auto'>(
    props.openaiReady ? 'auto' : props.falReady ? 'fal-seedream' : 'auto'
  );
  const [quality, setQuality] = useState<'low' | 'medium' | 'high'>('high');
  const [size, setSize] = useState<'1024x1024' | '1024x1536' | '1536x1024'>('1024x1024');
  const [banner, setBanner] = useState<{ tone: 'error' | 'success' | 'info'; text: string; action?: { label: string; href: string } } | null>(null);

  const gen = useGenerateKit();
  const packs = usePacks(character.id);

  // Shot count — in higgsfield mode we collapse expressions to 1 for consistency.
  const shotCount = useMemo(() => {
    const angles = ANGLE_COUNTS[anglePreset];
    const exprs = outputMode === 'higgsfield' ? 1 : EXPRESSION_COUNTS[expressionPreset];
    return angles * exprs;
  }, [anglePreset, expressionPreset, outputMode]);

  const estCents = useMemo(
    () => unitCostCents(provider, quality, size) * shotCount,
    [provider, quality, size, shotCount]
  );

  const canRun = (props.openaiReady || props.falReady) && !gen.isPending;

  async function run() {
    setBanner(null);
    try {
      const res = await gen.mutateAsync({
        characterId: character.id,
        anglePreset,
        expressionPreset,
        outputMode,
        higgsfieldOptimized,
        provider,
        quality,
        size,
        moderation: 'auto',
        requestId: crypto.randomUUID(),
      });
      const { pack, shots } = res;
      const ok = shots.filter((s) => s.status === 'done').length;
      setBanner({
        tone: ok === pack.shotCount ? 'success' : ok > 0 ? 'info' : 'error',
        text: `${ok}/${pack.shotCount} shots klaar voor ${character.name} (${formatCents(pack.costCents)}). Pack: ${pack.name}`,
      });
      packs.refetch();
    } catch (err) {
      const e = err as { error?: string; message?: string; cta?: string; missing?: string[]; spentCents?: number; capCents?: number };
      if (e.error === 'api_key_required') {
        setBanner({
          tone: 'error',
          text: e.message ?? 'API key ontbreekt.',
          action: { label: 'Beheer AI Provider', href: e.cta ?? '/admin?tab=ai-provider' },
        });
      } else if (e.error === 'budget_exceeded') {
        setBanner({
          tone: 'error',
          text: `Budget overschreden: ${formatCents(e.spentCents ?? 0)} / ${formatCents(e.capCents ?? 0)}. Verhoog cap bovenaan.`,
        });
      } else {
        setBanner({
          tone: 'error',
          text: e.message ?? e.error ?? 'Kit generatie mislukt.',
        });
      }
    }
  }

  return (
    <section className="sf-card p-[1rem] space-y-[0.75rem]">
      <div className="flex items-start gap-[0.5rem]">
        <Camera className="h-[0.875rem] w-[0.875rem] text-[#8B5CF6] mt-[0.125rem]" />
        <div className="flex-1">
          <div className="sf-label text-slate-700">Character Kit Generator</div>
          <div className="text-[0.75rem] text-slate-500">
            Batch turnaround: 1 identity-lock, N angles × M expressions. Voor Higgsfield rigs + Seedance i2v.
          </div>
        </div>
      </div>

      {/* Preset rows */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-[0.75rem]">
        <PresetGroup
          label="Angle Set"
          value={anglePreset}
          onChange={setAnglePreset}
          options={[
            { id: 'basic', label: 'Basic', hint: '3 views (front + 3/4 L+R)' },
            { id: 'standard', label: 'Standard', hint: '5 views (+ profiles)' },
            { id: 'full_turnaround', label: 'Full Turnaround', hint: '8 views (+ full body, low angle, seated)' },
          ]}
        />
        <PresetGroup
          label="Expression Set"
          value={expressionPreset}
          onChange={setExpressionPreset}
          disabled={outputMode === 'higgsfield'}
          disabledHint={outputMode === 'higgsfield' ? 'Higgsfield lockt op 1 expressie' : undefined}
          options={[
            { id: 'minimal', label: 'Minimal', hint: '1 (neutral)' },
            { id: 'standard', label: 'Standard', hint: '3 (neutral, friendly, focused)' },
            { id: 'full', label: 'Full', hint: '5 (+ talking, warm smile)' },
          ]}
        />
        <PresetGroup
          label="Output Mode"
          value={outputMode}
          onChange={(v) => {
            setOutputMode(v);
            if (v === 'higgsfield') setHiggsfieldOptimized(true);
          }}
          options={[
            { id: 'portrait', label: 'Portrait only', hint: 'Strakke portretcrops' },
            { id: 'fullbody', label: 'Full body mix', hint: 'Combineert body + portraits' },
            { id: 'higgsfield', label: 'Higgsfield optimized', hint: 'Consistente bg, uniforme lighting, 1 expression' },
          ]}
        />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-[0.5rem] items-end">
        <Field label="Provider">
          <select
            className="w-full rounded-[0.375rem] border border-slate-200 py-[0.375rem] px-[0.5rem] text-[0.8125rem] bg-white"
            value={provider}
            onChange={(e) => setProvider(e.target.value as typeof provider)}
          >
            <option value="auto" disabled={!props.openaiReady && !props.falReady}>
              Automatisch
            </option>
            <option value="openai" disabled={!props.openaiReady}>
              OpenAI gpt-image-1.5
            </option>
            <option value="fal-seedream" disabled={!props.falReady}>
              Seedream 4.5
            </option>
          </select>
        </Field>
        <Field label="Kwaliteit">
          <select
            className="w-full rounded-[0.375rem] border border-slate-200 py-[0.375rem] px-[0.5rem] text-[0.8125rem] bg-white"
            value={quality}
            onChange={(e) => setQuality(e.target.value as typeof quality)}
            disabled={provider === 'fal-seedream'}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </Field>
        <Field label="Formaat">
          <select
            className="w-full rounded-[0.375rem] border border-slate-200 py-[0.375rem] px-[0.5rem] text-[0.8125rem] bg-white"
            value={size}
            onChange={(e) => setSize(e.target.value as typeof size)}
          >
            <option value="1024x1024">1024²</option>
            <option value="1024x1536">1024×1536</option>
            <option value="1536x1024">1536×1024</option>
          </select>
        </Field>
        <Field label={`Totaal ${shotCount} shots`}>
          <div className="text-[0.875rem] font-semibold text-slate-900">
            {formatCents(estCents)}
          </div>
        </Field>
      </div>

      <div className="flex items-center gap-[0.5rem]">
        <button
          type="button"
          onClick={run}
          disabled={!canRun}
          className="inline-flex items-center gap-[0.375rem] px-[1rem] py-[0.5rem] rounded-full bg-[#8B5CF6] text-white font-semibold hover:bg-[#7c3aed] disabled:bg-slate-300 disabled:cursor-not-allowed"
        >
          {gen.isPending ? (
            <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin" />
          ) : (
            <Sparkles className="h-[0.875rem] w-[0.875rem]" />
          )}
          {gen.isPending ? `Bezig (${shotCount} shots)…` : `Genereer Character Set · ${shotCount} shots`}
        </button>
        <div className="text-[0.75rem] text-slate-500">
          Gebruikt het actieve portret als strict identity anchor, input_fidelity = high, sequentieel per shot.
        </div>
      </div>

      {banner && (
        <div
          role="alert"
          className={`rounded-[0.5rem] border p-[0.5rem] text-[0.8125rem] flex items-start gap-[0.375rem] ${
            banner.tone === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : banner.tone === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <CircleAlert className="h-[0.875rem] w-[0.875rem] mt-[0.125rem] flex-shrink-0" />
          <div className="flex-1">{banner.text}</div>
          {banner.action && (
            <a href={banner.action.href} className="underline font-semibold">
              {banner.action.label}
            </a>
          )}
        </div>
      )}

      {/* Packs list */}
      <PacksList packs={packs.data?.packs ?? []} onRefetch={() => packs.refetch()} />
    </section>
  );
}

function PresetGroup<T extends string>(props: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: Array<{ id: T; label: string; hint: string }>;
  disabled?: boolean;
  disabledHint?: string;
}) {
  return (
    <div>
      <div className="sf-label text-slate-500 text-[0.625rem] mb-[0.25rem]">
        {props.label}
        {props.disabledHint && (
          <span className="ml-[0.25rem] text-slate-400 font-normal">({props.disabledHint})</span>
        )}
      </div>
      <div className="grid grid-cols-1 gap-[0.25rem]">
        {props.options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => !props.disabled && props.onChange(o.id)}
            disabled={props.disabled}
            className={`text-left p-[0.5rem] rounded-[0.5rem] border text-[0.75rem] transition ${
              props.value === o.id
                ? 'border-[#8B5CF6] bg-[#8B5CF6]/5 shadow-[0_0_0_3px_rgba(139,92,246,0.1)]'
                : 'border-slate-200 bg-white hover:border-slate-300'
            } ${props.disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
          >
            <div className="font-semibold text-slate-900">{o.label}</div>
            <div className="text-[0.6875rem] text-slate-500">{o.hint}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function Field(props: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="sf-label text-slate-500 text-[0.625rem] mb-[0.125rem]">{props.label}</div>
      {props.children}
    </div>
  );
}

function PacksList(props: { packs: Pack[]; onRefetch: () => void }) {
  if (props.packs.length === 0) {
    return (
      <div className="rounded-[0.5rem] border border-dashed border-slate-200 p-[0.75rem] text-[0.75rem] text-slate-500 text-center">
        Nog geen identity packs. Genereer er eentje om te starten.
      </div>
    );
  }
  return (
    <div className="space-y-[0.75rem]">
      <div className="flex items-center justify-between">
        <div className="sf-label text-slate-600 text-[0.6875rem]">Identity packs ({props.packs.length})</div>
        <button
          type="button"
          onClick={props.onRefetch}
          className="inline-flex items-center gap-[0.25rem] text-[0.6875rem] text-slate-500 hover:text-slate-700"
        >
          <RefreshCw className="h-[0.75rem] w-[0.75rem]" /> refresh
        </button>
      </div>
      {props.packs.map((p) => (
        <PackCard key={p.id} pack={p} />
      ))}
    </div>
  );
}

function PackCard(props: { pack: Pack }) {
  const { pack } = props;
  const ok = pack.shots.filter((s) => s.status === 'done').length;
  const failed = pack.shots.filter((s) => s.status === 'failed').length;
  const statusColor =
    pack.status === 'complete'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : pack.status === 'partial'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : pack.status === 'failed'
          ? 'bg-rose-50 text-rose-800 border-rose-200'
          : 'bg-slate-50 text-slate-600 border-slate-200';
  return (
    <div className="rounded-[0.75rem] border border-slate-200 bg-white overflow-hidden">
      <div className="flex items-center justify-between gap-[0.5rem] px-[0.75rem] py-[0.5rem] border-b border-slate-100">
        <div className="min-w-0">
          <div className="text-[0.8125rem] font-semibold text-slate-900 truncate">{pack.name}</div>
          <div className="text-[0.6875rem] text-slate-500 truncate">
            {humanize(pack.preset)} · {humanize(pack.expressionSet)} · {humanize(pack.outputMode)}
            {pack.higgsfieldOptimized && ' · Higgsfield optimized'}
            {pack.provider && ` · ${pack.provider}`}
            {pack.costCents > 0 && ` · ${formatCents(pack.costCents)}`}
          </div>
        </div>
        <span className={`text-[0.6875rem] px-[0.5rem] py-[0.125rem] rounded-full border ${statusColor}`}>
          {pack.status} · {ok}/{pack.shotCount}{failed > 0 ? ` · ${failed} failed` : ''}
        </span>
        <a
          href={`/api/portrait-studio/packs/detail/${pack.id}?export=higgsfield`}
          className="inline-flex items-center gap-[0.25rem] text-[0.6875rem] text-[#3BA7E0] hover:underline"
          title="Download Higgsfield-ready JSON"
        >
          <Download className="h-[0.75rem] w-[0.75rem]" /> JSON
        </a>
      </div>
      <div className="p-[0.5rem] grid grid-cols-4 md:grid-cols-8 gap-[0.25rem]">
        {pack.shots.map((s) => (
          <ShotTile key={s.id} shot={s} />
        ))}
      </div>
    </div>
  );
}

function ShotTile(props: { shot: PackShot }) {
  const { shot } = props;
  return (
    <div
      className={`relative aspect-square rounded-[0.375rem] overflow-hidden border ${
        shot.status === 'done'
          ? 'border-emerald-200'
          : shot.status === 'failed'
            ? 'border-rose-200'
            : shot.status === 'running'
              ? 'border-amber-200'
              : 'border-slate-200'
      } bg-slate-50`}
      title={`${shot.shotName} · ${shot.status}${shot.reason ? ' · ' + shot.reason : ''}`}
    >
      {shot.previewUrl ? (
        <img
          src={shot.previewUrl}
          alt={shot.shotName}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center">
          {shot.status === 'running' ? (
            <Loader2 className="h-[1rem] w-[1rem] animate-spin text-amber-500" />
          ) : shot.status === 'failed' ? (
            <CircleAlert className="h-[1rem] w-[1rem] text-rose-500" />
          ) : shot.status === 'done' ? (
            <CheckCircle2 className="h-[1rem] w-[1rem] text-emerald-500" />
          ) : (
            <span className="text-[0.625rem] text-slate-400">…</span>
          )}
        </div>
      )}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-[0.125rem] text-[0.5625rem] text-white">
        <div className="truncate">{humanize(shot.angle)}</div>
        <div className="truncate opacity-75">{humanize(shot.expression)}</div>
      </div>
    </div>
  );
}
