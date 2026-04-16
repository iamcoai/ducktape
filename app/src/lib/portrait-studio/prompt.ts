/**
 * Locked COCREATORS style prompt + per-character seeds + prompt assemblers.
 *
 * The STYLE_SYSTEM_PROMPT is never editable from the UI. The admin only
 * edits `promptCharacter` and `promptScene`; for video they edit
 * `promptMotion`. The three fields are woven into a final prompt shell
 * that every adapter receives verbatim.
 */

export type CharacterId =
  | 'alex'
  | 'linn'
  | 'sanne'
  | 'lisa'
  | 'max'
  | 'tim'
  | 'mark'
  | 'kevin'
  | 'jess'
  | 'sophie'
  | 'tom'
  | 'victor'
  | 'ravi'
  | 'daan'
  | 'eva'
  | 'nina';

export const STYLE_SYSTEM_PROMPT = `You are designing a stylized 3D AI employee.

----------------------------------------
CORE STYLE
----------------------------------------

- stylized 3D (clean, modern)
- NOT gaming, NOT fantasy
- MKB / professional world
- smooth matte materials
- soft lighting
- gradient background only

----------------------------------------
CHARACTER RULE
----------------------------------------

This is a real professional, not a hero.

Each character must feel:
- approachable
- friendly
- human
- competent

----------------------------------------
POSE
----------------------------------------

- open posture
- relaxed stance
- slight smile
- natural presence

----------------------------------------
OBJECT RULE (CRITICAL)
----------------------------------------

Each character MUST hold exactly ONE object that represents their role.

Examples:
- laptop
- notebook
- tablet
- contract folder
- coffee mug

The object must clearly communicate what they do.

----------------------------------------
OUTFIT
----------------------------------------

- modern professional clothing
- smart casual / workwear
- slightly stylized but realistic
- NO armor, NO fantasy outfits

----------------------------------------
DIVERSITY
----------------------------------------

- vary ethnicity
- vary skin tone
- vary face shapes
- vary hair types

----------------------------------------
COLOR
----------------------------------------

- soft, professional palette
- avoid neon
- balanced tones

----------------------------------------
BACKGROUND
----------------------------------------

- gradient only
- no text
- no logos
- no objects

----------------------------------------
GOAL
----------------------------------------

The result must feel like:
→ a real team of professionals
→ working in a modern company
→ stylized but believable

NOT:
→ game characters
→ fantasy heroes`;

export const MOTION_PROMPT_SHELL = `----------------------------------------
MOTION PROMPT (Seedance i2v)
----------------------------------------

The character remains in the exact same 3D stylized portrait style as the reference.
Camera stays fixed. Background is static gradient. No cuts.

Facial identity is LOCKED to the reference image. Head stays within frame.
No extreme expressions, no lip-sync speech, no gesturing beyond the described motion.`;

export interface CharacterSeed {
  character: string;
  scene: string;
  motion: string;
}

/**
 * Defaults per character — admin overrides these in the UI.
 * Character strings pull from team.ts (personality + experience + signatureMoves).
 * Scene strings apply the OBJECT RULE (one role-representative object).
 */
export const SEEDS: Record<CharacterId, CharacterSeed> = {
  alex: {
    character:
      '34yo Dutch male, CEO co-founder archetype, short dark-blonde hair, friendly warm smile, calm pragmatic presence, smart casual dress shirt with rolled sleeves',
    scene:
      'Holding a tablet showing a strategy roadmap, soft key light from camera-left, blue gradient background (COCREATORS brand #3BA7E0 → #6EC1E4)',
    motion:
      'Slight smile, natural breathing, subtle head tilt toward camera, eye blink every 2 seconds',
  },
  linn: {
    character:
      '32yo Dutch female, CEO co-founder archetype, shoulder-length brown hair, empathetic attentive smile, curious sharp expression, smart casual blazer over a soft shirt',
    scene:
      'Holding a notebook mid-thought with a pen in one hand, window light, green gradient background (#7ED957 → #3B82F6)',
    motion:
      'Slight smile, natural breathing, subtle head tilt toward camera, eye blink every 2 seconds',
  },
  sanne: {
    character:
      '29yo Dutch female growth marketer, medium-length curly hair, analytical experimental smile, energetic stance, casual workwear sweater',
    scene:
      'Holding a laptop displaying a funnel dashboard, purple gradient background (#6D28D9 → #FACC15)',
    motion: 'Natural breathing, subtle weight shift, blink, micro-smile',
  },
  lisa: {
    character:
      '30yo Dutch female brand marketer, warm creative expression, long wavy hair, perfectionist eye for detail, stylish but approachable workwear',
    scene:
      'Holding an open notebook with a color swatch, pink gradient background (#EC4899 → #FDE047)',
    motion: 'Natural breathing, subtle weight shift, blink, micro-smile',
  },
  max: {
    character:
      '33yo Dutch male enterprise sales rep, calm confident posture, short neat hair, rolled-sleeve shirt, steady friendly eyes',
    scene:
      'Holding a contract folder, teal gradient background (#14B8A6 → #F97316)',
    motion: 'Natural breathing, subtle weight shift, blink, micro-smile',
  },
  tim: {
    character:
      '31yo Dutch male lead-gen explorer, methodical patient look, dark-rimmed glasses, light beard, layered casual shirt',
    scene:
      'Holding a small tablet with prospect data, indigo gradient background (#1E1B4B → #7DD3FC)',
    motion: 'Natural breathing, subtle weight shift, blink, micro-smile',
  },
  mark: {
    character:
      '37yo Dutch male project manager, steady no-nonsense expression, shaved hair, wearing a simple dark jumper',
    scene:
      'Holding a tablet with a timeline chart, graphite gradient background (#3F3F46 → #22C55E)',
    motion: 'Natural breathing, subtle weight shift, blink, micro-smile',
  },
  kevin: {
    character:
      '28yo Dutch male operational executor, practical hands-on look, casual hoodie, short brown hair, direct friendly eye contact',
    scene:
      'Holding a coffee mug and a small task list, olive gradient background (#556B2F → #EA580C)',
    motion: 'Natural breathing, subtle weight shift, blink, micro-smile',
  },
  jess: {
    character:
      '30yo Dutch female automation architect, playful systemic mind, short bob haircut, angular glasses, minimalist top',
    scene:
      'Holding a laptop with a workflow diagram, deep purple gradient background (#1A0F2E → #7C3AED)',
    motion: 'Natural breathing, subtle weight shift, blink, micro-smile',
  },
  sophie: {
    character:
      '28yo Dutch female customer success manager, warm empathetic smile, long light-brown hair, light knit cardigan',
    scene:
      'Holding a notebook and a pen, soft pink gradient background (#F9A8D4 → #FDE68A)',
    motion: 'Natural breathing, subtle weight shift, blink, micro-smile',
  },
  tom: {
    character:
      '30yo Dutch male support engineer, calm patient presence, short dark hair, casual polo shirt, technical backpack strap visible',
    scene:
      'Holding a laptop with a ticket queue, blue gradient background (#2563EB → #8B5CF6)',
    motion: 'Natural breathing, subtle weight shift, blink, micro-smile',
  },
  victor: {
    character:
      '36yo Dutch male data analyst, precise reflective look, grey at temples, clean button-down shirt',
    scene:
      'Holding a tablet with KPI chart, near-black gradient background (#0A0A0A → #FACC15)',
    motion: 'Natural breathing, subtle weight shift, blink, micro-smile',
  },
  ravi: {
    character:
      '33yo Indo-Dutch male product owner, sharp scope-focused expression, short black hair, casual smart shirt',
    scene:
      'Holding a notebook with a PRD sketch, warm orange gradient background (#FF6B35 → #2196F3)',
    motion: 'Relaxed stance, small nod of acknowledgement, blink',
  },
  daan: {
    character:
      '29yo Dutch male frontend developer, detail-obsessed energetic look, tousled hair, hoodie over a graphic tee',
    scene:
      'Holding a laptop with a UI component library, cyan gradient background (#06B6D4 → #F43F5E)',
    motion: 'Relaxed stance, small nod of acknowledgement, blink',
  },
  eva: {
    character:
      '30yo Dutch female backend developer, thoughtful system-design look, medium brown hair tied back, comfortable sweater',
    scene:
      'Holding a laptop with a schema diagram, violet gradient background (#8B5CF6 → #10B981)',
    motion: 'Relaxed stance, small nod of acknowledgement, blink',
  },
  nina: {
    character:
      '31yo Dutch female QA engineer, skeptical-but-warm smile, short bob, sharp observation in her eyes, casual button shirt',
    scene:
      'Holding a tablet displaying a bug report screenshot, red-coral gradient background (#EF4444 → #FBBF24)',
    motion: 'Relaxed stance, small nod of acknowledgement, blink',
  },
};

export interface BuildImagePromptInput {
  characterName: string;
  promptCharacter: string;
  promptScene: string;
}

export function buildFullImagePrompt(input: BuildImagePromptInput): string {
  return [
    STYLE_SYSTEM_PROMPT,
    '',
    '----------------------------------------',
    'THIS CHARACTER',
    '----------------------------------------',
    '',
    `Subject: "${input.characterName}" — ${input.promptCharacter}`,
    '',
    `Scene: ${input.promptScene}`,
    '',
    'Identity lock: match the face, skin tone, hair, build, and glasses of reference image #1 (the "identity anchor"). Other references inform outfit, pose, and composition only.',
  ].join('\n');
}

export interface BuildMotionPromptInput {
  characterName: string;
  promptMotion: string;
}

export function buildMotionPrompt(input: BuildMotionPromptInput): string {
  return [
    MOTION_PROMPT_SHELL,
    '',
    `Subject: "${input.characterName}"`,
    `Motion: ${input.promptMotion}`,
  ].join('\n');
}

/** Soften a prompt by stripping adjectives that tend to trigger OpenAI's content policy. */
export function softenPrompt(prompt: string): string {
  const blocked = [
    'attractive',
    'sexy',
    'seductive',
    'beautiful',
    'handsome',
    'sensual',
    'alluring',
    'gorgeous',
    'hot',
  ];
  let out = prompt;
  for (const word of blocked) {
    out = out.replace(new RegExp(`\\b${word}\\b`, 'gi'), '');
  }
  return out.replace(/\s+/g, ' ').trim();
}
