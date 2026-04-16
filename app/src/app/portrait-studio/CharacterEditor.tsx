'use client';

/**
 * Character Creator — v2 UI.
 *
 * Two modes:
 *   - "existing_character_variant" → locked identity, editable scene variant
 *   - "new_employee"               → fully editable identity, no reference lock
 *
 * Sections:
 *   A. Style Lock (read-only)
 *   B. Identity DNA (structured fields)
 *   C. Identity Lock Policy (strict/medium/soft per axis)
 *   D. Differentiation Rules (must_not_overlap_with + uniqueness signals)
 *   E. Role Object (exactly 1, held)
 *   F. Scene Variant (pose/action/lighting/gradient/mood)
 *   G. Reference Stack (4 semantic slots)
 *   Generation Controls + Prompt Preview + Variant Gallery
 */

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Character } from '@/lib/chat/character-routing';
import { ReferenceStack, type RefSlot, type AnchorState } from './ReferenceStack';
import { VariantGallery } from './VariantGallery';
import {
  useGenerateImage,
  type GenerateImageBody,
  type GenerateResponse,
} from './hooks/useGenerate';
import {
  AlertCircle,
  Image as ImageIcon,
  Loader2,
  PlayCircle,
  Sparkles,
  Lock,
  Shield,
  Users,
  Puzzle,
  Camera,
  Layers,
  ChevronRight,
  FlaskConical,
  UserCog,
} from 'lucide-react';
import {
  estimateImageCostCents,
  formatCents,
} from '@/lib/portrait-studio/pricing';
import {
  ACTIONS,
  AGE_BANDS,
  BUILD_TYPES,
  CAMERA_ANGLES,
  CROPS,
  CULTURAL_SIGNALS,
  EXPRESSION_BASELINES,
  EXPRESSION_INTENSITIES,
  FACE_SHAPES,
  GENDER_EXPRESSIONS,
  GRADIENT_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  HAIR_TEXTURES,
  LIGHTINGS,
  LOCK_LEVELS,
  MOODS,
  OBJECT_PRESENTATIONS,
  OUTFIT_VARIATIONS,
  POSES,
  ROLE_OBJECT_CATEGORIES,
  SILHOUETTE_TYPES,
  SKIN_TONES,
  WARDROBE_ARCHETYPES,
  humanize,
} from './identity-options';
import { SCENE_PRESETS, surpriseMe, type AllowedSceneOptions } from './scene-presets';
import { Shuffle, Wand2 } from 'lucide-react';
import { KitGenerator } from './KitGenerator';

type Mode = 'existing_character_variant' | 'new_employee';
type ImageProvider = 'auto' | 'openai' | 'fal-seedream';

interface IdentityRecord {
  id: string;
  characterId: string;
  styleLockVersion: string;
  displayName: string;
  role: string;
  department: string | null;
  ageBand: string | null;
  genderExpression: string | null;
  culturalSignal: string | null;
  faceShape: string | null;
  skinTone: string | null;
  hairColor: string | null;
  hairStyle: string | null;
  hairTexture: string | null;
  eyesDescription: string | null;
  expressionBaseline: string | null;
  buildType: string | null;
  presence: string | null;
  wardrobeArchetype: string | null;
  signaturePalettePrimary: string | null;
  signaturePaletteSecondary: string | null;
  signaturePaletteAccent: string | null;
  lockFace: string;
  lockHair: string;
  lockBuild: string;
  lockWardrobe: string;
  lockPalette: string;
  lockExpression: string;
  mustNotOverlapWith: string[] | null;
  silhouetteType: string | null;
  hairUniqueness: string | null;
  outfitUniqueness: string | null;
  objectUniqueness: string | null;
  roleObjectRequired: boolean;
  roleObjectExactCount: number;
  roleObjectName: string | null;
  roleObjectVariant: string | null;
  roleObjectMustBeHeld: boolean;
  defaultPose: string | null;
  defaultAction: string | null;
  defaultCrop: string | null;
  defaultLighting: string | null;
  defaultBackgroundGradient: string[] | null;
  defaultMood: string | null;
  defaultCameraAngle: string | null;
  defaultExpressionIntensity: string | null;
  defaultObjectPresentation: string | null;
  defaultGradientStyle: string | null;
  defaultOutfitVariation: string | null;
  allowedPoses: string[] | null;
  allowedActions: string[] | null;
  allowedLightings: string[] | null;
  allowedCrops: string[] | null;
  allowedMoods: string[] | null;
  allowedCameraAngles: string[] | null;
  allowedExpressionIntensities: string[] | null;
  allowedObjectPresentations: string[] | null;
  extraNegativeConstraints: string[] | null;
}

export function CharacterEditor(props: {
  character: Character;
  openaiReady: boolean;
  falReady: boolean;
}) {
  const { character } = props;
  const [mode, setMode] = useState<Mode>('existing_character_variant');
  const [refs, setRefs] = useState<RefSlot[]>([]);
  const [anchor, setAnchor] = useState<AnchorState>({ mode: 'auto' });
  const [identity, setIdentity] = useState<IdentityRecord | null>(null);
  const [dirty, setDirty] = useState(false);
  const [banner, setBanner] = useState<{
    tone: 'error' | 'success' | 'info';
    text: string;
    action?: { label: string; href: string };
  } | null>(null);

  // Variant intent overrides — when null → fall back to identity defaults
  const [vPose, setVPose] = useState<string | null>(null);
  const [vAction, setVAction] = useState<string | null>(null);
  const [vLighting, setVLighting] = useState<string | null>(null);
  const [vMood, setVMood] = useState<string | null>(null);
  const [vCrop, setVCrop] = useState<string | null>(null);
  const [vGradient, setVGradient] = useState<[string, string] | null>(null);
  const [vCameraAngle, setVCameraAngle] = useState<string | null>(null);
  const [vExpressionIntensity, setVExpressionIntensity] = useState<string | null>(null);
  const [vObjectPresentation, setVObjectPresentation] = useState<string | null>(null);
  const [vGradientStyle, setVGradientStyle] = useState<string | null>(null);
  const [vOutfitVariation, setVOutfitVariation] = useState<string | null>(null);

  // Provider/generation settings
  const [provider, setProvider] = useState<ImageProvider>(
    props.openaiReady ? 'auto' : props.falReady ? 'fal-seedream' : 'auto'
  );
  const [size, setSize] = useState<'1024x1024' | '1024x1536' | '1536x1024'>('1024x1024');
  const [quality, setQuality] = useState<'low' | 'medium' | 'high'>('high');
  const [n, setN] = useState(2);
  const [moderation, setModeration] = useState<'auto' | 'low'>('auto');
  const [fidelity, setFidelity] = useState<'high' | 'low'>('high');
  const [previewOpen, setPreviewOpen] = useState(false);

  // Fetch identity record
  const identityQ = useQuery({
    queryKey: ['identity', character.id],
    queryFn: async () => {
      const res = await fetch(`/api/portrait-studio/identity/${character.id}`);
      if (res.status === 404) {
        return { identity: null, notSeeded: true } as {
          identity: IdentityRecord | null;
          notSeeded: boolean;
        };
      }
      if (!res.ok) throw new Error('identity fetch failed');
      const json = (await res.json()) as { identity: IdentityRecord };
      return { identity: json.identity, notSeeded: false };
    },
  });

  useEffect(() => {
    if (identityQ.data?.identity) {
      setIdentity(identityQ.data.identity);
      setDirty(false);
      setMode('existing_character_variant');
    } else if (identityQ.data?.notSeeded) {
      setIdentity(null);
      setMode('new_employee');
    }
    setBanner(null);
    setRefs([]);
    setAnchor({ mode: 'auto' });
    setVPose(null);
    setVAction(null);
    setVLighting(null);
    setVMood(null);
    setVCrop(null);
    setVGradient(null);
    setVCameraAngle(null);
    setVExpressionIntensity(null);
    setVObjectPresentation(null);
    setVGradientStyle(null);
    setVOutfitVariation(null);
  }, [character.id, identityQ.data?.identity, identityQ.data?.notSeeded]);

  // Prompt preview query
  const previewQ = useQuery({
    queryKey: [
      'preview',
      character.id,
      mode,
      vPose,
      vAction,
      vLighting,
      vMood,
      vCrop,
      vGradient?.join('-') ?? '',
      vCameraAngle,
      vExpressionIntensity,
      vObjectPresentation,
      vGradientStyle,
      vOutfitVariation,
    ],
    queryFn: async () => {
      const res = await fetch(
        `/api/portrait-studio/identity/${character.id}/preview`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            mode,
            variant: {
              pose: vPose,
              action: vAction,
              lighting: vLighting,
              mood: vMood,
              crop: vCrop,
              backgroundGradient: vGradient,
              cameraAngle: vCameraAngle,
              expressionIntensity: vExpressionIntensity,
              objectPresentation: vObjectPresentation,
              gradientStyle: vGradientStyle,
              outfitVariation: vOutfitVariation,
            },
          }),
        }
      );
      if (!res.ok) return { prompt: '', overlapWarnings: [], summary: '' };
      return (await res.json()) as {
        prompt: string;
        summary: string;
        overlapWarnings: string[];
        styleLockVersion: string;
      };
    },
    enabled: !!identityQ.data?.identity,
  });

  const genImage = useGenerateImage();

  async function saveIdentity(patch: Partial<IdentityRecord>) {
    if (!identity) return;
    const next = { ...identity, ...patch };
    setIdentity(next);
    setDirty(true);
    const res = await fetch(`/api/portrait-studio/identity/${character.id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setDirty(false);
      identityQ.refetch();
      previewQ.refetch();
    }
  }

  const estCents = useMemo(
    () =>
      estimateImageCostCents(
        provider === 'fal-seedream' ? 'fal-seedream' : 'openai',
        provider === 'fal-seedream' ? 'seedream-4.5' : 'gpt-image-1.5',
        quality,
        size,
        n
      ),
    [provider, quality, size, n]
  );

  const canGenerate = props.openaiReady || props.falReady;

  async function fireGenerate() {
    setBanner(null);
    const body: GenerateImageBody = {
      characterId: character.id,
      provider,
      mode,
      variant: {
        pose: vPose,
        action: vAction,
        lighting: vLighting,
        mood: vMood,
        crop: vCrop,
        backgroundGradient: vGradient ?? undefined,
        cameraAngle: vCameraAngle,
        expressionIntensity: vExpressionIntensity,
        objectPresentation: vObjectPresentation,
        gradientStyle: vGradientStyle,
        outfitVariation: vOutfitVariation,
      },
      refs:
        anchor.mode === 'override'
          ? [anchor.slot.storageKey, ...refs.map((r) => r.storageKey)]
          : refs.map((r) => r.storageKey),
      skipAutoAnchor: anchor.mode !== 'auto',
      n,
      size,
      quality,
      moderation,
      fidelity: mode === 'new_employee' ? 'low' : fidelity,
      requestId: crypto.randomUUID(),
    };
    try {
      const res = (await genImage.mutateAsync(body)) as GenerateResponse;
      if (res.rejected) {
        setBanner({
          tone: 'info',
          text: `Content policy weigerde. Pas de Identity DNA / Scene Variant aan en probeer opnieuw.`,
        });
        return;
      }
      setBanner({
        tone: 'success',
        text: `${res.variants.length} varianten klaar via ${res.providerUsed} (${formatCents(res.costCents ?? 0)}).${res.fallbackUsed ? ` [Fallback: ${res.fallbackUsed} → ${res.providerUsed}]` : ''}`,
      });
    } catch (err) {
      const e = err as GenerateResponse;
      if (e.error === 'api_key_required') {
        setBanner({
          tone: 'error',
          text: e.message ?? 'API key ontbreekt.',
          action: { label: 'Beheer AI Provider', href: e.cta ?? '/admin?tab=ai-provider' },
        });
      } else if (e.error === 'budget_exceeded') {
        setBanner({
          tone: 'error',
          text: `Dagbudget bereikt: ${formatCents(e.spentCents ?? 0)} / ${formatCents(e.capCents ?? 0)}.`,
        });
      } else if (e.error === 'identity_not_seeded') {
        setBanner({
          tone: 'error',
          text: e.message ?? 'Identity niet geseed — run seed-portrait-identities.ts.',
        });
      } else {
        setBanner({
          tone: 'error',
          text: e.message ?? e.error ?? 'Generatie mislukt.',
        });
      }
    }
  }

  const accent = character.color.dominant;

  if (identityQ.isLoading) {
    return (
      <div className="sf-card p-[2rem] text-center text-slate-500">Identity laden…</div>
    );
  }
  if (!identity) {
    return (
      <div className="sf-card p-[2rem]">
        <p className="sf-label text-amber-700">Nog geen Identity DNA</p>
        <p className="text-slate-600 mt-[0.25rem]">
          Deze medewerker heeft nog geen DNA record. Run{' '}
          <code className="bg-slate-100 px-[0.25rem]">
            npx tsx scripts/seed-portrait-identities.ts
          </code>{' '}
          om de 12 business-team karakters te seeden.
        </p>
      </div>
    );
  }

  const overlapWarnings = previewQ.data?.overlapWarnings ?? [];

  return (
    <div className="space-y-[1rem]">
      {/* Character header + mode switch */}
      <div className="sf-card overflow-hidden">
        <div
          className="p-[1.25rem] flex items-center gap-[1rem]"
          style={{
            background: `linear-gradient(135deg, ${accent}18 0%, ${accent}05 100%)`,
            borderBottom: `2px solid ${accent}33`,
          }}
        >
          <div
            className="h-[6rem] w-[4.5rem] rounded-[0.5rem] overflow-hidden border-2 border-white/50 flex-shrink-0"
            style={{ aspectRatio: '3/4' }}
          >
            <img
              src={`/api/team-image/${character.id}`}
              alt={character.name}
              className="h-full w-full object-cover object-top"
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="sf-label" style={{ color: accent }}>
              {identity.department ?? character.role}
            </p>
            <h2 className="sf-heading text-[1.75rem] text-slate-900">
              {identity.displayName}
            </h2>
            <p className="text-[0.875rem] text-slate-600 mt-[0.125rem]">
              {identity.role}
            </p>
            <div className="mt-[0.375rem] flex items-center gap-[0.375rem] text-[0.75rem] text-slate-500">
              <span
                className="inline-flex items-center gap-[0.25rem] rounded-full border border-slate-200 bg-white/70 px-[0.5rem] py-[0.125rem]"
                title="Versioned, read-only"
              >
                <Lock className="h-[0.625rem] w-[0.625rem]" /> {identity.styleLockVersion}
              </span>
              {overlapWarnings.length > 0 && (
                <span className="inline-flex items-center gap-[0.25rem] rounded-full border border-amber-200 bg-amber-50 text-amber-800 px-[0.5rem] py-[0.125rem]">
                  <AlertCircle className="h-[0.625rem] w-[0.625rem]" />{' '}
                  {overlapWarnings.length} overlap{overlapWarnings.length > 1 ? 's' : ''}
                </span>
              )}
              {dirty && (
                <span className="inline-flex items-center gap-[0.25rem] rounded-full border border-blue-200 bg-blue-50 text-blue-800 px-[0.5rem] py-[0.125rem]">
                  Opslaan…
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Mode switch */}
        <div className="flex gap-[0.5rem] px-[1rem] py-[0.5rem] border-b border-slate-100">
          <ModeButton
            active={mode === 'existing_character_variant'}
            onClick={() => setMode('existing_character_variant')}
            color={accent}
            icon={<UserCog className="h-[0.875rem] w-[0.875rem]" />}
            label="Bestaande medewerker · Re-render"
          />
          <ModeButton
            active={mode === 'new_employee'}
            onClick={() => setMode('new_employee')}
            color={accent}
            icon={<FlaskConical className="h-[0.875rem] w-[0.875rem]" />}
            label="Nieuwe medewerker · Design from scratch"
          />
        </div>
      </div>

      {banner && (
        <BannerNotice
          tone={banner.tone}
          text={banner.text}
          action={banner.action}
          onClose={() => setBanner(null)}
        />
      )}

      {/* A. Style Lock — read-only */}
      <Section title="Style Lock" icon={<Lock className="h-[0.875rem] w-[0.875rem]" />} hint="Versioned & read-only. Geldt globaal voor elke render.">
        <div className="rounded-[0.5rem] bg-slate-50 border border-slate-200 p-[0.75rem] text-[0.75rem] font-mono text-slate-700">
          <div>{identity.styleLockVersion}</div>
          <div className="text-slate-500 mt-[0.125rem]">
            stylized_3d_clay_like · smooth_matte · modern_mkb_professional · gradient_only · no_logos · no_text · no_multiple_people · single_role_object
          </div>
        </div>
      </Section>

      {/* B. Identity DNA */}
      <Section title="Identity DNA" icon={<Sparkles className="h-[0.875rem] w-[0.875rem]" />} hint="De structurele identiteit. Alles hier bepaalt wie deze persoon is.">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-[0.75rem]">
          <DnaSelect label="Age band" value={identity.ageBand} options={[...AGE_BANDS]} onChange={(v) => saveIdentity({ ageBand: v })} />
          <DnaSelect label="Gender" value={identity.genderExpression} options={[...GENDER_EXPRESSIONS]} onChange={(v) => saveIdentity({ genderExpression: v })} />
          <DnaSelect label="Cultural signal" value={identity.culturalSignal} options={[...CULTURAL_SIGNALS]} onChange={(v) => saveIdentity({ culturalSignal: v })} humanizeValues={false} />
          <DnaSelect label="Skin tone" value={identity.skinTone} options={[...SKIN_TONES]} onChange={(v) => saveIdentity({ skinTone: v })} />
          <DnaSelect label="Face shape" value={identity.faceShape} options={[...FACE_SHAPES]} onChange={(v) => saveIdentity({ faceShape: v })} />
          <DnaSelect label="Build" value={identity.buildType} options={[...BUILD_TYPES]} onChange={(v) => saveIdentity({ buildType: v })} />
          <DnaSelect label="Hair color" value={identity.hairColor} options={[...HAIR_COLORS]} onChange={(v) => saveIdentity({ hairColor: v })} />
          <DnaSelect label="Hair style" value={identity.hairStyle} options={[...HAIR_STYLES]} onChange={(v) => saveIdentity({ hairStyle: v })} />
          <DnaSelect label="Hair texture" value={identity.hairTexture} options={[...HAIR_TEXTURES]} onChange={(v) => saveIdentity({ hairTexture: v })} />
          <DnaSelect label="Expression baseline" value={identity.expressionBaseline} options={[...EXPRESSION_BASELINES]} onChange={(v) => saveIdentity({ expressionBaseline: v })} />
          <DnaSelect label="Wardrobe archetype" value={identity.wardrobeArchetype} options={[...WARDROBE_ARCHETYPES]} onChange={(v) => saveIdentity({ wardrobeArchetype: v })} />
          <DnaText label="Eyes" value={identity.eyesDescription} onChange={(v) => saveIdentity({ eyesDescription: v })} />
          <DnaText label="Presence" value={identity.presence} onChange={(v) => saveIdentity({ presence: v })} />
        </div>
        <div className="mt-[0.75rem] grid grid-cols-3 gap-[0.5rem]">
          <ColorField label="Palette primary" value={identity.signaturePalettePrimary} onChange={(v) => saveIdentity({ signaturePalettePrimary: v })} />
          <ColorField label="Palette secondary" value={identity.signaturePaletteSecondary} onChange={(v) => saveIdentity({ signaturePaletteSecondary: v })} />
          <ColorField label="Palette accent" value={identity.signaturePaletteAccent} onChange={(v) => saveIdentity({ signaturePaletteAccent: v })} />
        </div>
      </Section>

      {/* C. Identity Lock Policy */}
      <Section
        title="Identity Lock Policy"
        icon={<Shield className="h-[0.875rem] w-[0.875rem]" />}
        hint={
          mode === 'new_employee'
            ? 'In New Employee mode wordt deze policy genegeerd — identiteit mag vloeibaar zijn.'
            : 'Hoe strikt elke as behouden moet blijven bij re-render.'
        }
      >
        <div className="grid grid-cols-2 md:grid-cols-3 gap-[0.5rem]">
          <LockAxis label="Face" value={identity.lockFace} onChange={(v) => saveIdentity({ lockFace: v })} />
          <LockAxis label="Hair" value={identity.lockHair} onChange={(v) => saveIdentity({ lockHair: v })} />
          <LockAxis label="Build" value={identity.lockBuild} onChange={(v) => saveIdentity({ lockBuild: v })} />
          <LockAxis label="Wardrobe" value={identity.lockWardrobe} onChange={(v) => saveIdentity({ lockWardrobe: v })} />
          <LockAxis label="Palette" value={identity.lockPalette} onChange={(v) => saveIdentity({ lockPalette: v })} />
          <LockAxis label="Expression" value={identity.lockExpression} onChange={(v) => saveIdentity({ lockExpression: v })} />
        </div>
      </Section>

      {/* D. Differentiation */}
      <Section title="Differentiation Rules" icon={<Users className="h-[0.875rem] w-[0.875rem]" />} hint="Voorkomt dat deze medewerker visueel samenvalt met teamgenoten.">
        <DifferentiationPanel
          identity={identity}
          onChange={(patch) => saveIdentity(patch)}
          warnings={overlapWarnings}
        />
      </Section>

      {/* E. Role Object */}
      <Section title="Role Object Lock" icon={<Puzzle className="h-[0.875rem] w-[0.875rem]" />} hint="Exact 1 object dat altijd de rol communiceert. Geen extra props.">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-[0.75rem]">
          <DnaSelect label="Object categorie" value={identity.roleObjectName} options={[...ROLE_OBJECT_CATEGORIES]} onChange={(v) => saveIdentity({ roleObjectName: v })} />
          <DnaText label="Object variant" value={identity.roleObjectVariant} onChange={(v) => saveIdentity({ roleObjectVariant: v })} placeholder="e.g. strategy_roadmap_tablet" />
          <div>
            <div className="sf-label text-slate-500">Held</div>
            <label className="inline-flex items-center gap-[0.375rem] mt-[0.25rem] text-[0.8125rem]">
              <input
                type="checkbox"
                checked={identity.roleObjectMustBeHeld}
                onChange={(e) => saveIdentity({ roleObjectMustBeHeld: e.target.checked })}
              />
              must_be_held = true
            </label>
          </div>
        </div>
        <div className="mt-[0.5rem] text-[0.75rem] text-slate-500">
          exact_count is <strong>1</strong> — hardcoded, niet wijzigbaar.
        </div>
      </Section>

      {/* F. Scene Variant — Presentatie-regie */}
      <Section
        title="Scene Variant"
        icon={<Camera className="h-[0.875rem] w-[0.875rem]" />}
        hint="Presentatie-regie. Zelfde medewerker, oneindige situaties — identity blijft gelockt."
      >
        {/* Preset bar + Surprise Me */}
        <div className="flex flex-wrap items-center gap-[0.375rem] mb-[0.75rem]">
          <span className="sf-label text-slate-500 text-[0.625rem] mr-[0.25rem]">Quick presets</span>
          {SCENE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setVPose(p.pose);
                setVAction(p.action);
                setVCrop(p.crop);
                setVCameraAngle(p.cameraAngle);
                setVMood(p.mood);
                setVLighting(p.lighting);
                setVExpressionIntensity(p.expressionIntensity);
                setVObjectPresentation(p.objectPresentation);
                setVGradientStyle(p.gradientStyle);
              }}
              className="inline-flex items-center gap-[0.25rem] px-[0.5rem] py-[0.25rem] rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[0.6875rem] text-slate-700"
              title={p.description}
            >
              <span>{p.emoji}</span>
              <span>{p.name}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              const allowed: AllowedSceneOptions = {
                poses: identity.allowedPoses,
                actions: identity.allowedActions,
                crops: identity.allowedCrops,
                lightings: identity.allowedLightings,
                moods: identity.allowedMoods,
                cameraAngles: identity.allowedCameraAngles,
                expressionIntensities: identity.allowedExpressionIntensities,
                objectPresentations: identity.allowedObjectPresentations,
              };
              const surprise = surpriseMe(allowed, {
                poses: POSES,
                actions: ACTIONS,
                crops: CROPS,
                cameraAngles: CAMERA_ANGLES,
                moods: MOODS,
                lightings: LIGHTINGS,
                expressionIntensities: EXPRESSION_INTENSITIES,
                objectPresentations: OBJECT_PRESENTATIONS,
              });
              setVPose(surprise.pose);
              setVAction(surprise.action);
              setVCrop(surprise.crop);
              setVCameraAngle(surprise.cameraAngle);
              setVMood(surprise.mood);
              setVLighting(surprise.lighting);
              setVExpressionIntensity(surprise.expressionIntensity);
              setVObjectPresentation(surprise.objectPresentation);
            }}
            className="ml-auto inline-flex items-center gap-[0.25rem] px-[0.625rem] py-[0.25rem] rounded-full bg-[#8B5CF6] text-white text-[0.6875rem] font-semibold hover:bg-[#7c3aed]"
            title="Randomize within identity lock + allowed_scene_options"
          >
            <Wand2 className="h-[0.75rem] w-[0.75rem]" />
            Surprise me
          </button>
          <button
            type="button"
            onClick={() => {
              setVPose(null);
              setVAction(null);
              setVCrop(null);
              setVCameraAngle(null);
              setVMood(null);
              setVLighting(null);
              setVExpressionIntensity(null);
              setVObjectPresentation(null);
              setVGradientStyle(null);
              setVGradient(null);
              setVOutfitVariation(null);
            }}
            className="inline-flex items-center gap-[0.25rem] px-[0.5rem] py-[0.25rem] rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[0.6875rem] text-slate-500"
          >
            <Shuffle className="h-[0.75rem] w-[0.75rem]" />
            Terug naar defaults
          </button>
        </div>

        {/* A. Framing */}
        <SubBlock title="A. Framing" hint="Hoe de shot gecadreerd is.">
          <VariantSelect
            label="Pose"
            defaultFromDna={identity.defaultPose}
            value={vPose}
            options={filterAllowed(identity.allowedPoses, [...POSES])}
            onChange={setVPose}
          />
          <VariantSelect
            label="Crop"
            defaultFromDna={identity.defaultCrop}
            value={vCrop}
            options={filterAllowed(identity.allowedCrops, [...CROPS])}
            onChange={setVCrop}
          />
          <VariantSelect
            label="Camera angle"
            defaultFromDna={identity.defaultCameraAngle}
            value={vCameraAngle}
            options={filterAllowed(identity.allowedCameraAngles, [...CAMERA_ANGLES])}
            onChange={setVCameraAngle}
          />
          <VariantSelect
            label="Expression intensity"
            defaultFromDna={identity.defaultExpressionIntensity}
            value={vExpressionIntensity}
            options={filterAllowed(identity.allowedExpressionIntensities, [...EXPRESSION_INTENSITIES])}
            onChange={setVExpressionIntensity}
          />
        </SubBlock>

        {/* B. Interaction */}
        <SubBlock title="B. Interaction" hint="Hoe de medewerker met zijn rol-object omgaat.">
          <VariantSelect
            label="Action"
            defaultFromDna={identity.defaultAction}
            value={vAction}
            options={filterAllowed(identity.allowedActions, [...ACTIONS])}
            onChange={setVAction}
          />
          <VariantSelect
            label="Object presentation"
            defaultFromDna={identity.defaultObjectPresentation}
            value={vObjectPresentation}
            options={filterAllowed(identity.allowedObjectPresentations, [...OBJECT_PRESENTATIONS])}
            onChange={setVObjectPresentation}
          />
          <VariantSelect
            label="Outfit variation"
            defaultFromDna={identity.defaultOutfitVariation}
            value={vOutfitVariation}
            options={[...OUTFIT_VARIATIONS]}
            onChange={setVOutfitVariation}
          />
        </SubBlock>

        {/* C. Atmosphere */}
        <SubBlock title="C. Atmosphere" hint="Hoe de render voelt.">
          <VariantSelect
            label="Mood"
            defaultFromDna={identity.defaultMood}
            value={vMood}
            options={filterAllowed(identity.allowedMoods, [...MOODS])}
            onChange={setVMood}
          />
          <VariantSelect
            label="Lighting"
            defaultFromDna={identity.defaultLighting}
            value={vLighting}
            options={filterAllowed(identity.allowedLightings, [...LIGHTINGS])}
            onChange={setVLighting}
          />
          <VariantSelect
            label="Gradient style"
            defaultFromDna={identity.defaultGradientStyle}
            value={vGradientStyle}
            options={[...GRADIENT_STYLES]}
            onChange={setVGradientStyle}
          />
          <GradientField
            label="Gradient colors"
            defaultFromDna={identity.defaultBackgroundGradient ?? undefined}
            value={vGradient}
            onChange={setVGradient}
          />
        </SubBlock>
      </Section>

      {/* G. Reference Stack */}
      <Section
        title="Reference Stack"
        icon={<Layers className="h-[0.875rem] w-[0.875rem]" />}
        hint={
          mode === 'existing_character_variant'
            ? 'Slot 1 wordt automatisch gevuld met het actieve portret als je geen ref uploadt. Voeg outfit/pose/expression anchors toe voor extra controle.'
            : 'In New Employee mode zijn referenties optioneel — de DNA is leidend.'
        }
      >
        <ReferenceStack
          characterId={character.id}
          activePortraitUrl={`/api/team-image/${character.id}`}
          slots={refs}
          onChange={setRefs}
          anchor={anchor}
          onAnchorChange={setAnchor}
          maxWarn={10}
        />
        <div className="mt-[0.75rem] grid grid-cols-4 gap-[0.5rem] text-[0.6875rem] text-slate-500">
          <div><strong>Slot 1</strong><br/>primary identity anchor</div>
          <div><strong>Slot 2</strong><br/>outfit anchor</div>
          <div><strong>Slot 3</strong><br/>pose / object anchor</div>
          <div><strong>Slot 4</strong><br/>expression anchor</div>
        </div>
      </Section>

      {/* Generation controls */}
      <section className="sf-card p-[1rem] space-y-[0.75rem]">
        <div className="flex items-center justify-between">
          <div>
            <p className="sf-label text-slate-600">Generation Controls</p>
            <p className="text-[0.75rem] text-slate-500">
              Geschatte kosten: <strong>{formatCents(estCents)}</strong> · {n}× {quality} {size}
              {mode === 'new_employee' && (
                <span className="ml-[0.5rem] text-amber-700">fidelity forced to low (new_employee)</span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={fireGenerate}
            disabled={!canGenerate || genImage.isPending}
            className="inline-flex items-center gap-[0.375rem] px-[1rem] py-[0.5rem] rounded-full bg-[#3BA7E0] text-white font-semibold hover:bg-[#2a8fc2] disabled:bg-slate-300 disabled:cursor-not-allowed"
          >
            {genImage.isPending ? (
              <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin" />
            ) : (
              <Sparkles className="h-[0.875rem] w-[0.875rem]" />
            )}
            {genImage.isPending ? 'Bezig…' : 'Genereer variant'}
          </button>
        </div>

        <ProviderPicker
          value={provider}
          onChange={setProvider}
          openaiReady={props.openaiReady}
          falReady={props.falReady}
        />

        <div className="grid grid-cols-2 md:grid-cols-4 gap-[0.75rem]">
          <SelectField
            label="Formaat"
            value={size}
            onChange={(v) => setSize(v as typeof size)}
            options={[
              { value: '1024x1024', label: 'Vierkant 1024²' },
              { value: '1024x1536', label: 'Portret 1024×1536' },
              { value: '1536x1024', label: 'Landschap 1536×1024' },
            ]}
          />
          <SelectField
            label="Kwaliteit"
            value={quality}
            onChange={(v) => setQuality(v as typeof quality)}
            disabled={provider === 'fal-seedream'}
            options={[
              { value: 'low', label: 'Low (goedkoop)' },
              { value: 'medium', label: 'Medium' },
              { value: 'high', label: 'High (beste)' },
            ]}
            hint={provider === 'fal-seedream' ? 'Seedream flat price' : undefined}
          />
          <NumberField label="Aantal varianten" min={1} max={10} value={n} onChange={setN} />
          <SelectField
            label="Identity lock"
            value={mode === 'new_employee' ? 'low' : fidelity}
            onChange={(v) => setFidelity(v as typeof fidelity)}
            disabled={mode === 'new_employee' || provider === 'fal-seedream'}
            options={[
              { value: 'high', label: 'High (OpenAI input_fidelity)' },
              { value: 'low', label: 'Low (variatie toegestaan)' },
            ]}
            hint={
              mode === 'new_employee'
                ? 'Forced to low in new-employee mode'
                : provider === 'fal-seedream'
                  ? 'Seedream ondersteunt input_fidelity niet'
                  : undefined
            }
          />
          <SelectField
            label="Moderatie"
            value={moderation}
            onChange={(v) => setModeration(v as typeof moderation)}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'low', label: 'Laag' },
            ]}
          />
        </div>
      </section>

      {/* Prompt preview */}
      <section className="sf-card">
        <button
          type="button"
          onClick={() => setPreviewOpen((v) => !v)}
          className="w-full flex items-center justify-between px-[1rem] py-[0.75rem] text-left"
        >
          <div className="flex items-center gap-[0.5rem]">
            <ImageIcon className="h-[0.875rem] w-[0.875rem] text-slate-500" />
            <span className="sf-label text-slate-600">Prompt preview</span>
            {previewQ.data?.summary && (
              <span className="text-[0.75rem] text-slate-500 font-normal ml-[0.5rem]">
                {previewQ.data.summary}
              </span>
            )}
          </div>
          <ChevronRight
            className={`h-[1rem] w-[1rem] text-slate-400 transition-transform ${previewOpen ? 'rotate-90' : ''}`}
          />
        </button>
        {previewOpen && previewQ.data?.prompt && (
          <pre className="font-mono text-[0.6875rem] text-slate-700 bg-slate-50 border-t border-slate-100 p-[0.75rem] max-h-[24rem] overflow-auto whitespace-pre-wrap">
            {previewQ.data.prompt}
          </pre>
        )}
      </section>

      {/* Variant gallery */}
      <section className="sf-card p-[1rem]">
        <VariantGallery characterId={character.id} modality="image" color={character.color} />
      </section>

      {/* Character Kit Generator — batch turnaround for Higgsfield / Seedance */}
      <KitGenerator
        character={character}
        openaiReady={props.openaiReady}
        falReady={props.falReady}
      />
    </div>
  );
}

// ── Helper components ─────────────────────────────────────────────────

/**
 * If the character has an allow-list for this field, intersect with the full
 * option list so the dropdown shows only role-safe values. Falls back to the
 * full list when no allow-list is defined.
 */
function filterAllowed(allowed: string[] | null | undefined, full: string[]): string[] {
  if (!allowed || allowed.length === 0) return full;
  // Keep allowed options that exist in the catalog, preserving allowed order.
  const set = new Set(full);
  return allowed.filter((x) => set.has(x));
}

function SubBlock(props: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="mt-[0.75rem] first:mt-0 rounded-[0.5rem] border border-slate-100 bg-slate-50/40 p-[0.625rem]">
      <div className="flex items-baseline justify-between mb-[0.375rem]">
        <span className="sf-label text-slate-700 text-[0.6875rem]">{props.title}</span>
        {props.hint && <span className="text-[0.625rem] text-slate-400">{props.hint}</span>}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-[0.5rem]">{props.children}</div>
    </div>
  );
}

function Section(props: {
  title: string;
  icon: React.ReactNode;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="sf-card p-[1rem]">
      <div className="flex items-start gap-[0.5rem] mb-[0.5rem]">
        <div className="text-[#3BA7E0] mt-[0.125rem]">{props.icon}</div>
        <div className="flex-1">
          <div className="sf-label text-slate-700">{props.title}</div>
          {props.hint && <div className="text-[0.75rem] text-slate-500">{props.hint}</div>}
        </div>
      </div>
      <div className="pt-[0.25rem]">{props.children}</div>
    </section>
  );
}

function ModeButton(props: {
  active: boolean;
  onClick: () => void;
  color: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={`inline-flex items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] rounded-full border text-[0.8125rem] font-semibold transition ${
        props.active ? 'text-white' : 'bg-white text-slate-600 hover:bg-slate-50 border-slate-200'
      }`}
      style={props.active ? { backgroundColor: props.color, borderColor: props.color } : undefined}
    >
      {props.icon}
      {props.label}
    </button>
  );
}

function DnaSelect(props: {
  label: string;
  value: string | null;
  options: string[];
  onChange: (v: string) => void;
  humanizeValues?: boolean;
}) {
  const humanizeValues = props.humanizeValues !== false;
  return (
    <label className="block">
      <span className="sf-label text-slate-500 text-[0.625rem]">{props.label}</span>
      <select
        className="mt-[0.125rem] w-full rounded-[0.375rem] border border-slate-200 py-[0.375rem] px-[0.5rem] text-[0.8125rem] bg-white"
        value={props.value ?? ''}
        onChange={(e) => props.onChange(e.target.value)}
      >
        <option value="">—</option>
        {props.options.map((o) => (
          <option key={o} value={o}>
            {humanizeValues ? humanize(o) : o}
          </option>
        ))}
      </select>
    </label>
  );
}

function DnaText(props: {
  label: string;
  value: string | null;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [local, setLocal] = useState(props.value ?? '');
  useEffect(() => setLocal(props.value ?? ''), [props.value]);
  return (
    <label className="block">
      <span className="sf-label text-slate-500 text-[0.625rem]">{props.label}</span>
      <input
        className="mt-[0.125rem] w-full rounded-[0.375rem] border border-slate-200 py-[0.375rem] px-[0.5rem] text-[0.8125rem]"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={() => props.onChange(local)}
        placeholder={props.placeholder}
      />
    </label>
  );
}

function ColorField(props: {
  label: string;
  value: string | null;
  onChange: (v: string) => void;
}) {
  const [local, setLocal] = useState(props.value ?? '#000000');
  useEffect(() => setLocal(props.value ?? '#000000'), [props.value]);
  return (
    <label className="block">
      <span className="sf-label text-slate-500 text-[0.625rem]">{props.label}</span>
      <div className="mt-[0.125rem] flex items-center gap-[0.25rem]">
        <input
          type="color"
          className="h-[2.125rem] w-[2.125rem] rounded-[0.375rem] border border-slate-200 cursor-pointer"
          value={local}
          onChange={(e) => setLocal(e.target.value)}
          onBlur={() => props.onChange(local)}
        />
        <input
          className="flex-1 rounded-[0.375rem] border border-slate-200 py-[0.375rem] px-[0.5rem] text-[0.8125rem] font-mono"
          value={local}
          onChange={(e) => setLocal(e.target.value)}
          onBlur={() => props.onChange(local)}
        />
      </div>
    </label>
  );
}

function LockAxis(props: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="rounded-[0.5rem] border border-slate-200 p-[0.5rem]">
      <div className="sf-label text-slate-600 text-[0.6875rem]">{props.label}</div>
      <div className="mt-[0.25rem] flex gap-[0.125rem]">
        {LOCK_LEVELS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => props.onChange(lvl)}
            className={`flex-1 text-[0.6875rem] py-[0.25rem] rounded-[0.25rem] transition ${
              props.value === lvl
                ? lvl === 'strict'
                  ? 'bg-emerald-500 text-white'
                  : lvl === 'medium'
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-400 text-white'
                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
            }`}
          >
            {lvl}
          </button>
        ))}
      </div>
    </div>
  );
}

function DifferentiationPanel(props: {
  identity: IdentityRecord;
  onChange: (patch: Partial<IdentityRecord>) => void;
  warnings: string[];
}) {
  const { identity } = props;
  const overlaps = identity.mustNotOverlapWith ?? [];

  const teamQ = useQuery({
    queryKey: ['identity-list'],
    queryFn: async () => {
      const res = await fetch('/api/portrait-studio/identity');
      if (!res.ok) throw new Error('identity list');
      return (await res.json()) as {
        identities: Array<{
          characterId: string;
          displayName: string;
          department: string | null;
          silhouetteType: string | null;
          hairUniqueness: string | null;
          outfitUniqueness: string | null;
          objectUniqueness: string | null;
          roleObjectVariant: string | null;
          signaturePalettePrimary: string | null;
        }>;
      };
    },
  });

  function toggleOverlap(id: string) {
    const next = overlaps.includes(id) ? overlaps.filter((o) => o !== id) : [...overlaps, id];
    props.onChange({ mustNotOverlapWith: next });
  }

  return (
    <div className="space-y-[0.75rem]">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-[0.5rem]">
        <DnaSelect
          label="Silhouette type"
          value={identity.silhouetteType}
          options={[...SILHOUETTE_TYPES]}
          onChange={(v) => props.onChange({ silhouetteType: v })}
        />
        <DnaText label="Hair uniqueness" value={identity.hairUniqueness} onChange={(v) => props.onChange({ hairUniqueness: v })} />
        <DnaText label="Outfit uniqueness" value={identity.outfitUniqueness} onChange={(v) => props.onChange({ outfitUniqueness: v })} />
        <DnaText label="Object uniqueness" value={identity.objectUniqueness} onChange={(v) => props.onChange({ objectUniqueness: v })} />
      </div>
      <div>
        <div className="sf-label text-slate-500 text-[0.625rem]">
          Must NOT look like (team-safe mode)
        </div>
        <div className="mt-[0.25rem] flex flex-wrap gap-[0.25rem]">
          {(teamQ.data?.identities ?? [])
            .filter((t) => t.characterId !== identity.characterId)
            .map((t) => {
              const active = overlaps.includes(t.characterId);
              return (
                <button
                  key={t.characterId}
                  type="button"
                  onClick={() => toggleOverlap(t.characterId)}
                  className={`text-[0.6875rem] px-[0.5rem] py-[0.125rem] rounded-full border transition ${
                    active
                      ? 'bg-rose-50 text-rose-800 border-rose-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                  style={
                    active && t.signaturePalettePrimary
                      ? { borderColor: t.signaturePalettePrimary }
                      : undefined
                  }
                >
                  {t.displayName}
                </button>
              );
            })}
        </div>
      </div>
      {props.warnings.length > 0 && (
        <div className="rounded-[0.5rem] border border-amber-200 bg-amber-50 p-[0.5rem]">
          <div className="sf-label text-amber-800 text-[0.625rem]">Overlap warnings</div>
          <ul className="text-[0.75rem] text-amber-900 mt-[0.25rem] space-y-[0.125rem]">
            {props.warnings.map((w, i) => (
              <li key={i}>• {w}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function VariantSelect(props: {
  label: string;
  defaultFromDna: string | null;
  value: string | null;
  options: string[];
  onChange: (v: string | null) => void;
}) {
  const current = props.value ?? props.defaultFromDna ?? '';
  return (
    <label className="block">
      <span className="sf-label text-slate-500 text-[0.625rem]">
        {props.label}
        {props.value === null && props.defaultFromDna && (
          <span className="ml-[0.25rem] text-slate-400 font-normal">(default)</span>
        )}
      </span>
      <select
        className="mt-[0.125rem] w-full rounded-[0.375rem] border border-slate-200 py-[0.375rem] px-[0.5rem] text-[0.8125rem] bg-white"
        value={current}
        onChange={(e) => props.onChange(e.target.value === props.defaultFromDna ? null : e.target.value || null)}
      >
        <option value="">—</option>
        {props.options.map((o) => (
          <option key={o} value={o}>
            {humanize(o)}
          </option>
        ))}
      </select>
    </label>
  );
}

function VariantText(props: {
  label: string;
  defaultFromDna: string | null;
  value: string | null;
  onChange: (v: string | null) => void;
  placeholder?: string;
}) {
  const current = props.value ?? props.defaultFromDna ?? '';
  const [local, setLocal] = useState(current);
  useEffect(() => setLocal(current), [current]);
  return (
    <label className="block">
      <span className="sf-label text-slate-500 text-[0.625rem]">
        {props.label}
        {props.value === null && props.defaultFromDna && (
          <span className="ml-[0.25rem] text-slate-400 font-normal">(default)</span>
        )}
      </span>
      <input
        className="mt-[0.125rem] w-full rounded-[0.375rem] border border-slate-200 py-[0.375rem] px-[0.5rem] text-[0.8125rem]"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={() =>
          props.onChange(local === props.defaultFromDna || local === '' ? null : local)
        }
        placeholder={props.placeholder}
      />
    </label>
  );
}

function GradientField(props: {
  label: string;
  defaultFromDna?: string[];
  value: [string, string] | null;
  onChange: (v: [string, string] | null) => void;
}) {
  const fromDna = props.defaultFromDna ?? [];
  const effectiveA = props.value?.[0] ?? fromDna[0] ?? '#3BA7E0';
  const effectiveB = props.value?.[1] ?? fromDna[1] ?? '#6EC1E4';
  return (
    <div>
      <span className="sf-label text-slate-500 text-[0.625rem]">{props.label}</span>
      <div className="mt-[0.125rem] flex items-center gap-[0.25rem]">
        <input
          type="color"
          className="h-[2rem] w-[2rem] rounded-[0.375rem] border border-slate-200 cursor-pointer"
          value={effectiveA}
          onChange={(e) => props.onChange([e.target.value, effectiveB])}
        />
        <input
          type="color"
          className="h-[2rem] w-[2rem] rounded-[0.375rem] border border-slate-200 cursor-pointer"
          value={effectiveB}
          onChange={(e) => props.onChange([effectiveA, e.target.value])}
        />
        <div
          className="flex-1 h-[2rem] rounded-[0.375rem] border border-slate-200"
          style={{ background: `linear-gradient(135deg, ${effectiveA}, ${effectiveB})` }}
        />
      </div>
    </div>
  );
}

function ProviderPicker(props: {
  value: ImageProvider;
  onChange: (v: ImageProvider) => void;
  openaiReady: boolean;
  falReady: boolean;
}) {
  const options: Array<{
    id: ImageProvider;
    label: string;
    hint: string;
    disabled: boolean;
    tooltip?: string;
  }> = [
    {
      id: 'auto',
      label: 'Automatisch',
      hint: 'OpenAI primair, Seedream fallback',
      disabled: !props.openaiReady && !props.falReady,
    },
    {
      id: 'openai',
      label: 'OpenAI gpt-image-1.5',
      hint: 'Beste identity-lock ($$)',
      disabled: !props.openaiReady,
      tooltip: !props.openaiReady ? 'Voeg OpenAI API key toe' : undefined,
    },
    {
      id: 'fal-seedream',
      label: 'Seedream 4.5',
      hint: 'Flat $0.04 · 4K mogelijk',
      disabled: !props.falReady,
      tooltip: !props.falReady ? 'Voeg fal.ai API key toe' : undefined,
    },
  ];
  return (
    <div>
      <span className="sf-label text-slate-500">Provider</span>
      <div className="mt-[0.25rem] grid grid-cols-1 md:grid-cols-3 gap-[0.5rem]">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => !o.disabled && props.onChange(o.id)}
            disabled={o.disabled}
            title={o.tooltip}
            className={`text-left p-[0.625rem] rounded-[0.5rem] border transition ${
              props.value === o.id
                ? 'border-[#3BA7E0] bg-[#3BA7E0]/5 shadow-[0_0_0_3px_rgba(59,167,224,0.12)]'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            } ${o.disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <div className="text-[0.8125rem] font-semibold text-slate-900">{o.label}</div>
            <div className="text-[0.6875rem] text-slate-500 mt-[0.125rem]">{o.hint}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function SelectField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="sf-label text-slate-500">{props.label}</span>
      <select
        className="mt-[0.25rem] w-full rounded-[0.5rem] border border-slate-200 py-[0.375rem] px-[0.5rem] text-[0.8125rem] bg-white disabled:bg-slate-50 disabled:text-slate-400"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        disabled={props.disabled}
      >
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {props.hint && (
        <span className="block text-[0.6875rem] text-slate-400 mt-[0.125rem]">{props.hint}</span>
      )}
    </label>
  );
}

function NumberField(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="sf-label text-slate-500">{props.label}</span>
      <input
        type="number"
        className="mt-[0.25rem] w-full rounded-[0.5rem] border border-slate-200 py-[0.375rem] px-[0.5rem] text-[0.8125rem]"
        value={props.value}
        min={props.min}
        max={props.max}
        onChange={(e) => {
          const raw = parseInt(e.target.value, 10);
          if (!Number.isNaN(raw)) {
            props.onChange(Math.max(props.min, Math.min(props.max, raw)));
          }
        }}
      />
    </label>
  );
}

function BannerNotice(props: {
  tone: 'error' | 'success' | 'info';
  text: string;
  action?: { label: string; href: string };
  onClose: () => void;
}) {
  const bg =
    props.tone === 'error'
      ? 'bg-rose-50 border-rose-200 text-rose-900'
      : props.tone === 'success'
        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
        : 'bg-amber-50 border-amber-200 text-amber-900';
  return (
    <div role="alert" className={`rounded-[0.5rem] border ${bg} p-[0.75rem] flex items-start gap-[0.5rem]`}>
      <AlertCircle className="h-[1rem] w-[1rem] mt-[0.125rem] flex-shrink-0" />
      <div className="flex-1 text-[0.8125rem]">{props.text}</div>
      {props.action && (
        <a href={props.action.href} className="text-[0.8125rem] font-semibold underline">
          {props.action.label}
        </a>
      )}
      <button type="button" onClick={props.onClose} className="text-[0.75rem] opacity-60 hover:opacity-100">
        sluit
      </button>
    </div>
  );
}
