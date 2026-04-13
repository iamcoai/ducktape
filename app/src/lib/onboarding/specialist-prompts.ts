/**
 * Specialist analysis configurations for the unified onboarding flow.
 *
 * Each specialist has:
 * - characterId: maps to a Soul System character in /soul/characters/
 * - sectionKey: maps to a CompanyIntelligence JSON field
 * - fields: the structured data fields this specialist fills
 * - analysisPrompt: injected into the onboarding context for the LLM
 *
 * The order follows the PRD: Alex → Lisa → Sanne → Sophie → Max → Tom → Mark → Victor
 * Each specialist builds on all previous analyses (accumulerende context).
 */

import { getAllBranches } from '@/lib/branch-templates';

/* ================================================================
   Types
   ================================================================ */

export interface FieldDef {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'chips' | 'ordered-list' | 'number' | 'currency';
  options?: string[];
  required?: boolean;
  placeholder?: string;
}

export interface SpecialistConfig {
  characterId: string;
  sectionKey: string;
  title: string;
  subtitle: string;
  fields: FieldDef[];
  analysisPrompt: string;
}

/* ================================================================
   Branch options (lazy loaded)
   ================================================================ */

function getBranchOptions(): string[] {
  try {
    return getAllBranches().map((b) => b.name);
  } catch {
    return [
      'Bouw & Installatie', 'Zakelijke Dienstverlening', 'IT & Software',
      'Marketing & Communicatie', 'Retail & E-commerce', 'Horeca',
      'Gezondheidszorg', 'Onderwijs & Training', 'Transport & Logistiek',
      'Financiële Dienstverlening', 'Vastgoed', 'Productie & Maakindustrie',
      'Energie & Duurzaamheid', 'Agrarisch', 'Juridisch',
      'Creatieve Industrie', 'Sport & Recreatie', 'Automotive',
      'Schoonmaak & Facilitair', 'Beveiliging', 'Telecom & Media',
      'Non-profit', 'Overheid', 'Techniek & Engineering', 'Overig',
    ];
  }
}

/* ================================================================
   Specialist Configurations
   ================================================================ */

export const SPECIALIST_CONFIGS: SpecialistConfig[] = [
  // ── 1. Alex/Linn (Co-CEO) — Bedrijfsprofiel ──
  {
    characterId: 'alex', // resolved at runtime to selected Co-CEO
    sectionKey: 'identity',
    title: 'Bedrijfsprofiel',
    subtitle: 'Wie zijn jullie, wat doen jullie, waar staan jullie',
    fields: [
      { key: 'companyName', label: 'Bedrijfsnaam', type: 'text', required: true },
      { key: 'coreActivity', label: 'Kernactiviteit', type: 'textarea', required: true, placeholder: 'Wat doet dit bedrijf in één alinea?' },
      { key: 'branche', label: 'Branche', type: 'select', options: getBranchOptions() },
      { key: 'subBranche', label: 'Sub-branche', type: 'text', placeholder: 'Specifieke deelbranche of specialisatie' },
      { key: 'location', label: 'Locatie / regio', type: 'text' },
      { key: 'foundedIn', label: 'Opgericht in', type: 'text' },
      { key: 'employeeCount', label: 'Aantal medewerkers', type: 'select', options: ['1-5', '6-20', '21-50', '51-200', '200+'] },
      { key: 'mission', label: 'Missie', type: 'textarea' },
      { key: 'vision', label: 'Visie', type: 'textarea' },
      { key: 'usp', label: 'Unique selling point', type: 'textarea' },
      { key: 'competitivePosition', label: 'Concurrentiepositie', type: 'textarea' },
      { key: 'coreValues', label: 'Kernwaarden', type: 'chips' },
    ],
    analysisPrompt: `Analyseer het bedrijfsprofiel. Bepaal: wie is dit bedrijf, wat doen ze, waar zitten ze, in welke branche opereren ze. Zoek naar de missie, visie, USP en kernwaarden. Wees concreet — geen vage beschrijvingen. Gebruik de website data als primaire bron.`,
  },

  // ── 2. Lisa — Branding & Tone of Voice ──
  {
    characterId: 'lisa',
    sectionKey: 'brand',
    title: 'Branding & Tone of Voice',
    subtitle: 'Hoe presenteert dit bedrijf zich aan de wereld',
    fields: [
      { key: 'toneOfVoice', label: 'Tone of voice', type: 'chips', placeholder: 'bijv. professioneel, warm, informeel, educatief' },
      { key: 'brandArchetype', label: 'Merk archetype', type: 'select', options: ['The Sage', 'The Hero', 'The Everyman', 'The Outlaw', 'The Explorer', 'The Creator', 'The Ruler', 'The Magician', 'The Lover', 'The Caregiver', 'The Jester', 'The Innocent'] },
      { key: 'coreMessage', label: 'Kernboodschap', type: 'textarea', placeholder: 'De ene zin die alles samenvat' },
      { key: 'tagline', label: 'Tagline', type: 'text' },
      { key: 'visualStyle', label: 'Visuele stijl', type: 'chips', placeholder: 'bijv. clean, minimalistisch, warm, bold' },
      { key: 'channels', label: 'Communicatiekanalen', type: 'chips' },
      { key: 'addressing', label: 'Doelgroep-aanspreking', type: 'select', options: ['je/jij', 'u', 'jullie'] },
      { key: 'storytellingStyle', label: 'Storytelling stijl', type: 'textarea' },
      { key: 'primaryColor', label: 'Primaire kleur (hex)', type: 'text', placeholder: '#3BA7E0' },
      { key: 'secondaryColor', label: 'Secundaire kleur (hex)', type: 'text', placeholder: '#8B5CF6' },
      { key: 'headingFont', label: 'Heading font', type: 'text' },
      { key: 'bodyFont', label: 'Body font', type: 'text' },
    ],
    analysisPrompt: `Analyseer de merkidentiteit en communicatiestijl. Bepaal de tone of voice, het merk archetype (Mark & Pearson framework), de kernboodschap, en het visuele DNA. Gebruik de brand colors en fonts uit de scrape assets als die beschikbaar zijn. Refereer aan wat de Co-CEO al over het bedrijf heeft gevonden.`,
  },

  // ── 3. Sanne — Doelgroep & Groei ──
  {
    characterId: 'sanne',
    sectionKey: 'customers',
    title: 'Doelgroep & Groei',
    subtitle: 'Wie zijn jullie klanten en hoe bereiken jullie ze',
    fields: [
      { key: 'idealCustomer', label: 'Ideale klant (ICP)', type: 'textarea', required: true },
      { key: 'segments', label: 'Klantsegmenten', type: 'chips' },
      { key: 'primaryAudience', label: 'Primaire doelgroep', type: 'textarea' },
      { key: 'secondaryAudience', label: 'Secundaire doelgroep', type: 'textarea' },
      { key: 'growthEngine', label: 'Groeimotor', type: 'select', options: ['Product-led', 'Sales-led', 'Marketing-led', 'Community-led'] },
      { key: 'activeChannels', label: 'Actieve kanalen', type: 'chips' },
      { key: 'funnelMaturity', label: 'Funnel maturity', type: 'select', options: ['Begin', 'Groeiend', 'Volwassen'] },
      { key: 'northStar', label: 'North Star metric', type: 'text' },
      { key: 'contentStrategy', label: 'Content strategie', type: 'textarea' },
      { key: 'seoMaturity', label: 'SEO volwassenheid', type: 'select', options: ['Geen', 'Basis', 'Gevorderd'] },
    ],
    analysisPrompt: `Analyseer de doelgroep, groeikanalen en funnel maturity via het AARRR framework. Bepaal het ICP, de primaire en secundaire doelgroep, de groeimotor, en de North Star metric. Bouw voort op de branding analyse van Lisa.`,
  },

  // ── 4. Sophie — Klanten & Customer Success ──
  {
    characterId: 'sophie',
    sectionKey: 'customerSuccess',
    title: 'Klanten & Customer Success',
    subtitle: 'Hoe ervaren jullie klanten de samenwerking',
    fields: [
      { key: 'bestCustomer', label: 'Beste klant voorbeeld', type: 'textarea' },
      { key: 'worstCustomer', label: 'Slechtste klant voorbeeld', type: 'textarea' },
      { key: 'faq', label: 'Veelgestelde vragen (FAQ)', type: 'ordered-list' },
      { key: 'objections', label: 'Top bezwaren', type: 'ordered-list' },
      { key: 'customerTypes', label: 'Klanttypes', type: 'chips' },
      { key: 'onboarding', label: 'Klant onboarding', type: 'textarea' },
      { key: 'retentionRisks', label: 'Retentie risico\'s', type: 'textarea' },
      { key: 'satisfaction', label: 'Tevredenheid indicatie', type: 'select', options: ['Laag', 'Midden', 'Hoog', 'Onbekend'] },
      { key: 'churnCauses', label: 'Churn oorzaken', type: 'chips' },
      { key: 'upsellOpportunities', label: 'Upsell mogelijkheden', type: 'textarea' },
    ],
    analysisPrompt: `Analyseer de klantreis, FAQ, bezwaren, en retentie vanuit je Customer Success expertise. Kijk naar wat klanten vragen, waar ze vastlopen, en waar upsell kansen liggen. Bouw voort op Sanne's doelgroep analyse — gebruik de ICP om specifieke klanttypen te identificeren.`,
  },

  // ── 5. Max — Sales & Pipeline ──
  {
    characterId: 'max',
    sectionKey: 'sales',
    title: 'Sales & Pipeline',
    subtitle: 'Hoe worden deals gesloten en wat is de pipeline',
    fields: [
      { key: 'pipelineStages', label: 'Pipeline stappen', type: 'ordered-list' },
      { key: 'avgDealSize', label: 'Gemiddelde dealgrootte', type: 'currency' },
      { key: 'salesCycleLength', label: 'Sales cyclus', type: 'select', options: ['Dagen', 'Weken', '1-3 maanden', '3-6 maanden', '6+ maanden'] },
      { key: 'pricingModel', label: 'Pricing model', type: 'select', options: ['Fixed', 'Per uur', 'Abonnement', 'Waarde-gebaseerd', 'Hybride'] },
      { key: 'quoteProcess', label: 'Offerteproces', type: 'textarea' },
      { key: 'closeRate', label: 'Closing percentage', type: 'number' },
      { key: 'closingIssues', label: 'Top closing issues', type: 'ordered-list' },
      { key: 'followUpStrategy', label: 'Opvolgstrategie', type: 'textarea' },
      { key: 'salesTeamSize', label: 'Sales team grootte', type: 'number' },
      { key: 'crmExperience', label: 'CRM ervaring', type: 'select', options: ['Geen', 'Spreadsheet', 'Basic CRM', 'Geavanceerd'] },
    ],
    analysisPrompt: `Analyseer de sales motion via SPIN/MEDDIC framework. Bepaal de pipeline stappen, dealgrootte, pricing, offerteproces, en closing issues. Gebruik Sophie's klanttypes en bezwaren als input voor je analyse van de sales cycle.`,
  },

  // ── 6. Tom — Aanbod & Product ──
  {
    characterId: 'tom',
    sectionKey: 'product',
    title: 'Aanbod & Product',
    subtitle: 'Wat bieden jullie aan en hoe complex is het',
    fields: [
      { key: 'coreProduct', label: 'Kernproduct / dienst', type: 'textarea', required: true },
      { key: 'additionalServices', label: 'Aanvullende diensten', type: 'chips' },
      { key: 'customVsStandard', label: 'Maatwerk vs standaard', type: 'select', options: ['Volledig maatwerk', 'Deels', 'Standaard'] },
      { key: 'recurringRevenue', label: 'Recurring revenue', type: 'select', options: ['Ja', 'Deels', 'Nee'] },
      { key: 'upsellProducts', label: 'Upsell producten', type: 'chips' },
      { key: 'complexity', label: 'Product complexiteit', type: 'select', options: ['Simpel', 'Gemiddeld', 'Complex'] },
      { key: 'documentationStatus', label: 'Documentatie status', type: 'select', options: ['Geen', 'Basis', 'Volledig'] },
      { key: 'frictionPoints', label: 'Bekende friction points', type: 'ordered-list' },
      { key: 'supportIntensity', label: 'Support intensiteit', type: 'select', options: ['Laag', 'Midden', 'Hoog'] },
      { key: 'marginIndication', label: 'Marge indicatie', type: 'select', options: ['Laag', 'Midden', 'Hoog', 'Onbekend'] },
    ],
    analysisPrompt: `Analyseer het aanbod en de productstructuur via je Root Cause Analysis expertise. Bepaal wat het kernproduct is, wat de complexiteit is, waar de friction zit, en hoe de supportlast eruitziet. Gebruik de eerdere sales en klantanalyses als context.`,
  },

  // ── 7. Mark — Operations & Delivery ──
  {
    characterId: 'mark',
    sectionKey: 'operations',
    title: 'Operations & Delivery',
    subtitle: 'Hoe worden projecten en diensten geleverd',
    fields: [
      { key: 'customerJourney', label: 'Klantreis fasen', type: 'ordered-list' },
      { key: 'projectPhases', label: 'Projectfasen', type: 'ordered-list' },
      { key: 'avgProjectDuration', label: 'Gemiddelde projectduur', type: 'select', options: ['Uren', 'Dagen', 'Weken', 'Maanden'] },
      { key: 'teamRoles', label: 'Team rollen', type: 'chips' },
      { key: 'tools', label: 'Gebruikte tools', type: 'chips' },
      { key: 'workflowMaturity', label: 'Workflow volwassenheid', type: 'select', options: ['Ad hoc', 'Deels', 'Gestructureerd', 'Geoptimaliseerd'] },
      { key: 'capacityBottleneck', label: 'Capaciteit bottleneck', type: 'textarea' },
      { key: 'qualityControl', label: 'Kwaliteitscontrole', type: 'textarea' },
      { key: 'deliveryReliability', label: 'Leverbetrouwbaarheid', type: 'select', options: ['Laag', 'Midden', 'Hoog'] },
      { key: 'slaDeadlines', label: 'SLA / deadlines', type: 'textarea' },
    ],
    analysisPrompt: `Analyseer de operationele structuur via je PRINCE2/SAFe expertise. Bepaal de klantreis, projectfasen, tools, en workflow maturity. Kijk waar de bottlenecks zitten in capaciteit en delivery. Bouw voort op alle voorgaande analyses.`,
  },

  // ── 8. Victor — Groei & Bottlenecks ──
  {
    characterId: 'victor',
    sectionKey: 'growth',
    title: 'Groei & Bottlenecks',
    subtitle: 'Het grote plaatje — waar liggen de echte kansen',
    fields: [
      { key: 'revenueTarget', label: 'Omzetdoel dit jaar', type: 'currency' },
      { key: 'growthStrategy', label: 'Groeistrategie', type: 'textarea' },
      { key: 'biggestBottleneck', label: 'Grootste bottleneck', type: 'textarea', required: true },
      { key: 'topPriorities', label: 'Top 3 prioriteiten', type: 'ordered-list' },
      { key: 'blockers', label: 'Blokkades', type: 'ordered-list' },
      { key: 'measuredKpis', label: 'KPI\'s die gemeten worden', type: 'chips' },
      { key: 'neededKpis', label: 'KPI\'s die MOETEN worden gemeten', type: 'chips' },
      { key: 'dataMaturity', label: 'Data volwassenheid', type: 'select', options: ['Geen', 'Spreadsheet', 'Dashboards', 'Predictief'] },
      { key: 'biggestOpportunity', label: 'Grootste onbenutte kans', type: 'textarea' },
      { key: 'actionAfterOnboarding', label: 'Actie #1 na onboarding', type: 'textarea' },
    ],
    analysisPrompt: `Sluit af als Data Scientist. Analyseer ALLE voorgaande bevindingen en identificeer de echte bottlenecks, KPI-gaten, en onbenutte kansen. Wees eerlijk over wat je NIET kunt bepalen. Noem concrete bevindingen van je collega's en leg uit hoe die samenhangen. Geef een concrete actie-aanbeveling voor na de onboarding.`,
  },
];

/* ================================================================
   Helpers
   ================================================================ */

/**
 * Get the specialist config for a character. For 'linn', returns the identity
 * config with characterId overridden to 'linn'.
 */
export function getSpecialistConfig(characterId: string): SpecialistConfig | undefined {
  if (characterId === 'linn') {
    const config = SPECIALIST_CONFIGS.find((c) => c.characterId === 'alex');
    return config ? { ...config, characterId: 'linn' } : undefined;
  }
  return SPECIALIST_CONFIGS.find((c) => c.characterId === characterId);
}

/**
 * Build the onboarding context JSON string that gets injected into the
 * overlay system prompt when a specialist is active.
 */
export function buildOnboardingContext(
  config: SpecialistConfig,
  scrapeData: unknown[],
  companyIntelligence: Record<string, unknown>,
  scrapeAssets?: Record<string, unknown> | null,
): string {
  return JSON.stringify({
    scrapeData: scrapeData.slice(0, 15),
    companyIntelligence,
    scrapeAssets: scrapeAssets ?? null,
    analysisPrompt: config.analysisPrompt,
    fieldsToFill: config.fields
      .map((f) => `- ${f.key}: ${f.label} (${f.type}${f.required ? ', verplicht' : ''})`)
      .join('\n'),
  });
}

/**
 * Get all specialist configs in the correct analysis order.
 */
export function getSpecialistOrder(): SpecialistConfig[] {
  return SPECIALIST_CONFIGS;
}
