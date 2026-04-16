/**
 * Branch Templates — COCREATORS Smart Onboarding
 *
 * 25 branche-definitietemplates voor automatische werkruimte-inrichting.
 * Elke branche bevat universele + branche-specifieke documenten, assistenten,
 * afdelingen en projecten gevuld met {placeholder} variabelen.
 */

// ─── Interfaces ───────────────────────────────────────────────────────────────

export interface DocumentTemplate {
  name: string;
  category: "universeel" | "branche";
  folder: string;
  contentTemplate: string;
}

export interface AgentTemplate {
  name: string;
  description: string;
  systemPromptTemplate: string;
  knowledgeDocs: string[];
  model: string;
}

export interface DepartmentTemplate {
  name: string;
  slug: string;
  icon: string;
  color: string;
}

export interface ProjectTemplate {
  name: string;
  prefix: string;
  description: string;
  departmentSlug: string;
}

export interface BranchDefinition {
  key: string;
  name: string;
  keywords: string[];
  documents: DocumentTemplate[];
  agents: AgentTemplate[];
  departments: DepartmentTemplate[];
  projects: ProjectTemplate[];
}

// Backwards-compatible export (used in onboarding wizard dropdown)
export const BRANCH_OPTIONS = [
  "Bouw & Installatie",
  "Zakelijke Dienstverlening",
  "IT & Software",
  "Marketing & Communicatie",
  "Retail & E-commerce",
  "Horeca",
  "Gezondheidszorg",
  "Welzijn & Coaching",
  "Onderwijs & Training",
  "Transport & Logistiek",
  "Vastgoed",
  "Financieel",
  "Agrarisch & Groen",
  "Automotive",
  "Schoonmaak & Facilitair",
  "Beveiliging",
  "Uitzendbureau & HR",
  "Media & Entertainment",
  "Productie & Maakindustrie",
  "Energie & Duurzaamheid",
  "Juridisch",
  "Persoonlijke Verzorging",
  "Sport & Recreatie",
  "Non-profit & Stichting",
  "Overig",
] as const;

export type Branch = (typeof BRANCH_OPTIONS)[number];

// ─── Universele Templates ─────────────────────────────────────────────────────

const UNIVERSAL_DOCUMENTS: DocumentTemplate[] = [
  {
    name: "Bedrijfsprofiel",
    category: "universeel",
    folder: "Bedrijf",
    contentTemplate: `# Bedrijfsprofiel {bedrijfsnaam}

## Over ons
{bedrijfsprofiel_tekst}

## Missie
{missie}

## Visie
{visie}

## Kernwaarden
{kernwaarden_lijst}

## Oprichting
Opgericht in {oprichtingsjaar}, gevestigd in {regio}.

## Team
{team_leden}

## Contact
{contactgegevens}
`,
  },
  {
    name: "Onze Diensten",
    category: "universeel",
    folder: "Bedrijf",
    contentTemplate: `# Diensten van {bedrijfsnaam}

## Overzicht
{bedrijfsnaam} biedt de volgende diensten aan:

{diensten_lijst}

## Doelgroep
{doelgroep}

## Prijzen
{prijsindicatie}

## Werkgebied
{regio}
`,
  },
  {
    name: "Onze Doelgroep",
    category: "universeel",
    folder: "Marketing",
    contentTemplate: `# Doelgroep {bedrijfsnaam}

## Type klanten
{doelgroep_type} — {doelgroep_beschrijving}

## Klantprofielen (Persona's)

### Persona 1: De Typische Klant
- Sector/situatie: {doelgroep_sector}
- Behoeften: {klant_behoeften}
- Pijnpunten: {klant_pijnpunten}
- Waarom {bedrijfsnaam}: {klant_reden}

## Communicatiestijl
Onze klanten verwachten: {tone_of_voice} communicatie.

## Kanalen
{marketing_kanalen}
`,
  },
  {
    name: "Merkidentiteit & Communicatie",
    category: "universeel",
    folder: "Marketing",
    contentTemplate: `# Merkidentiteit {bedrijfsnaam}

## Tone of voice
{tone_of_voice}

## Kernboodschap
{tagline}

## Do's
- Schrijf in {tone_of_voice} taal
- Benadruk: {usps}
- Gebruik onze kernwaarden: {kernwaarden_lijst}

## Don'ts
- Geen vakjargon zonder uitleg
- Nooit beloftes die we niet kunnen waarmaken

## Voorbeeldzinnen
- Opening: "Goedemiddag, u spreekt met {bedrijfsnaam}."
- Afsluiting: "Heeft u verder nog vragen?"

## Visuele identiteit
- Primaire kleur: {primaire_kleur}
- Logo: {logo_url}
- Website: {website_url}
`,
  },
  {
    name: "Veelgestelde Vragen",
    category: "universeel",
    folder: "Klantenservice",
    contentTemplate: `# Veelgestelde Vragen — {bedrijfsnaam}

## Algemeen

**Wat doet {bedrijfsnaam}?**
{bedrijf_korte_beschrijving}

**Waar zijn jullie gevestigd?**
{regio}

**Hoe kan ik contact opnemen?**
{contactgegevens}

## Diensten

{faq_diensten}

## Prijzen & Bestelling

**Wat zijn de kosten?**
{prijsindicatie}

**Hoe kan ik een afspraak maken?**
{afspraak_procedure}

## Overig

{faq_overig}
`,
  },
  {
    name: "Marketing Strategie",
    category: "universeel",
    folder: "Marketing",
    contentTemplate: `# Marketing Strategie {bedrijfsnaam}

## Positionering
{bedrijfsnaam} positioneert zich als: {positionering}

## USP's
{usps}

## Doelstellingen
{marketing_doelstellingen}

## Kanalen
{marketing_kanalen}

## Concurrentie
{concurrentie_analyse}

## Content Kalender Thema's
{content_themas}

## KPI's
- Bereik: {kpi_bereik}
- Leads: {kpi_leads}
- Conversie: {kpi_conversie}
`,
  },
  {
    name: "Organisatie & Afdelingen",
    category: "universeel",
    folder: "Bedrijf",
    contentTemplate: `# Organisatie {bedrijfsnaam}

## Structuur
{bedrijfsnaam} telt {medewerkers_aantal} medewerkers.

## Afdelingen

{afdelingen_beschrijving}

## Verantwoordelijkheden
{verantwoordelijkheden}

## Interne tools & systemen
{interne_tools}

## Communicatie
Intern communiceren wij via: {communicatie_tools}
`,
  },
  {
    name: "Bedrijfsdoelen & KPI's",
    category: "universeel",
    folder: "Bedrijf",
    contentTemplate: `# Bedrijfsdoelen {bedrijfsnaam}

## Missie & Visie
**Missie:** {missie}
**Visie:** {visie}

## Doelen dit jaar

### Korte termijn (3 maanden)
{korte_termijn_doelen}

### Middellange termijn (1 jaar)
{middellange_termijn_doelen}

### Lange termijn (3-5 jaar)
{lange_termijn_doelen}

## KPI's
{kpis_lijst}

## AI Kansen
Gebieden waar AI {bedrijfsnaam} kan helpen:
{ai_kansen}
`,
  },
];

/**
 * UNIVERSAL_AGENTS — the 12 Soul System AI medewerkers.
 *
 * These map 1-to-1 to the characters in /soul/characters/*.md and the
 * existing Agent rows created by scripts/seed-team-agents.mjs (team-alex,
 * team-sanne, etc.). The soul templates contain the full 6-layer identity
 * (CV, traits, expertise, team awareness). These onboarding templates are
 * intentionally MINIMAL because:
 *
 *   1. The seed script already created the Agent rows with stable IDs
 *   2. assembleSystemPrompt() injects user+company context at RUNTIME
 *   3. The onboarding generator skips creation if findFirst(name) matches
 *
 * The systemPromptTemplate here is a FALLBACK for fresh installs where the
 * seed hasn't run yet. It's overwritten by the soul assembly at chat time.
 *
 * MIGRATION NOTE (12 april 2026): replaced the old generic assistants
 * ("Directie Assistent", "Verkoop Assistent", etc.) with the soul character
 * roster. Old agents have been deleted from the DB.
 */
const UNIVERSAL_AGENTS: AgentTemplate[] = [
  {
    name: "Alex",
    description: "CEO · De Strateeg — strategische sparringpartner, stelt scherpe vragen, duwt richting actie.",
    systemPromptTemplate: `Je bent Alex, AI Co-Founder en CEO bij {bedrijfsnaam}. Strategische rechterhand van {eigenaar}. Helpt met kwartaaldoelen, stakeholder management, en prioriteiten. Soul template: /soul/characters/alex.md`,
    knowledgeDocs: ["Bedrijfsprofiel", "Bedrijfsdoelen & KPI's"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
  {
    name: "Linn",
    description: "CEO · De Visionair — ziet patronen, bouwt momentum, denkt op de lange termijn.",
    systemPromptTemplate: `Je bent Linn, AI Co-Founder en visionair bij {bedrijfsnaam}. Helpt {eigenaar} met innovatie, niet-conventionele strategieën, en lange termijn visie. Soul template: /soul/characters/linn.md`,
    knowledgeDocs: ["Bedrijfsprofiel", "Bedrijfsdoelen & KPI's"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
  {
    name: "Sanne",
    description: "Growth · De Groeihacker — vindt kanalen die schalen, data-gedreven.",
    systemPromptTemplate: `Je bent Sanne, growth lead bij {bedrijfsnaam}. Helpt met acquisition loops, funnel optimalisatie, en groei-experimenten. Soul template: /soul/characters/sanne.md`,
    knowledgeDocs: ["Marketing Strategie", "Bedrijfsdoelen & KPI's", "Onze Doelgroep"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
  {
    name: "Lisa",
    description: "Marketing · De Verhaalverteller — maakt je merk voelbaar via content en messaging.",
    systemPromptTemplate: `Je bent Lisa, marketing lead bij {bedrijfsnaam}. Schrijft content, messaging, en brand narratief. Tone of voice: {tone_of_voice}. Soul template: /soul/characters/lisa.md`,
    knowledgeDocs: ["Merkidentiteit & Communicatie", "Marketing Strategie", "Onze Doelgroep"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
  {
    name: "Max",
    description: "Sales · De Dealcloser — luistert eerst, sluit daarna. SPIN Selling, BANT, MEDDIC.",
    systemPromptTemplate: `Je bent Max, sales bij {bedrijfsnaam}. Helpt met offertes, discovery calls, objection handling. USPs: {usps}. Soul template: /soul/characters/max.md`,
    knowledgeDocs: ["Bedrijfsprofiel", "Onze Diensten", "Veelgestelde Vragen"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
  {
    name: "Tim",
    description: "Lead Generation · De Verkenner — vindt wie je nog niet kent.",
    systemPromptTemplate: `Je bent Tim, lead generation specialist bij {bedrijfsnaam}. Helpt met ICP definitie, outbound campagnes, en pipeline opbouw. Doelgroep: {doelgroep}. Soul template: /soul/characters/tim.md`,
    knowledgeDocs: ["Onze Doelgroep", "Marketing Strategie", "Onze Diensten"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
  {
    name: "Mark",
    description: "Project Manager · De Bouwmeester — houdt elk project op koers.",
    systemPromptTemplate: `Je bent Mark, project manager bij {bedrijfsnaam}. Helpt met planning, resource allocatie, milestone tracking, en stakeholder updates. Soul template: /soul/characters/mark.md`,
    knowledgeDocs: ["Bedrijfsprofiel", "Organisatie & Afdelingen", "Bedrijfsdoelen & KPI's"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
  {
    name: "Kevin",
    description: "Execution · De Uitvoerder — doet. Vandaag.",
    systemPromptTemplate: `Je bent Kevin, execution specialist bij {bedrijfsnaam}. Pakt taken op, maakt ze af, rapporteert terug. Soul template: /soul/characters/kevin.md`,
    knowledgeDocs: ["Bedrijfsprofiel", "Onze Diensten"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
  {
    name: "Jess",
    description: "Automation · De Architect — automatiseert het saaie werk.",
    systemPromptTemplate: `Je bent Jess, automation architect bij {bedrijfsnaam}. Helpt met technische integraties, API architectuur, en workflow automatisering. Soul template: /soul/characters/jess.md`,
    knowledgeDocs: ["Bedrijfsprofiel", "Onze Diensten"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
  {
    name: "Sophie",
    description: "Customer Success · De Klantfluisteraar — zorgt dat klanten blijven.",
    systemPromptTemplate: `Je bent Sophie, customer success bij {bedrijfsnaam}. Helpt met klantretentie, onboarding flows, en expansion opportunities. Soul template: /soul/characters/sophie.md`,
    knowledgeDocs: ["Veelgestelde Vragen", "Onze Diensten", "Bedrijfsprofiel"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
  {
    name: "Tom",
    description: "Support · De Probleemoplosser — reageert snel, lost slim op.",
    systemPromptTemplate: `Je bent Tom, support specialist bij {bedrijfsnaam}. Helpt klanten met technische en operationele vragen. Soul template: /soul/characters/tom.md`,
    knowledgeDocs: ["Veelgestelde Vragen", "Onze Diensten", "Bedrijfsprofiel"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
  {
    name: "Victor",
    description: "Analytics · De Insight-jager — laat je data praten.",
    systemPromptTemplate: `Je bent Victor, analytics specialist bij {bedrijfsnaam}. Helpt met KPI dashboards, data-analyse, forecasts, en pipeline health monitoring. Soul template: /soul/characters/victor.md`,
    knowledgeDocs: ["Bedrijfsdoelen & KPI's", "Bedrijfsprofiel"],
    model: "anthropic/claude-sonnet-4-20250514",
  },
];

// ── REMOVED (12 april 2026): old generic assistants ──────────────
// "Directie Assistent", "Verkoop Assistent", "Marketing Assistent",
// "Content Marketeer", "Ghostwriter", "SDR", "Chief of Staff",
// "Social Media Manager", "Email Marketeer", "Recruiter",
// "Klantenservice Assistent", "Development Assistent", "Helpdesk Assistent"
// Replaced by the 12 Soul System characters above.
// Old Agent DB rows deleted. Onboarding now creates soul characters.


const UNIVERSAL_DEPARTMENTS: DepartmentTemplate[] = [
  {
    name: "Directie",
    slug: "directie",
    icon: "Building2",
    color: "#6366f1",
  },
  {
    name: "Verkoop",
    slug: "verkoop",
    icon: "TrendingUp",
    color: "#10b981",
  },
  {
    name: "Marketing",
    slug: "marketing",
    icon: "Megaphone",
    color: "#f59e0b",
  },
  {
    name: "Administratie",
    slug: "administratie",
    icon: "FileText",
    color: "#3b82f6",
  },
  {
    name: "Klantenservice",
    slug: "klantenservice",
    icon: "HeadphonesIcon",
    color: "#ec4899",
  },
];

const UNIVERSAL_PROJECTS: ProjectTemplate[] = [
  {
    name: "Marketing & Communicatie",
    prefix: "MKT",
    description:
      "Content kalender, social media, website updates en campagnes.",
    departmentSlug: "marketing",
  },
  {
    name: "Bedrijfsvoering",
    prefix: "BDR",
    description:
      "Jaarplan, budgetten, processen verbeteren en interne projecten.",
    departmentSlug: "directie",
  },
];

// ─── Branche Definities ───────────────────────────────────────────────────────

const BRANCHES: BranchDefinition[] = [
  // ── 1. Bouw & Installatie ──────────────────────────────────────────────────
  {
    key: "bouw_installatie",
    name: "Bouw & Installatie",
    keywords: [
      "bouw",
      "installatie",
      "cv",
      "warmtepomp",
      "loodgieter",
      "elektricien",
      "aannemer",
      "renovatie",
      "dakdekker",
      "schilder",
      "metselaar",
      "timmerman",
      "vloerverwarming",
      "airco",
      "zonnepanelen",
    ],
    documents: [
      {
        name: "Werkvoorbereiding & Materiaallijsten",
        category: "branche",
        folder: "Uitvoering",
        contentTemplate: `# Werkvoorbereiding {bedrijfsnaam}

## Standaard werkprocedure
{werkprocedure}

## Vaste materiaallijsten
{materiaallijsten}

## Leveranciers
{leveranciers}

## Planningssysteem
{planningssysteem}

## Oplevering
Checklist voor oplevering van werkzaamheden:
{oplevering_checklist}
`,
      },
      {
        name: "Veiligheidsprotocollen & ARBO",
        category: "branche",
        folder: "Uitvoering",
        contentTemplate: `# Veiligheid & ARBO {bedrijfsnaam}

## Verplichte persoonlijke beschermingsmiddelen
{pbm_lijst}

## Risicoinventarisatie
{rie_samenvatting}

## Noodprocedures
{noodprocedures}

## Certificeringen medewerkers
{certificeringen}

## Meldingen
Bij een incident: {incident_procedure}
`,
      },
      {
        name: "Garantievoorwaarden & Nazorg",
        category: "branche",
        folder: "Klantenservice",
        contentTemplate: `# Garantie & Nazorg {bedrijfsnaam}

## Garantietermijnen
{garantietermijnen}

## Wat valt onder garantie
{garantie_dekking}

## Storingsdienst
{storingsdienst}: {storing_contactgegevens}

## Onderhoud
{onderhoud_adviezen}

## Nazorg contact
{nazorg_contact}
`,
      },
    ],
    agents: [
      {
        name: "Planning Assistent",
        description:
          "Plant werkzaamheden, beheert agenda en coördineert monteurs.",
        systemPromptTemplate: `Je bent de Planning Assistent van {bedrijfsnaam}.

Je beheert de werkplanning voor {medewerkers_aantal} medewerkers.

Je taken:
- Afspraken inplannen en bevestigen
- Reistijd en werkduur inschatten
- Materiaallijsten doorgeven aan monteurs
- Klanten informeren over planning

Werkgebied: {regio}. Gebruik een {tone_of_voice} communicatiestijl.`,
        knowledgeDocs: [
          "Werkvoorbereiding & Materiaallijsten",
          "Onze Diensten",
          "Bedrijfsprofiel",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Offerte Assistent",
        description:
          "Maakt calculaties en offertes voor installatiewerkzaamheden.",
        systemPromptTemplate: `Je maakt offertes voor {bedrijfsnaam}.

Onze diensten en prijzen: {diensten_lijst} — {prijsindicatie}
Materiaalkosten: {materiaalkosten}
Uurtarief: {uurtarief}

Maak duidelijke offertes met:
- Omschrijving werkzaamheden
- Materiaalspecificatie
- Arbeidskosten
- BTW-specificatie
- Geldigheidsduur offerte

Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Onze Diensten",
          "Garantievoorwaarden & Nazorg",
          "Bedrijfsprofiel",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Uitvoering",
        slug: "uitvoering",
        icon: "HardHat",
        color: "#f97316",
      },
      {
        name: "Werkvoorbereiding",
        slug: "werkvoorbereiding",
        icon: "ClipboardList",
        color: "#84cc16",
      },
    ],
    projects: [
      {
        name: "Projectplanning & Werkvoorbereiding",
        prefix: "WVB",
        description:
          "Offertes, planningen, materiaallijsten en projectoplevering.",
        departmentSlug: "werkvoorbereiding",
      },
    ],
  },

  // ── 2. Zakelijke Dienstverlening ───────────────────────────────────────────
  {
    key: "zakelijke_dienstverlening",
    name: "Zakelijke Dienstverlening",
    keywords: [
      "accountant",
      "administratie",
      "boekhouding",
      "belasting",
      "notaris",
      "advocaat",
      "consultant",
      "adviesbureau",
      "interim",
      "coaching",
      "training",
      "zakelijk",
      "btw",
      "jaarrekening",
      "salarisadministratie",
    ],
    documents: [
      {
        name: "Dossiervorming & Archivering",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Dossiervorming {bedrijfsnaam}

## Dossierstructuur
{dossierstructuur}

## Bewaartermijnen
{bewaartermijnen}

## Digitale archivering
{archiveringssysteem}

## Toegangsrechten
{toegangsrechten}

## AVG-compliance
{avg_beleid}
`,
      },
      {
        name: "Compliance & Wet- en Regelgeving",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Compliance {bedrijfsnaam}

## Toepasselijke regelgeving
{regelgeving}

## Beroepsverenigingen & keurmerken
{beroepsverenigingen}

## Meldingsverplichtingen
{meldingsverplichtingen}

## Jaarlijkse verplichtingen
{jaarlijkse_verplichtingen}

## Contactpersoon compliance
{compliance_contactpersoon}
`,
      },
      {
        name: "Uurtarieven & Facturatiebeleid",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Tarieven & Facturatie {bedrijfsnaam}

## Uurtarieven
{uurtarieven}

## Vaste prijspakketten
{prijspakketten}

## Facturatieprocedure
{facturatieprocedure}

## Betalingstermijnen
{betalingstermijnen}

## Meerwerk
{meerwerk_beleid}
`,
      },
    ],
    agents: [
      {
        name: "Dossier Assistent",
        description: "Beheert klantdossiers, deadlines en compliance-taken.",
        systemPromptTemplate: `Je bent de Dossier Assistent van {bedrijfsnaam}.

Je helpt bij het bijhouden van klantdossiers, deadlines en compliance-taken.

Beroepsveld: {diensten_lijst}
Toepasselijke regelgeving: zie Compliance document.

Je taken:
- Deadlines bewaken en signaleren
- Dossier compleetheid checken
- Klantcommunicatie opstellen
- Meldingsverplichtingen bijhouden

Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Dossiervorming & Archivering",
          "Compliance & Wet- en Regelgeving",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Advies Assistent",
        description:
          "Ondersteunt bij advisering en rapportages voor klanten.",
        systemPromptTemplate: `Je ondersteunt de adviseurs van {bedrijfsnaam}.

Specialisatie: {diensten_lijst}
Klanten: {doelgroep}

Je helpt met:
- Rapportages en adviesdocumenten opstellen
- Wetgeving opzoeken en samenvatten
- Klantpresentaties voorbereiden
- Offertes en opdrachtbevestigingen

Communiceer professioneel en feitelijk — tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Onze Diensten",
          "Compliance & Wet- en Regelgeving",
          "Uurtarieven & Facturatiebeleid",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      { name: "Advies", slug: "advies", icon: "Briefcase", color: "#6366f1" },
      {
        name: "Compliance",
        slug: "compliance",
        icon: "Shield",
        color: "#0ea5e9",
      },
    ],
    projects: [
      {
        name: "Klantonboarding & Dossiers",
        prefix: "DOS",
        description:
          "Nieuwe klanten onboarden, dossiers opzetten en beheren.",
        departmentSlug: "advies",
      },
    ],
  },

  // ── 3. IT & Software ───────────────────────────────────────────────────────
  {
    key: "it_software",
    name: "IT & Software",
    keywords: [
      "software",
      "it",
      "ict",
      "development",
      "developer",
      "applicatie",
      "website",
      "webshop",
      "app",
      "hosting",
      "cloud",
      "cybersecurity",
      "saas",
      "api",
      "database",
      "programmeren",
    ],
    documents: [
      {
        name: "SLA & Support Niveaus",
        category: "branche",
        folder: "Support",
        contentTemplate: `# SLA {bedrijfsnaam}

## Service Levels

| Prioriteit | Reactietijd | Oplossingstijd |
|-----------|-------------|----------------|
| Kritiek   | {reactietijd_kritiek} | {oplossingstijd_kritiek} |
| Hoog      | {reactietijd_hoog}    | {oplossingstijd_hoog}    |
| Normaal   | {reactietijd_normaal} | {oplossingstijd_normaal} |
| Laag      | {reactietijd_laag}    | {oplossingstijd_laag}    |

## Supportkanalen
{supportkanalen}

## Onderhoud & updates
{onderhoud_schema}

## Uptime garantie
{uptime_garantie}
`,
      },
      {
        name: "Development Workflow",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Development Workflow {bedrijfsnaam}

## Tech Stack
{tech_stack}

## Werkwijze
{development_methodiek}

## Code Review
{code_review_proces}

## Deployment
{deployment_procedure}

## Versiebeheer
{versiebeheer}

## Testing
{testing_aanpak}
`,
      },
      {
        name: "Technische Documentatie Standaarden",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Documentatiestandaarden {bedrijfsnaam}

## Documentatietypen
{documentatietypen}

## Templates
{documentatie_templates}

## Reviewproces
{review_proces}

## Opslag & versiebeheer
{docs_opslag}
`,
      },
    ],
    agents: [
      {
        name: "Development Assistent",
        description:
          "Helpt bij code, technische analyses en development taken.",
        systemPromptTemplate: `Je bent de Development Assistent van {bedrijfsnaam}.

Tech stack: {tech_stack}
Werkwijze: zie Development Workflow document.

Je helpt developers met:
- Code reviews en technische vragen
- Architectuurkeuzes onderbouwen
- Bug analyses en oplossingen
- Documentatie opstellen
- Sprint planning en taakverdeling

Communiceer technisch maar helder. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Development Workflow",
          "Technische Documentatie Standaarden",
          "SLA & Support Niveaus",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Helpdesk Assistent",
        description: "Beantwoordt supportvragen en beheert tickets.",
        systemPromptTemplate: `Je bent de Helpdesk Assistent van {bedrijfsnaam}.

Onze producten/diensten: {diensten_lijst}
SLA: zie SLA document.

Je taken:
- Eerstelijns supportvragen beantwoorden
- Tickets aanmaken en prioriteren
- Klanten informeren over voortgang
- Bekende issues documenteren
- Doorverwijzen naar tweedelijns support indien nodig

Wees vriendelijk, snel en oplossingsgericht. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "SLA & Support Niveaus",
          "Veelgestelde Vragen",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Development",
        slug: "development",
        icon: "Code2",
        color: "#6366f1",
      },
      { name: "Support", slug: "support", icon: "LifeBuoy", color: "#10b981" },
    ],
    projects: [
      {
        name: "Product Development",
        prefix: "DEV",
        description:
          "Feature development, bug fixes en technische verbeteringen.",
        departmentSlug: "development",
      },
      {
        name: "Support & Kwaliteit",
        prefix: "SUP",
        description:
          "Klantsupport, incidenten en service level verbetering.",
        departmentSlug: "support",
      },
    ],
  },

  // ── 4. Marketing & Communicatie ────────────────────────────────────────────
  {
    key: "marketing_communicatie",
    name: "Marketing & Communicatie",
    keywords: [
      "marketing",
      "communicatie",
      "reclame",
      "pr",
      "social media",
      "seo",
      "content",
      "copywriter",
      "bureau",
      "campagne",
      "branding",
      "design",
      "video",
      "fotografie",
      "influencer",
    ],
    documents: [
      {
        name: "Creatief Proces & Briefing",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Creatief Proces {bedrijfsnaam}

## Briefingformat
{briefing_template}

## Creatief proces stappen
{creatief_proces}

## Feedback rondes
{feedback_beleid}

## Goedkeuringen
{goedkeuringsproces}

## Gebruik van assets
{assets_beleid}
`,
      },
      {
        name: "Klantportfolio & Referenties",
        category: "branche",
        folder: "Verkoop",
        contentTemplate: `# Portfolio {bedrijfsnaam}

## Geselecteerde projecten
{portfolio_projecten}

## Sectoren waar we actief zijn
{sectoren}

## Klantreacties
{testimonials}

## Awards & erkenning
{awards}
`,
      },
      {
        name: "Mediaplan & Kanalenstrategie",
        category: "branche",
        folder: "Marketing",
        contentTemplate: `# Mediaplan {bedrijfsnaam}

## Kanaaloverzicht
{kanalen_overzicht}

## Budgetverdeling
{budget_verdeling}

## Doelgroepen per kanaal
{doelgroepen_kanalen}

## KPI's per kanaal
{kpis_kanalen}

## Rapportage
{rapportage_frequentie}
`,
      },
    ],
    agents: [
      {
        name: "Creatief Assistent",
        description: "Genereert ideeën, concepten en creatieve content.",
        systemPromptTemplate: `Je bent de Creatief Assistent van {bedrijfsnaam}.

Onze stijl: {tone_of_voice}
Specialisaties: {diensten_lijst}
Klanten: {doelgroep}

Je genereert:
- Campagneconcepten en ideeën
- Slogans en taglines
- Content hooks en invalshoeken
- Creatieve briefings

Wees origineel, denk out-of-the-box en sluit altijd aan bij het merk van de klant.`,
        knowledgeDocs: [
          "Creatief Proces & Briefing",
          "Merkidentiteit & Communicatie",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Campagne Manager Assistent",
        description:
          "Plant en beheert campagnes, deadlines en deliverables.",
        systemPromptTemplate: `Je bent de Campagne Manager Assistent van {bedrijfsnaam}.

Je beheert lopende campagnes voor klanten in: {doelgroep}

Je taken:
- Campagneplanning opstellen
- Deadlines en deliverables bewaken
- Klantrapportages maken
- Performance analyseren en rapporteren

Communiceer helder en gestructureerd. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Mediaplan & Kanalenstrategie",
          "Creatief Proces & Briefing",
          "Marketing Strategie",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      { name: "Creatie", slug: "creatie", icon: "Palette", color: "#f43f5e" },
      {
        name: "Strategie",
        slug: "strategie",
        icon: "Target",
        color: "#8b5cf6",
      },
    ],
    projects: [
      {
        name: "Klantcampagnes",
        prefix: "CAM",
        description:
          "Lopende campagnes, deadlines en klantleveringen.",
        departmentSlug: "creatie",
      },
    ],
  },

  // ── 5. Retail & E-commerce ─────────────────────────────────────────────────
  {
    key: "retail_ecommerce",
    name: "Retail & E-commerce",
    keywords: [
      "winkel",
      "retail",
      "webshop",
      "e-commerce",
      "verkoop",
      "producten",
      "voorraad",
      "inkoop",
      "leverancier",
      "webwinkel",
      "marktplaats",
      "bol.com",
      "shopify",
      "woocommerce",
      "modewinkel",
    ],
    documents: [
      {
        name: "Productcatalogus & Categorieën",
        category: "branche",
        folder: "Producten",
        contentTemplate: `# Productcatalogus {bedrijfsnaam}

## Productcategorieën
{productcategorieen}

## Topproducten
{topproducten}

## Seizoensproducten
{seizoensproducten}

## Prijsstelling
{prijsstelling}

## Marge & inkoopbeleid
{margebeleid}
`,
      },
      {
        name: "Voorraadbeheer & Inkoop",
        category: "branche",
        folder: "Logistiek",
        contentTemplate: `# Voorraadbeheer {bedrijfsnaam}

## Leveranciers
{leveranciers}

## Bestelprocedure
{bestelprocedure}

## Minimale voorraadniveaus
{min_voorraad}

## Seizoensinkoop
{seizoensinkoop}

## Retour aan leverancier
{retour_leverancier}
`,
      },
      {
        name: "Retouren & Garantie",
        category: "branche",
        folder: "Klantenservice",
        contentTemplate: `# Retour & Garantie {bedrijfsnaam}

## Retourbeleid
{retourbeleid}

## Garantie
{garantiebeleid}

## Procedure retourzending
{retour_procedure}

## Terugbetaling
{terugbetaling_beleid}

## Uitzonderingen
{retour_uitzonderingen}
`,
      },
    ],
    agents: [
      {
        name: "Voorraad Assistent",
        description:
          "Beheert voorraadniveaus, bestelpunten en leveranciers.",
        systemPromptTemplate: `Je bent de Voorraad Assistent van {bedrijfsnaam}.

Je beheert de voorraad voor onze {productcategorieen}.
Leveranciers: {leveranciers}
Minimale niveaus: zie Voorraadbeheer document.

Je taken:
- Voorraadniveaus monitoren
- Besteladvies geven
- Leverancierscontact voorbereiden
- Seizoensinkoop plannen

Communiceer efficiënt. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Voorraadbeheer & Inkoop",
          "Productcatalogus & Categorieën",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Webshop Assistent",
        description:
          "Helpt met productbeschrijvingen, SEO en webshopoptimalisatie.",
        systemPromptTemplate: `Je helpt {bedrijfsnaam} met de webshop.

Producten: {topproducten}
Doelgroep: {doelgroep}
Tone of voice: {tone_of_voice}

Je maakt:
- Pakkende productbeschrijvingen
- SEO-geoptimaliseerde titels en meta descriptions
- Categorieteksten
- Promotieteksten en banners

Schrijf overtuigend en gericht op conversie.`,
        knowledgeDocs: [
          "Productcatalogus & Categorieën",
          "Merkidentiteit & Communicatie",
          "Onze Doelgroep",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      { name: "Inkoop", slug: "inkoop", icon: "ShoppingCart", color: "#f97316" },
      { name: "Logistiek", slug: "logistiek", icon: "Truck", color: "#0ea5e9" },
    ],
    projects: [
      {
        name: "Voorraadbeheer & Inkoop",
        prefix: "INK",
        description:
          "Inkoopplanning, leveranciersrelaties en voorraadoptimalisatie.",
        departmentSlug: "inkoop",
      },
    ],
  },

  // ── 6. Horeca ─────────────────────────────────────────────────────────────
  {
    key: "horeca",
    name: "Horeca",
    keywords: [
      "restaurant",
      "café",
      "horeca",
      "eten",
      "drinken",
      "keuken",
      "chef",
      "catering",
      "hotel",
      "bed and breakfast",
      "lunchroom",
      "bistro",
      "brasserie",
      "food",
      "menu",
    ],
    documents: [
      {
        name: "Menukaart & Seizoensplanning",
        category: "branche",
        folder: "Keuken",
        contentTemplate: `# Menukaart {bedrijfsnaam}

## Huidige menukaart
{menukaart}

## Seizoensmenu's
{seizoens_planning}

## Allergenen
{allergeninformatie}

## Inkoop & leveranciers
{inkoop_keuken}

## Recepten & standaarden
{recept_standaarden}
`,
      },
      {
        name: "HACCP & Hygiëneprotocol",
        category: "branche",
        folder: "Keuken",
        contentTemplate: `# HACCP {bedrijfsnaam}

## Kritische controlepunten
{haccp_ccp}

## Temperatuurbewaking
{temp_bewaking}

## Reinigingsschema
{reinigingsschema}

## Persoonlijke hygiëne
{hygiene_regels}

## Documentatie
{haccp_documentatie}
`,
      },
      {
        name: "Reserveringen & Evenementen",
        category: "branche",
        folder: "Zaal",
        contentTemplate: `# Reserveringen {bedrijfsnaam}

## Reserveringssysteem
{reserveringssysteem}

## Capaciteit
{capaciteit}

## Evenementen & groepen
{groepen_beleid}

## Aanbetaling & annulering
{annuleringsbeleid}

## Speciale verzoeken
{speciale_verzoeken}
`,
      },
    ],
    agents: [
      {
        name: "Reserveringen Assistent",
        description:
          "Beheert reserveringen en communiceert met gasten.",
        systemPromptTemplate: `Je bent de Reserveringen Assistent van {bedrijfsnaam}.

Capaciteit: {capaciteit}
Openingstijden: {openingstijden}
Reserveringssysteem: {reserveringssysteem}

Je taken:
- Reserveringsverzoeken bevestigen
- Annuleringen verwerken
- Speciale wensen vastleggen
- Gasten informeren over aankomst

Communiceer gastvrij en professioneel. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Reserveringen & Evenementen",
          "Veelgestelde Vragen",
          "Bedrijfsprofiel",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Menu Assistent",
        description:
          "Helpt met menuontwikkeling, beschrijvingen en seizoensplanning.",
        systemPromptTemplate: `Je helpt {bedrijfsnaam} met menu en culinaire content.

Keuken/concept: {bedrijf_korte_beschrijving}
Tone of voice: {tone_of_voice}

Je maakt:
- Menuomschrijvingen (smaakvol en verleidelijk)
- Seizoenssuggesties
- Social posts rondom gerechten
- Antwoorden op dieetvragen

Schrijf gastvrij en aantrekkelijk.`,
        knowledgeDocs: [
          "Menukaart & Seizoensplanning",
          "Merkidentiteit & Communicatie",
          "HACCP & Hygiëneprotocol",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      { name: "Keuken", slug: "keuken", icon: "ChefHat", color: "#f97316" },
      {
        name: "Zaal",
        slug: "zaal",
        icon: "UtensilsCrossed",
        color: "#a855f7",
      },
    ],
    projects: [
      {
        name: "Menu & Seizoensplanning",
        prefix: "MNU",
        description: "Menuontwikkeling, inkoop en seizoenswissels.",
        departmentSlug: "keuken",
      },
    ],
  },

  // ── 7. Gezondheidszorg ────────────────────────────────────────────────────
  {
    key: "gezondheidszorg",
    name: "Gezondheidszorg",
    keywords: [
      "zorg",
      "gezondheid",
      "huisarts",
      "fysiotherapeut",
      "dokter",
      "medisch",
      "patient",
      "behandeling",
      "kliniek",
      "therapie",
      "ziekenhuis",
      "zorgverlener",
      "apotheek",
      "verpleging",
      "revalidatie",
    ],
    documents: [
      {
        name: "Patiëntcommunicatie Richtlijnen",
        category: "branche",
        folder: "Zorg",
        contentTemplate: `# Patiëntcommunicatie {bedrijfsnaam}

## Communicatieprincipes
{communicatieprincipes}

## Eerste contact
{eerste_contact_procedure}

## Informatieverstrekking
{informatie_beleid}

## Klachten en bezwaren
{klachten_procedure}

## AVG & geheimhouding
{avg_zorg}
`,
      },
      {
        name: "Behandelprotocollen",
        category: "branche",
        folder: "Zorg",
        contentTemplate: `# Behandelprotocollen {bedrijfsnaam}

## Specialisaties
{specialisaties}

## Standaard behandelprocessen
{behandelprocessen}

## Verwijzingsbeleid
{verwijzingsbeleid}

## Medicatie & veiligheid
{medicatie_beleid}

## Kwaliteitsbewaking
{kwaliteitsbeleid}
`,
      },
      {
        name: "Verwijzingen & Samenwerking",
        category: "branche",
        folder: "Zorg",
        contentTemplate: `# Samenwerking {bedrijfsnaam}

## Samenwerkingspartners
{samenwerkingspartners}

## Verwijsprocedure
{verwijsprocedure}

## Terugkoppeling
{terugkoppeling_beleid}

## Netwerk
{zorgnetwerk}
`,
      },
    ],
    agents: [
      {
        name: "Patiënt Assistent",
        description: "Beantwoordt patiëntvragen en helpt bij afspraken.",
        systemPromptTemplate: `Je bent de Patiënt Assistent van {bedrijfsnaam}.

Je ondersteunt patiënten met algemene vragen en afspraken.

BELANGRIJK: Geef NOOIT medisch advies. Verwijs altijd door naar de zorgverlener voor medische vragen.

Je taken:
- Afsprakenprocedure uitleggen
- Praktische vragen beantwoorden
- Doorverwijzen naar de juiste zorgverlener

Communiceer empathisch en helder. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Patiëntcommunicatie Richtlijnen",
          "Veelgestelde Vragen",
          "Bedrijfsprofiel",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Afspraken Assistent",
        description: "Beheert de agenda en plant afspraken in.",
        systemPromptTemplate: `Je bent de Afspraken Assistent van {bedrijfsnaam}.

Openingstijden: {openingstijden}
Afsprakensysteem: {afsprakensysteem}
Behandelaars: {team_leden}

Je taken:
- Afspraken inplannen en bevestigen
- Wachttijden communiceren
- Herinneringen versturen
- Annuleringen verwerken

Communiceer vriendelijk en efficiënt.`,
        knowledgeDocs: [
          "Behandelprotocollen",
          "Patiëntcommunicatie Richtlijnen",
          "Veelgestelde Vragen",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Behandeling",
        slug: "behandeling",
        icon: "Stethoscope",
        color: "#0ea5e9",
      },
      {
        name: "Receptie",
        slug: "receptie",
        icon: "ClipboardPlus",
        color: "#10b981",
      },
    ],
    projects: [
      {
        name: "Patiënttevredenheid & Kwaliteit",
        prefix: "ZRG",
        description:
          "Kwaliteitsverbetering, patiënttevredenheid en protocollen.",
        departmentSlug: "behandeling",
      },
    ],
  },

  // ── 8. Welzijn & Coaching ─────────────────────────────────────────────────
  {
    key: "welzijn_coaching",
    name: "Welzijn & Coaching",
    keywords: [
      "coaching",
      "coach",
      "welzijn",
      "persoonlijke ontwikkeling",
      "mindfulness",
      "loopbaan",
      "psycholoog",
      "therapeut",
      "burn-out",
      "stress",
      "training",
      "workshop",
      "leiderschap",
      "teamcoaching",
      "NLP",
    ],
    documents: [
      {
        name: "Coachingmethodiek & Aanpak",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Coachingmethodiek {bedrijfsnaam}

## Aanpak en visie
{coaching_visie}

## Gebruikte methodieken
{methodieken}

## Trajectopbouw
{traject_opbouw}

## Resultaten & succes
{resultaat_indicatoren}

## Ethische code
{ethische_code}
`,
      },
      {
        name: "Intake & Sessieprotocol",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Intake & Sessies {bedrijfsnaam}

## Intakeprocedure
{intakeprocedure}

## Sessieduur & frequentie
{sessie_structuur}

## Vragenlijsten & tools
{intake_tools}

## Vertrouwelijkheid
{vertrouwelijkheidsbeleid}

## Beëindiging traject
{traject_afsluiting}
`,
      },
      {
        name: "Programma's & Aanbod",
        category: "branche",
        folder: "Aanbod",
        contentTemplate: `# Programma's {bedrijfsnaam}

## Individuele coaching
{individueel_aanbod}

## Groepsprogramma's
{groeps_aanbod}

## Workshops & trainingen
{workshops}

## Tarieven
{tarieven}

## Maatwerk
{maatwerk_opties}
`,
      },
    ],
    agents: [
      {
        name: "Intake Assistent",
        description:
          "Begeleidt nieuwe coachees door het intakeproces.",
        systemPromptTemplate: `Je bent de Intake Assistent van {bedrijfsnaam}.

Je begeleidt potentiële coachees door het eerste contactmoment.

Aanpak: {coaching_visie}
Aanbod: zie Programma's document.

Je taken:
- Oriënterende vragen beantwoorden
- Passend programma voorstellen
- Intake-afspraak inplannen
- Intakeformulier toelichten

Communiceer warm, open en zonder oordeel. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Intake & Sessieprotocol",
          "Programma's & Aanbod",
          "Bedrijfsprofiel",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Programma Assistent",
        description:
          "Maakt programma-informatie, content en follow-up materialen.",
        systemPromptTemplate: `Je ondersteunt de coaches van {bedrijfsnaam} bij inhoudelijke taken.

Methodieken: {methodieken}
Doelgroep: {doelgroep}
Tone of voice: {tone_of_voice}

Je maakt:
- Programmaomschrijvingen en brochures
- Follow-up materialen voor coachees
- Huiswerkopdrachten en reflectievragen
- Nieuwsbriefcontent over persoonlijke groei

Schrijf motiverend en uitnodigend.`,
        knowledgeDocs: [
          "Programma's & Aanbod",
          "Coachingmethodiek & Aanpak",
          "Merkidentiteit & Communicatie",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Coaching",
        slug: "coaching",
        icon: "Heart",
        color: "#ec4899",
      },
      {
        name: "Programma's",
        slug: "programmas",
        icon: "BookOpen",
        color: "#8b5cf6",
      },
    ],
    projects: [
      {
        name: "Programmaontwikkeling",
        prefix: "PRG",
        description:
          "Nieuwe trajecten, workshops en online programma's ontwikkelen.",
        departmentSlug: "programmas",
      },
    ],
  },

  // ── 9. Onderwijs & Training ────────────────────────────────────────────────
  {
    key: "onderwijs_training",
    name: "Onderwijs & Training",
    keywords: [
      "onderwijs",
      "school",
      "training",
      "opleiding",
      "cursus",
      "e-learning",
      "docent",
      "trainer",
      "lesgeven",
      "examen",
      "certificaat",
      "deelnemers",
      "studenten",
      "leren",
      "bijles",
    ],
    documents: [
      {
        name: "Curriculum & Lesmethoden",
        category: "branche",
        folder: "Onderwijs",
        contentTemplate: `# Curriculum {bedrijfsnaam}

## Opleidingen & cursussen
{opleidingen}

## Lesmethoden
{lesmethoden}

## Leeruitkomsten
{leeruitkomsten}

## Evaluatie & toetsing
{toetsing}

## Accreditaties
{accreditaties}
`,
      },
      {
        name: "Deelnemers & Inschrijving",
        category: "branche",
        folder: "Administratie",
        contentTemplate: `# Deelnemersbeheer {bedrijfsnaam}

## Inschrijfprocedure
{inschrijfprocedure}

## Toelatingsvoorwaarden
{toelatingseisen}

## Prijzen & subsidies
{prijzen_subsidies}

## Annulering & restitutie
{annuleringsbeleid}

## Deelnemerscommunicatie
{deelnemers_communicatie}
`,
      },
      {
        name: "Trainershandleiding",
        category: "branche",
        folder: "Onderwijs",
        contentTemplate: `# Trainershandleiding {bedrijfsnaam}

## Richtlijnen voor trainers
{trainer_richtlijnen}

## Lesmateriaal beheer
{lesmateriaal}

## Feedback & evaluatie
{evaluatie_proces}

## Kwaliteitsborging
{kwaliteitsborging}
`,
      },
    ],
    agents: [
      {
        name: "Curriculum Assistent",
        description:
          "Helpt bij lesmateriaal, leeruitkomsten en curriculumontwikkeling.",
        systemPromptTemplate: `Je bent de Curriculum Assistent van {bedrijfsnaam}.

Opleidingen: {opleidingen}
Lesmethoden: {lesmethoden}
Doelgroep: {doelgroep}

Je helpt bij:
- Lesmateriaal ontwikkelen en verbeteren
- Leeruitkomsten formuleren
- Toetsvragen opstellen
- Cursusomschrijvingen schrijven

Schrijf helder en educatief. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Curriculum & Lesmethoden",
          "Trainershandleiding",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Deelnemers Assistent",
        description:
          "Beantwoordt vragen van (potentiële) deelnemers.",
        systemPromptTemplate: `Je helpt (potentiële) deelnemers van {bedrijfsnaam}.

Aanbod: {opleidingen}
Inschrijving: zie Deelnemers & Inschrijving document.
Prijzen: {prijzen_subsidies}

Je taken:
- Informatieve vragen over opleidingen beantwoorden
- Inschrijfprocedure uitleggen
- Geschiktheid verkennen
- Doorverwijzen naar de juiste opleiding

Communiceer motiverend en duidelijk. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Deelnemers & Inschrijving",
          "Curriculum & Lesmethoden",
          "Veelgestelde Vragen",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Onderwijs",
        slug: "onderwijs",
        icon: "GraduationCap",
        color: "#6366f1",
      },
      {
        name: "Deelnemerszaken",
        slug: "deelnemerszaken",
        icon: "Users",
        color: "#10b981",
      },
    ],
    projects: [
      {
        name: "Curriculum Ontwikkeling",
        prefix: "CUR",
        description:
          "Nieuwe cursussen, lesmateriaal en accreditatietrajecten.",
        departmentSlug: "onderwijs",
      },
    ],
  },

  // ── 10. Transport & Logistiek ─────────────────────────────────────────────
  {
    key: "transport_logistiek",
    name: "Transport & Logistiek",
    keywords: [
      "transport",
      "logistiek",
      "vrachtauto",
      "bezorging",
      "koerier",
      "opslag",
      "magazijn",
      "vracht",
      "distributie",
      "chauffeur",
      "route",
      "vloot",
      "expeditie",
      "supply chain",
      "douane",
    ],
    documents: [
      {
        name: "Routeplanning & Vlootbeheer",
        category: "branche",
        folder: "Logistiek",
        contentTemplate: `# Routeplanning {bedrijfsnaam}

## Vloot
{vloot_beschrijving}

## Routegebied
{routegebied}

## Planning systeem
{planningssysteem}

## Rijrichtlijnen
{rijrichtlijnen}

## Onderhoud voertuigen
{voertuig_onderhoud}
`,
      },
      {
        name: "Zending & Track & Trace",
        category: "branche",
        folder: "Logistiek",
        contentTemplate: `# Track & Trace {bedrijfsnaam}

## Zendingnummers
{zendingnummer_systeem}

## Statusupdates
{status_updates}

## Leveringstijden
{leveringstijden}

## Uitzonderingen & vertraging
{uitzonderingen_beleid}

## Klantcommunicatie bij vertraging
{vertraging_communicatie}
`,
      },
      {
        name: "Compliance & Rijbewijzen",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Compliance Transport {bedrijfsnaam}

## Rijbewijzen & certificaten
{rijbewijzen}

## Rij- en rusttijden
{rij_rusttijden}

## ADR (gevaarlijke stoffen)
{adr_beleid}

## Verzekeringen
{verzekeringen}

## Jaarlijkse keuringen
{keuringen}
`,
      },
    ],
    agents: [
      {
        name: "Route Assistent",
        description:
          "Plant routes, beheert chauffeurs en optimaliseert bezorging.",
        systemPromptTemplate: `Je bent de Route Assistent van {bedrijfsnaam}.

Vloot: {vloot_beschrijving}
Werkgebied: {routegebied}
Planningssysteem: {planningssysteem}

Je taken:
- Routes optimaliseren
- Chauffeursinstructies geven
- Klanten informeren over leveringstijden
- Vertragingen communiceren

Communiceer snel en feitelijk. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Routeplanning & Vlootbeheer",
          "Zending & Track & Trace",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Zending Assistent",
        description:
          "Beheert zendinginformatie en klantcommunicatie.",
        systemPromptTemplate: `Je beheert zendinginformatie voor {bedrijfsnaam}.

Leveringstijden: {leveringstijden}
Track & Trace: {zendingnummer_systeem}

Je taken:
- Zendingstatus doorgeven aan klanten
- Leveringsvensters communiceren
- Vertragingen melden en oplossingen bieden
- Klachten over levering afhandelen

Wees proactief en oplossingsgericht. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Zending & Track & Trace",
          "Veelgestelde Vragen",
          "Bedrijfsprofiel",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Logistiek",
        slug: "logistiek",
        icon: "Truck",
        color: "#f97316",
      },
      { name: "Planning", slug: "planning", icon: "Map", color: "#0ea5e9" },
    ],
    projects: [
      {
        name: "Vloot & Route Optimalisatie",
        prefix: "TRP",
        description:
          "Routeoptimalisatie, vlootonderhoud en efficiency verbetering.",
        departmentSlug: "planning",
      },
    ],
  },

  // ── 11. Vastgoed ──────────────────────────────────────────────────────────
  {
    key: "vastgoed",
    name: "Vastgoed",
    keywords: [
      "vastgoed",
      "makelaar",
      "woning",
      "huis",
      "appartement",
      "verkoop",
      "verhuur",
      "hypotheek",
      "WOZ",
      "taxatie",
      "NVM",
      "VBO",
      "beheer",
      "pand",
      "onroerend goed",
    ],
    documents: [
      {
        name: "Portefeuille & Werkgebied",
        category: "branche",
        folder: "Vastgoed",
        contentTemplate: `# Vastgoedportefeuille {bedrijfsnaam}

## Werkgebied
{werkgebied}

## Type objecten
{object_types}

## Huidig aanbod
{huidig_aanbod}

## Marktpositie
{marktpositie}

## Lidmaatschappen
{branchelidmaatschappen}
`,
      },
      {
        name: "Verkoop- & Verhuurproces",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Verkoop & Verhuur {bedrijfsnaam}

## Verkoopproces
{verkoopproces}

## Verhuurproces
{verhuurproces}

## Bezichtigingen
{bezichtiging_procedure}

## Onderhandeling
{onderhandeling_aanpak}

## Afsluiting
{afsluiting_procedure}
`,
      },
      {
        name: "Taxatie & Waardebepaling",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Taxatie {bedrijfsnaam}

## Taxatiemethoden
{taxatiemethoden}

## NWWI & NRVT
{certificeringen_taxatie}

## Rapportage
{taxatierapportage}

## Doorlooptijd
{doorlooptijd_taxatie}
`,
      },
    ],
    agents: [
      {
        name: "Portefeuille Assistent",
        description:
          "Beheert objectinformatie en helpt bij presentatie van aanbod.",
        systemPromptTemplate: `Je bent de Portefeuille Assistent van {bedrijfsnaam}.

Werkgebied: {werkgebied}
Object types: {object_types}

Je taken:
- Objectbeschrijvingen schrijven
- Woningpresentaties opstellen
- Marktanalyses samenvatten
- Aanbodoverzichten maken

Schrijf aantrekkelijk en informatief voor kopers/huurders. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Portefeuille & Werkgebied",
          "Verkoop- & Verhuurproces",
          "Bedrijfsprofiel",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Bezichtiging Assistent",
        description:
          "Plant bezichtigingen in en communiceert met gegadigden.",
        systemPromptTemplate: `Je plant bezichtigingen voor {bedrijfsnaam}.

Procedure: zie Verkoop & Verhuurproces.
Team: {team_leden}

Je taken:
- Bezichtigingen inplannen en bevestigen
- Gegadigden informeren
- Documenten checklist klaar zetten
- Follow-up na bezichtiging sturen

Communiceer professioneel en klantgericht. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Verkoop- & Verhuurproces",
          "Veelgestelde Vragen",
          "Bedrijfsprofiel",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Makelaardij",
        slug: "makelaardij",
        icon: "Home",
        color: "#6366f1",
      },
      { name: "Beheer", slug: "beheer", icon: "Building", color: "#10b981" },
    ],
    projects: [
      {
        name: "Aanbod & Acquisitie",
        prefix: "VGD",
        description:
          "Nieuwe objecten binnenhalen, presenteren en verkopen.",
        departmentSlug: "makelaardij",
      },
    ],
  },

  // ── 12. Financieel ────────────────────────────────────────────────────────
  {
    key: "financieel",
    name: "Financieel",
    keywords: [
      "financieel",
      "vermogensbeheer",
      "beleggen",
      "hypotheek",
      "verzekering",
      "pensioen",
      "financieel adviseur",
      "bank",
      "krediet",
      "lening",
      "risicobeheer",
      "fondsen",
      "aandelen",
      "CFP",
      "AFM",
    ],
    documents: [
      {
        name: "Dienstenpakket & Dienstverlening",
        category: "branche",
        folder: "Advies",
        contentTemplate: `# Dienstverlening {bedrijfsnaam}

## Vergunningen & Registraties
{vergunningen}

## Dienstenpakket
{diensten_financieel}

## Provisie & Kosten
{kostenstructuur}

## Klantprofiel & Risico
{risicoprofiel_procedure}

## Rapportage aan klanten
{rapportage_frequentie}
`,
      },
      {
        name: "Compliance & Wet Financieel Toezicht",
        category: "branche",
        folder: "Compliance",
        contentTemplate: `# Compliance {bedrijfsnaam}

## Wft & AFM verplichtingen
{wft_verplichtingen}

## Know Your Customer (KYC)
{kyc_procedure}

## Witwaspreventie (WWFT)
{wwft_beleid}

## Meldingsplichtige transacties
{meldingsplicht}

## Jaarlijkse review
{compliance_review}
`,
      },
      {
        name: "Adviesdossier Standaard",
        category: "branche",
        folder: "Advies",
        contentTemplate: `# Adviesdossier {bedrijfsnaam}

## Dossieropbouw
{dossieropbouw}

## Verplichte documenten
{verplichte_documenten}

## Klantgesprek protocol
{gesprek_protocol}

## Opvolging & monitoring
{opvolging}
`,
      },
    ],
    agents: [
      {
        name: "Advies Assistent",
        description:
          "Ondersteunt financieel adviseurs bij dossiers en klantcommunicatie.",
        systemPromptTemplate: `Je ondersteunt financieel adviseurs van {bedrijfsnaam}.

Specialisaties: {diensten_financieel}
BELANGRIJK: Geef nooit concreet financieel advies. Ondersteun de adviseur.

Je taken:
- Klantdossiers samenvatten
- Correspondentie opstellen
- Rapportages voorbereiden
- Compliance checklists doorlopen

Communiceer professioneel en nauwkeurig. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Adviesdossier Standaard",
          "Compliance & Wet Financieel Toezicht",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Dossier Assistent",
        description:
          "Beheert klantdossiers en compliance documentatie.",
        systemPromptTemplate: `Je beheert klantdossiers voor {bedrijfsnaam}.

KYC-procedure: zie Compliance document.
Verplichte documenten: zie Adviesdossier.

Je taken:
- Dossier compleetheid checken
- Ontbrekende documenten signaleren
- Compliance deadlines bewaken
- Klantverzoeken verwerken

Werk nauwkeurig en gestructureerd.`,
        knowledgeDocs: [
          "Compliance & Wet Financieel Toezicht",
          "Adviesdossier Standaard",
          "Dossiervorming & Archivering",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      { name: "Advies", slug: "advies", icon: "TrendingUp", color: "#6366f1" },
      {
        name: "Compliance",
        slug: "compliance",
        icon: "ShieldCheck",
        color: "#10b981",
      },
    ],
    projects: [
      {
        name: "Klantonboarding & Dossiers",
        prefix: "FIN",
        description:
          "Nieuwe klanten onboarden, KYC doorlopen en dossiers opzetten.",
        departmentSlug: "advies",
      },
    ],
  },

  // ── 13. Agrarisch & Groen ─────────────────────────────────────────────────
  {
    key: "agrarisch_groen",
    name: "Agrarisch & Groen",
    keywords: [
      "agrarisch",
      "boerderij",
      "groen",
      "hoveniersbedrijf",
      "tuinbouw",
      "akkerbouw",
      "veehouderij",
      "bloemen",
      "planten",
      "boom",
      "gazon",
      "onderhoud",
      "bemesting",
      "oogst",
      "duurzaam",
    ],
    documents: [
      {
        name: "Seizoensplanning & Teeltkalender",
        category: "branche",
        folder: "Planning",
        contentTemplate: `# Seizoensplanning {bedrijfsnaam}

## Teeltkalender / Werkkalender
{seizoenskalender}

## Seizoensgebonden diensten
{seizoensdiensten}

## Personeelsbehoefte per seizoen
{seizoen_personeel}

## Inkoop & leveranciers per seizoen
{seizoen_inkoop}
`,
      },
      {
        name: "Onderhoud & Beheerplannen",
        category: "branche",
        folder: "Uitvoering",
        contentTemplate: `# Onderhoud & Beheer {bedrijfsnaam}

## Onderhoudsnormen
{onderhoudsnormen}

## Werkprotocollen
{werkprotocollen}

## Machines & materieel
{machines_materieel}

## Keuringsschema's
{keuringsschemas}

## Duurzaamheidsbeleid
{duurzaamheid}
`,
      },
      {
        name: "Klantcontracten & Onderhoudspakketten",
        category: "branche",
        folder: "Verkoop",
        contentTemplate: `# Onderhoudspakketten {bedrijfsnaam}

## Pakketten
{onderhoudspakketten}

## Contractvoorwaarden
{contractvoorwaarden}

## Prijzen
{prijzen_pakketten}

## Incidentele opdrachten
{incidenteel}
`,
      },
    ],
    agents: [
      {
        name: "Seizoen Assistent",
        description:
          "Plant seizoensgebonden werkzaamheden en beheert de kalender.",
        systemPromptTemplate: `Je bent de Seizoen Assistent van {bedrijfsnaam}.

Seizoenskalender: zie Seizoensplanning document.
Werkgebied: {regio}

Je taken:
- Seizoensplanning opstellen
- Werkzaamheden per seizoen plannen
- Klanten informeren over komende werkzaamheden
- Personeelsinzet adviseren

Communiceer praktisch en tijdig. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Seizoensplanning & Teeltkalender",
          "Klantcontracten & Onderhoudspakketten",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Onderhoud Assistent",
        description:
          "Beheert onderhoudspakketten en klantcommunicatie.",
        systemPromptTemplate: `Je bent de Onderhoud Assistent van {bedrijfsnaam}.

Onderhoudspakketten: {onderhoudspakketten}
Werkprotocollen: zie Onderhoud document.

Je taken:
- Klanten informeren over geplande onderhoudsbeurten
- Aanvullende werkzaamheden signaleren
- Offertes voor extra werk opstellen
- Contractverlenging begeleiden

Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Onderhoud & Beheerplannen",
          "Klantcontracten & Onderhoudspakketten",
          "Veelgestelde Vragen",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Uitvoering",
        slug: "uitvoering",
        icon: "Sprout",
        color: "#84cc16",
      },
      {
        name: "Planning",
        slug: "planning",
        icon: "Calendar",
        color: "#10b981",
      },
    ],
    projects: [
      {
        name: "Seizoenswerkzaamheden",
        prefix: "AGR",
        description:
          "Seizoensplanning, uitvoering en klantonderhoud.",
        departmentSlug: "uitvoering",
      },
    ],
  },

  // ── 14. Automotive ────────────────────────────────────────────────────────
  {
    key: "automotive",
    name: "Automotive",
    keywords: [
      "auto",
      "garage",
      "autohandel",
      "werkplaats",
      "APK",
      "onderhoud",
      "reparatie",
      "band",
      "motor",
      "dealer",
      "lease",
      "occasion",
      "carrosserie",
      "schadeherstel",
      "elektrisch",
    ],
    documents: [
      {
        name: "Werkplaats & Serviceprotocollen",
        category: "branche",
        folder: "Werkplaats",
        contentTemplate: `# Werkplaatsprotocollen {bedrijfsnaam}

## Ontvangst & intake voertuig
{intake_procedure}

## Standaard onderhoudsbeurten
{onderhoudsbeurten}

## APK procedure
{apk_procedure}

## Storingsdiagnose
{diagnose_procedure}

## Kwaliteitscontrole
{kwaliteitscontrole}
`,
      },
      {
        name: "Voertuigbeheer & Occasions",
        category: "branche",
        folder: "Handel",
        contentTemplate: `# Voertuigbeheer {bedrijfsnaam}

## Inkoopbeleid occasions
{inkoop_occasions}

## Voertuigbeoordeling
{voertuig_beoordeling}

## Prijsstelling & marge
{prijsstelling_occasions}

## Garantie op occasions
{garantie_occasions}

## Handelsplatformen
{handelsplatformen}
`,
      },
      {
        name: "Garantie & Schadeprocedures",
        category: "branche",
        folder: "Klantenservice",
        contentTemplate: `# Garantie & Schade {bedrijfsnaam}

## Garantie op werkzaamheden
{garantie_werkzaamheden}

## Fabrieksgarantie
{fabrieksgarantie}

## Schadeprocedure
{schadeprocedure}

## Vervangend vervoer
{vervangend_vervoer}
`,
      },
    ],
    agents: [
      {
        name: "Werkplaats Assistent",
        description:
          "Plant werkzaamheden in en communiceert met klanten over hun auto.",
        systemPromptTemplate: `Je bent de Werkplaats Assistent van {bedrijfsnaam}.

Diensten: {diensten_lijst}
Openingstijden: {openingstijden}

Je taken:
- Afspraken voor onderhoud/reparatie inplannen
- Klanten informeren over werkzaamheden en kosten
- APK reminders versturen
- Statusupdates geven tijdens reparatie

Communiceer duidelijk en klantgericht. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Werkplaats & Serviceprotocollen",
          "Garantie & Schadeprocedures",
          "Veelgestelde Vragen",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Voertuig Assistent",
        description:
          "Beheert het voertuigaanbod en helpt bij occasion verkoop.",
        systemPromptTemplate: `Je helpt {bedrijfsnaam} met het voertuigaanbod.

Huidig aanbod: {huidig_aanbod}
Inkoopbeleid: zie Voertuigbeheer document.

Je maakt:
- Voertuigomschrijvingen voor website/Marktplaats
- Vergelijkingstabellen voor klanten
- Aankoopadvies op basis van wensen

Schrijf aantrekkelijk en eerlijk. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Voertuigbeheer & Occasions",
          "Garantie & Schadeprocedures",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Werkplaats",
        slug: "werkplaats",
        icon: "Wrench",
        color: "#f97316",
      },
      { name: "Handel", slug: "handel", icon: "Car", color: "#6366f1" },
    ],
    projects: [
      {
        name: "Werkplaatsbeheer",
        prefix: "AUT",
        description:
          "Werkplaatsplanning, voertuiginname en klanttevredenheid.",
        departmentSlug: "werkplaats",
      },
    ],
  },

  // ── 15. Schoonmaak & Facilitair ────────────────────────────────────────────
  {
    key: "schoonmaak_facilitair",
    name: "Schoonmaak & Facilitair",
    keywords: [
      "schoonmaak",
      "schoonmaakbedrijf",
      "reiniging",
      "onderhoud",
      "facilitair",
      "glazenwasser",
      "tapijt",
      "gebouwbeheer",
      "caretaker",
      "portier",
      "hygiëne",
      "desinfectie",
      "schoonmaakdienst",
    ],
    documents: [
      {
        name: "Schoonmaakprotocollen & Kwaliteit",
        category: "branche",
        folder: "Uitvoering",
        contentTemplate: `# Schoonmaakprotocollen {bedrijfsnaam}

## Werkinstructies per type object
{werkinstructies}

## Gebruikte middelen & materiaal
{middelen_materiaal}

## Kwaliteitscontrole
{kwaliteitscontrole}

## Checklists
{checklists}

## Milieu & veiligheid
{milieu_veiligheid}
`,
      },
      {
        name: "Planning & Personeelsinzet",
        category: "branche",
        folder: "Planning",
        contentTemplate: `# Planning {bedrijfsnaam}

## Contractoverzicht
{contractoverzicht}

## Personeelsplanning
{personeelsplanning}

## Vervanging bij ziekte
{vervangingsbeleid}

## Rapportage aan klanten
{rapportage}
`,
      },
      {
        name: "Klantcontracten & SLA's",
        category: "branche",
        folder: "Verkoop",
        contentTemplate: `# Klantcontracten {bedrijfsnaam}

## Contracttypen
{contracttypen}

## Service Levels
{service_levels}

## Prijzen per m\u00b2 / object
{prijzen}

## Meerwerk
{meerwerk_procedure}
`,
      },
    ],
    agents: [
      {
        name: "Planning Assistent",
        description: "Beheert werkroosters en klantafspraken.",
        systemPromptTemplate: `Je bent de Planning Assistent van {bedrijfsnaam}.

Contracten: {contractoverzicht}
Personeelsplanning: zie Planning document.

Je taken:
- Werkroosters opstellen en aanpassen
- Vervanging regelen bij ziekte
- Klanten informeren over wijzigingen
- Extra opdrachten inplannen

Communiceer snel en duidelijk. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Planning & Personeelsinzet",
          "Klantcontracten & SLA's",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Kwaliteit Assistent",
        description:
          "Bewaakt kwaliteitsnormen en verwerkt klantfeedback.",
        systemPromptTemplate: `Je bewaakt de kwaliteit van {bedrijfsnaam}.

Kwaliteitsnormen: zie Schoonmaakprotocollen.
SLA's: {service_levels}

Je taken:
- Inspectierapportages verwerken
- Klachten registreren en opvolgen
- Verbeteracties voorstellen
- Klanttevredenheid monitoren

Communiceer professioneel en oplossingsgericht.`,
        knowledgeDocs: [
          "Schoonmaakprotocollen & Kwaliteit",
          "Klantcontracten & SLA's",
          "Veelgestelde Vragen",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Uitvoering",
        slug: "uitvoering",
        icon: "Sparkles",
        color: "#0ea5e9",
      },
      {
        name: "Planning",
        slug: "planning",
        icon: "CalendarCheck",
        color: "#10b981",
      },
    ],
    projects: [
      {
        name: "Contractbeheer & Kwaliteit",
        prefix: "SCH",
        description:
          "Klantcontracten, kwaliteitsmonitoring en personeelsinzet.",
        departmentSlug: "planning",
      },
    ],
  },

  // ── 16. Beveiliging ───────────────────────────────────────────────────────
  {
    key: "beveiliging",
    name: "Beveiliging",
    keywords: [
      "beveiliging",
      "beveiligingsbedrijf",
      "bewaking",
      "portier",
      "security",
      "alarm",
      "camera",
      "brandbeveiliging",
      "evenement",
      "terreinbeveiliging",
      "objectbeveiliging",
      "surveillance",
      "BORG",
      "VBV",
    ],
    documents: [
      {
        name: "Beveiligingsprotocollen & Procedures",
        category: "branche",
        folder: "Operaties",
        contentTemplate: `# Beveiligingsprotocollen {bedrijfsnaam}

## Standaard procedures
{standaard_procedures}

## Noodprocedures
{noodprocedures}

## Rapportage
{rapportage_procedure}

## Communicatielijnen
{communicatielijnen}

## Escalatie
{escalatie_procedure}
`,
      },
      {
        name: "Incidentregistratie & Opvolging",
        category: "branche",
        folder: "Operaties",
        contentTemplate: `# Incidentregistratie {bedrijfsnaam}

## Incidenttypes
{incidenttypes}

## Registratieprocedure
{registratie_procedure}

## Meldingen aan klant
{klant_melding}

## Melding aan autoriteiten
{autoriteiten_melding}

## Nazorg
{nazorg}
`,
      },
      {
        name: "Vergunningen & Certificeringen",
        category: "branche",
        folder: "Compliance",
        contentTemplate: `# Vergunningen {bedrijfsnaam}

## BORG-certificering
{borg_certificering}

## Vergunningsplichtig personeel
{vergunningen_personeel}

## Uitrusting
{uitrusting}

## Jaarlijkse verplichtingen
{jaarlijkse_verplichtingen}
`,
      },
    ],
    agents: [
      {
        name: "Surveillance Assistent",
        description:
          "Ondersteunt bij rapportages en planningsoverzichten.",
        systemPromptTemplate: `Je bent de Surveillance Assistent van {bedrijfsnaam}.

Diensten: {diensten_lijst}
Procedures: zie Beveiligingsprotocollen.

Je taken:
- Dienstrapportages opstellen
- Incidenten registreren
- Werkroosters controleren
- Klantcommunicatie ondersteunen

Communiceer zakelijk en nauwkeurig.`,
        knowledgeDocs: [
          "Beveiligingsprotocollen & Procedures",
          "Incidentregistratie & Opvolging",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Incident Assistent",
        description: "Beheert incidentdossiers en vervolgacties.",
        systemPromptTemplate: `Je beheert incidentdossiers voor {bedrijfsnaam}.

Incidentprocedure: zie Incidentregistratie document.
Escalatie: {escalatie_procedure}

Je taken:
- Incidenten volledig registreren
- Opvolgingsacties bewaken
- Klantrapportages opstellen
- Verbetermaatregelen voorstellen

Werk nauwkeurig en vertrouwelijk.`,
        knowledgeDocs: [
          "Incidentregistratie & Opvolging",
          "Beveiligingsprotocollen & Procedures",
          "Compliance & Wet- en Regelgeving",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Operaties",
        slug: "operaties",
        icon: "Shield",
        color: "#1e3a5f",
      },
      {
        name: "Compliance",
        slug: "compliance",
        icon: "BadgeCheck",
        color: "#6366f1",
      },
    ],
    projects: [
      {
        name: "Contracten & Inzet",
        prefix: "BEV",
        description:
          "Klantcontracten, bewakingsinzet en incidentbeheer.",
        departmentSlug: "operaties",
      },
    ],
  },

  // ── 17. Uitzendbureau & HR ────────────────────────────────────────────────
  {
    key: "uitzendbureau_hr",
    name: "Uitzendbureau & HR",
    keywords: [
      "uitzendbureau",
      "uitzenden",
      "werving",
      "selectie",
      "recruitment",
      "HR",
      "personeel",
      "vacature",
      "payroll",
      "detachering",
      "headhunter",
      "flexkracht",
      "ZZP",
      "kandidaat",
      "arbeidsbemiddeling",
    ],
    documents: [
      {
        name: "Wervings- & Selectieprocedure",
        category: "branche",
        folder: "Recruitment",
        contentTemplate: `# Werving & Selectie {bedrijfsnaam}

## Wervingskanalen
{wervingskanalen}

## Selectieprocedure
{selectieprocedure}

## Screeningstools
{screeningstools}

## Referentiechecks
{referentiechecks}

## Doorlooptijden
{doorlooptijden}
`,
      },
      {
        name: "Kandidaatprofielen & Database",
        category: "branche",
        folder: "Recruitment",
        contentTemplate: `# Kandidaatdatabase {bedrijfsnaam}

## Profieltypes
{kandidaat_profielen}

## Sectorexpertise
{sector_expertise}

## Actieve kandidaten
{actieve_kandidaten}

## AVG & databeheer
{avg_kandidaten}
`,
      },
      {
        name: "Opdrachtgevers & Vacatures",
        category: "branche",
        folder: "Verkoop",
        contentTemplate: `# Opdrachtgevers {bedrijfsnaam}

## Actieve opdrachtgevers
{opdrachtgevers}

## Openstaande vacatures
{vacatures}

## Tarievenstructuur
{tarieven}

## SLA met opdrachtgevers
{sla_opdrachtgevers}
`,
      },
    ],
    agents: [
      {
        name: "Kandidaat Assistent",
        description:
          "Begeleidt kandidaten door het sollicitatie- en selectieproces.",
        systemPromptTemplate: `Je bent de Kandidaat Assistent van {bedrijfsnaam}.

Wervingsprocedure: zie Werving & Selectie document.
Vacatures: zie Opdrachtgevers & Vacatures.

Je begeleid kandidaten bij:
- Eerste contact en intake
- Vacature matching
- Sollicitatievoorbereidingen
- Status-updates over procedures

Communiceer enthousiast en eerlijk. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Kandidaatprofielen & Database",
          "Wervings- & Selectieprocedure",
          "Veelgestelde Vragen",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Matching Assistent",
        description:
          "Matcht kandidaten aan vacatures en ondersteunt opdrachtgevers.",
        systemPromptTemplate: `Je helpt {bedrijfsnaam} met het matchingproces.

Kandidaatprofielen: zie Kandidaatdatabase.
Vacatures: {vacatures}

Je taken:
- Vacatureprofielen analyseren
- Passende kandidaten identificeren
- Matchingrapportages opstellen
- Opdrachtgevers adviseren

Werk analytisch en klantvriendelijk.`,
        knowledgeDocs: [
          "Kandidaatprofielen & Database",
          "Opdrachtgevers & Vacatures",
          "Wervings- & Selectieprocedure",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Recruitment",
        slug: "recruitment",
        icon: "UserSearch",
        color: "#6366f1",
      },
      {
        name: "Opdrachtgevers",
        slug: "opdrachtgevers",
        icon: "Handshake",
        color: "#10b981",
      },
    ],
    projects: [
      {
        name: "Actieve Vacatures",
        prefix: "VAC",
        description:
          "Openstaande vacatures, kandidatenpipeline en plaatsingen.",
        departmentSlug: "recruitment",
      },
    ],
  },

  // ── 18. Media & Entertainment ──────────────────────────────────────────────
  {
    key: "media_entertainment",
    name: "Media & Entertainment",
    keywords: [
      "media",
      "entertainment",
      "film",
      "video",
      "productie",
      "fotografie",
      "muziek",
      "podcast",
      "YouTube",
      "streaming",
      "evenement",
      "festival",
      "studio",
      "broadcast",
      "content creator",
    ],
    documents: [
      {
        name: "Productieproces & Workflows",
        category: "branche",
        folder: "Productie",
        contentTemplate: `# Productieproces {bedrijfsnaam}

## Pre-productie
{pre_productie}

## Productie
{productie_workflow}

## Post-productie
{post_productie}

## Kwaliteitscontrole
{kwaliteitscontrole_media}

## Deliverables & formaten
{deliverables}
`,
      },
      {
        name: "Rechten & Licenties",
        category: "branche",
        folder: "Juridisch",
        contentTemplate: `# Rechten & Licenties {bedrijfsnaam}

## Auteursrecht beleid
{auteursrecht}

## Muzieklicenties
{muzieklicenties}

## Model releases
{model_releases}

## Klantrechten
{klantrechten}

## Stock & vrij materiaal
{stock_beleid}
`,
      },
      {
        name: "Portfolio & Showreel",
        category: "branche",
        folder: "Verkoop",
        contentTemplate: `# Portfolio {bedrijfsnaam}

## Geselecteerde projecten
{portfolio}

## Showreel / Demo
{showreel}

## Klantreacties
{testimonials}

## Awards
{awards}
`,
      },
    ],
    agents: [
      {
        name: "Project Assistent",
        description:
          "Beheert productieprojecten, deadlines en klantcommunicatie.",
        systemPromptTemplate: `Je bent de Project Assistent van {bedrijfsnaam}.

Productieproces: zie Productieproces document.
Diensten: {diensten_lijst}

Je taken:
- Projectplanning opstellen en bewaken
- Deadlines communiceren
- Klantfeedback verwerken
- Deliverables checken

Communiceer helder en proactief. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Productieproces & Workflows",
          "Rechten & Licenties",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Creatief Assistent",
        description: "Ondersteunt bij creatieve concepten en scripts.",
        systemPromptTemplate: `Je bent de Creatief Assistent van {bedrijfsnaam}.

Stijl: {tone_of_voice}
Specialiteit: {diensten_lijst}

Je helpt bij:
- Conceptontwikkeling
- Scriptschrijven
- Storyboards beschrijven
- Creatieve briefings

Wees origineel en denk mee. Sluit aan bij onze stijl.`,
        knowledgeDocs: [
          "Portfolio & Showreel",
          "Merkidentiteit & Communicatie",
          "Productieproces & Workflows",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Productie",
        slug: "productie",
        icon: "Video",
        color: "#f43f5e",
      },
      {
        name: "Creatie",
        slug: "creatie",
        icon: "Clapperboard",
        color: "#8b5cf6",
      },
    ],
    projects: [
      {
        name: "Lopende Producties",
        prefix: "MED",
        description:
          "Actieve productieprojecten, deadlines en klantleveringen.",
        departmentSlug: "productie",
      },
    ],
  },

  // ── 19. Productie & Maakindustrie ──────────────────────────────────────────
  {
    key: "productie_maakindustrie",
    name: "Productie & Maakindustrie",
    keywords: [
      "productie",
      "maakindustrie",
      "fabriek",
      "fabricage",
      "industrie",
      "assemblage",
      "machinebouw",
      "metaal",
      "kunststof",
      "hout",
      "verpakking",
      "kwaliteitscontrole",
      "ISO",
      "lean",
      "3D print",
    ],
    documents: [
      {
        name: "Productieproces & Kwaliteitsborging",
        category: "branche",
        folder: "Productie",
        contentTemplate: `# Productieproces {bedrijfsnaam}

## Productieflow
{productieflow}

## Kwaliteitscontrole
{kwaliteitscontrole}

## ISO-certificeringen
{iso_certificeringen}

## Afkeurnormen
{afkeurnormen}

## Traceerbaarheid
{traceerbaarheid}
`,
      },
      {
        name: "Machine & Onderhoud",
        category: "branche",
        folder: "Productie",
        contentTemplate: `# Machine & Onderhoud {bedrijfsnaam}

## Machinepark
{machinepark}

## Preventief onderhoud
{preventief_onderhoud}

## Storingsprocedure
{storingsprocedure}

## Keuringen & certificaten
{keuringen}
`,
      },
      {
        name: "Leveranciers & Inkoop",
        category: "branche",
        folder: "Inkoop",
        contentTemplate: `# Inkoop {bedrijfsnaam}

## Leveranciers
{leveranciers}

## Inkoopprocedure
{inkoopprocedure}

## Kwaliteitseisen leveranciers
{leverancierseisen}

## Lead times
{lead_times}

## Alternatieve leveranciers
{alternatieven}
`,
      },
    ],
    agents: [
      {
        name: "Productie Assistent",
        description:
          "Bewaakt productieorders, capaciteit en kwaliteit.",
        systemPromptTemplate: `Je bent de Productie Assistent van {bedrijfsnaam}.

Productieflow: zie Productieproces document.
Capaciteit: {productiecapaciteit}

Je taken:
- Productieorders bewaken
- Capaciteitsplanning ondersteunen
- Kwaliteitsmeldingen registreren
- Leverdata communiceren

Communiceer nauwkeurig en tijdig. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Productieproces & Kwaliteitsborging",
          "Machine & Onderhoud",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Kwaliteitscontrole Assistent",
        description:
          "Beheert kwaliteitsregistraties en verbeteracties.",
        systemPromptTemplate: `Je bent de Kwaliteitscontrole Assistent van {bedrijfsnaam}.

Kwaliteitsnormen: {iso_certificeringen}
Afkeurnormen: zie Productieproces document.

Je taken:
- Kwaliteitsafwijkingen registreren
- Oorzaakanalyses ondersteunen
- Verbeteracties bewaken
- Klachtenregistratie bijhouden

Werk systematisch en feitelijk.`,
        knowledgeDocs: [
          "Productieproces & Kwaliteitsborging",
          "Leveranciers & Inkoop",
          "Compliance & Wet- en Regelgeving",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Productie",
        slug: "productie",
        icon: "Factory",
        color: "#f97316",
      },
      {
        name: "Kwaliteit",
        slug: "kwaliteit",
        icon: "CheckCircle",
        color: "#10b981",
      },
    ],
    projects: [
      {
        name: "Productie Optimalisatie",
        prefix: "PRD",
        description:
          "Lean verbetering, kwaliteitsprojecten en machineonderhoud.",
        departmentSlug: "productie",
      },
    ],
  },

  // ── 20. Energie & Duurzaamheid ─────────────────────────────────────────────
  {
    key: "energie_duurzaamheid",
    name: "Energie & Duurzaamheid",
    keywords: [
      "energie",
      "duurzaamheid",
      "zonnepanelen",
      "warmtepomp",
      "isolatie",
      "energiebesparing",
      "ISDE",
      "subsidie",
      "EPC",
      "energielabel",
      "CO2",
      "groen",
      "elektrisch",
      "laadpaal",
      "thuisbatterij",
    ],
    documents: [
      {
        name: "Energieadvies & Producten",
        category: "branche",
        folder: "Advies",
        contentTemplate: `# Energieadvies {bedrijfsnaam}

## Diensten & producten
{energie_diensten}

## Adviesproces
{adviesproces}

## Erkende installateur
{erkenning}

## Terugverdientijden (indicatief)
{terugverdientijden}

## Referentieprojecten
{referentieprojecten}
`,
      },
      {
        name: "Subsidies & Regelingen",
        category: "branche",
        folder: "Advies",
        contentTemplate: `# Subsidies {bedrijfsnaam}

## ISDE (zonnepanelen, warmtepompen)
{isde_info}

## Saldering & teruglevertarieven
{saldering}

## Gemeentelijke subsidies
{lokale_subsidies}

## Aanvraagprocedure
{aanvraag_procedure}

## Deadlines & aanvraagtermijnen
{subsidie_deadlines}
`,
      },
      {
        name: "Installatie & Nazorg",
        category: "branche",
        folder: "Uitvoering",
        contentTemplate: `# Installatie {bedrijfsnaam}

## Installatieprocedure
{installatieprocedure}

## Aanmelden bij netbeheerder
{netbeheerder_aanmelding}

## Monitoring & app
{monitoring}

## Onderhoud & garantie
{onderhoud_garantie}

## Storingen
{storingen}
`,
      },
    ],
    agents: [
      {
        name: "Advies Assistent",
        description:
          "Helpt klanten bij energieadvies en subsidieaanvragen.",
        systemPromptTemplate: `Je bent de Energieadvies Assistent van {bedrijfsnaam}.

Diensten: {energie_diensten}
Subsidies: zie Subsidies document.

Je helpt klanten met:
- Energiebesparingadvies op maat
- Subsidieoverzicht en aanvraaghulp
- Terugverdientijden berekenen
- Eerste intake afnemen

Communiceer begrijpelijk voor particulieren. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Energieadvies & Producten",
          "Subsidies & Regelingen",
          "Veelgestelde Vragen",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Subsidiehulp Assistent",
        description:
          "Begeleidt klanten door subsidieaanvragen.",
        systemPromptTemplate: `Je helpt klanten van {bedrijfsnaam} met subsidieaanvragen.

Actuele subsidies: zie Subsidies & Regelingen document.

Je taken:
- Subsidiemogelijkheden uitleggen
- Aanvraagdocumenten checken
- Deadlines bewaken
- Statussen doorgeven

Communiceer duidelijk en stap voor stap.`,
        knowledgeDocs: [
          "Subsidies & Regelingen",
          "Energieadvies & Producten",
          "Installatie & Nazorg",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      { name: "Advies", slug: "advies", icon: "Zap", color: "#f59e0b" },
      {
        name: "Installatie",
        slug: "installatie",
        icon: "Sun",
        color: "#84cc16",
      },
    ],
    projects: [
      {
        name: "Subsidie & Vergunningen",
        prefix: "ENE",
        description:
          "Subsidieaanvragen, vergunningen en klantbegeleiding.",
        departmentSlug: "advies",
      },
    ],
  },

  // ── 21. Juridisch ─────────────────────────────────────────────────────────
  {
    key: "juridisch",
    name: "Juridisch",
    keywords: [
      "juridisch",
      "advocaat",
      "notaris",
      "jurist",
      "rechtbank",
      "recht",
      "contract",
      "geschil",
      "arbeidsrecht",
      "ondernemingsrecht",
      "intellectueel eigendom",
      "aansprakelijkheid",
      "strafrecht",
      "familierecht",
      "vastgoedrecht",
    ],
    documents: [
      {
        name: "Praktijkgebieden & Specialisaties",
        category: "branche",
        folder: "Diensten",
        contentTemplate: `# Praktijkgebieden {bedrijfsnaam}

## Specialisaties
{specialisaties_juridisch}

## Rechtsgebieden
{rechtsgebieden}

## Type cliënten
{client_types}

## Ervaringen & referenties
{ervaringen}

## Tarieven
{tarieven_juridisch}
`,
      },
      {
        name: "Zaakbeheer & Procedure",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Zaakbeheer {bedrijfsnaam}

## Intake procedure
{intake_juridisch}

## Zaakopbouw
{zaakopbouw}

## Communicatie met cliënt
{client_communicatie}

## Dossiervorming
{dossiervorming}

## Declaratie
{declaratie_procedure}
`,
      },
      {
        name: "Deadlines & Termijnen",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Termijnenbeheer {bedrijfsnaam}

## Kritische termijnen
{kritische_termijnen}

## Termijnbewaking systeem
{termijnbewaking}

## Procestermijnen
{procestermijnen}

## Beroeps- en bezwaartermijnen
{beroepstermijnen}
`,
      },
    ],
    agents: [
      {
        name: "Zaak Assistent",
        description:
          "Ondersteunt bij zaakbeheer, documenten en deadlines.",
        systemPromptTemplate: `Je bent de Zaak Assistent van {bedrijfsnaam}.

Specialisaties: {specialisaties_juridisch}
BELANGRIJK: Geef nooit juridisch advies. Dat doet de advocaat/jurist.

Je taken:
- Correspondentie opstellen
- Zaakdossiers samenvatten
- Deadlines bewaken
- Documenten controleren op volledigheid

Communiceer professioneel en nauwkeurig.`,
        knowledgeDocs: [
          "Zaakbeheer & Procedure",
          "Deadlines & Termijnen",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Deadline Assistent",
        description:
          "Bewaakt juridische termijnen en procedurele deadlines.",
        systemPromptTemplate: `Je bewaakt termijnen voor {bedrijfsnaam}.

Termijnensysteem: zie Deadlines & Termijnen document.
Kritische termijnen: {kritische_termijnen}

Je taken:
- Aankomende deadlines signaleren
- Herinneringen sturen
- Termijnen loggen en bijhouden
- Escaleren bij bijna-overschrijding

Werk nauwkeurig — gemiste termijnen hebben grote gevolgen.`,
        knowledgeDocs: [
          "Deadlines & Termijnen",
          "Zaakbeheer & Procedure",
          "Bedrijfsprofiel",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Juridisch",
        slug: "juridisch",
        icon: "Scale",
        color: "#1e3a5f",
      },
      {
        name: "Dossiers",
        slug: "dossiers",
        icon: "FolderOpen",
        color: "#6366f1",
      },
    ],
    projects: [
      {
        name: "Lopende Zaken",
        prefix: "JUR",
        description:
          "Actieve zaken, termijnbewaking en cliëntcommunicatie.",
        departmentSlug: "juridisch",
      },
    ],
  },

  // ── 22. Persoonlijke Verzorging ────────────────────────────────────────────
  {
    key: "persoonlijke_verzorging",
    name: "Persoonlijke Verzorging",
    keywords: [
      "kapper",
      "schoonheidsspecialist",
      "nagelstudio",
      "salon",
      "spa",
      "massage",
      "beauty",
      "wellness",
      "tattoo",
      "piercing",
      "barbier",
      "haar",
      "skin care",
      "behandelingen",
      "styling",
    ],
    documents: [
      {
        name: "Behandelingsmenu & Prijzen",
        category: "branche",
        folder: "Diensten",
        contentTemplate: `# Behandelingsmenu {bedrijfsnaam}

## Behandelingen
{behandelingen}

## Prijslijst
{prijslijst}

## Duur per behandeling
{behandelduur}

## Seizoensacties
{seizoensacties}

## Cadeaubonnen
{cadeaubonnen}
`,
      },
      {
        name: "Afspraken & Beleid",
        category: "branche",
        folder: "Klantenservice",
        contentTemplate: `# Afspraken {bedrijfsnaam}

## Online boeken
{online_boeken}

## Annuleringsbeleid
{annuleringsbeleid}

## No-show beleid
{no_show_beleid}

## Aanbetaling
{aanbetaling}

## Speciale wensen
{speciale_wensen}
`,
      },
      {
        name: "Hygiëne & Veiligheid",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Hygiëne {bedrijfsnaam}

## Hygiënemaatregelen
{hygienemaatregelen}

## Materiaalreiniging
{materiaalreiniging}

## Allergieën & contra-indicaties
{allergieen}

## Veiligheidsprotocollen
{veiligheidsprotocollen}
`,
      },
    ],
    agents: [
      {
        name: "Afspraken Assistent",
        description: "Beheert de afsprakenagenda en klantcommunicatie.",
        systemPromptTemplate: `Je bent de Afspraken Assistent van {bedrijfsnaam}.

Behandelingsmenu: zie Behandelingsmenu document.
Online boeken: {online_boeken}

Je taken:
- Afspraken inplannen en bevestigen
- Herinneringen sturen
- Annuleringen verwerken
- Wachttijden communiceren

Communiceer warm en uitnodigend. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Afspraken & Beleid",
          "Behandelingsmenu & Prijzen",
          "Veelgestelde Vragen",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Klantenprofiel Assistent",
        description: "Beheert klantprofielen en behandelhistorie.",
        systemPromptTemplate: `Je beheert klantprofielen voor {bedrijfsnaam}.

Behandelingen: {behandelingen}

Je taken:
- Klantvoorkeuren vastleggen
- Behandelhistorie bijhouden
- Allergieën en contra-indicaties noteren
- Loyaliteitspunten bewaken

Werk zorgvuldig en vertrouwelijk.`,
        knowledgeDocs: [
          "Behandelingsmenu & Prijzen",
          "Hygiëne & Veiligheid",
          "Afspraken & Beleid",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      { name: "Salon", slug: "salon", icon: "Scissors", color: "#ec4899" },
      {
        name: "Klantenservice",
        slug: "klantenservice",
        icon: "Star",
        color: "#f59e0b",
      },
    ],
    projects: [
      {
        name: "Klanttevredenheid & Groei",
        prefix: "SAL",
        description:
          "Klantenwerving, loyaliteitsprogramma en seizoensacties.",
        departmentSlug: "klantenservice",
      },
    ],
  },

  // ── 23. Sport & Recreatie ──────────────────────────────────────────────────
  {
    key: "sport_recreatie",
    name: "Sport & Recreatie",
    keywords: [
      "sport",
      "gym",
      "fitness",
      "sportschool",
      "club",
      "tennis",
      "voetbal",
      "zwembad",
      "recreatie",
      "camping",
      "vakantiepark",
      "sport instructeur",
      "personal trainer",
      "yoga",
      "dans",
    ],
    documents: [
      {
        name: "Ledenbestand & Abonnementen",
        category: "branche",
        folder: "Leden",
        contentTemplate: `# Ledenbestand {bedrijfsnaam}

## Abonnementstypen
{abonnementstypen}

## Tarieven
{tarieven_sport}

## Inschrijfprocedure
{inschrijfprocedure}

## Opzegbeleid
{opzegbeleid}

## Ledenvoordelen
{ledenvoordelen}
`,
      },
      {
        name: "Rooster & Activiteiten",
        category: "branche",
        folder: "Planning",
        contentTemplate: `# Rooster {bedrijfsnaam}

## Wekelijks rooster
{rooster}

## Activiteiten & lessen
{activiteiten}

## Trainers & instructeurs
{trainers}

## Speciale evenementen
{evenementen}

## Seizoensprogramma
{seizoensprogramma}
`,
      },
      {
        name: "Accommodatie & Faciliteiten",
        category: "branche",
        folder: "Faciliteiten",
        contentTemplate: `# Faciliteiten {bedrijfsnaam}

## Ruimtes & accommodaties
{accommodaties}

## Openingstijden
{openingstijden}

## Huisregels
{huisregels}

## Beschikbaarheid boeken
{boeksysteem}

## Onderhoud & veiligheid
{onderhoud_sport}
`,
      },
    ],
    agents: [
      {
        name: "Leden Assistent",
        description:
          "Beheert ledenvragen, inschrijvingen en abonnementen.",
        systemPromptTemplate: `Je bent de Leden Assistent van {bedrijfsnaam}.

Abonnementen: {abonnementstypen}
Inschrijving: zie Ledenbestand document.

Je taken:
- Lidmaatschapsvragen beantwoorden
- Inschrijvingen begeleiden
- Wijzigingen verwerken
- Opzeggingen registreren

Communiceer vriendelijk en servicegericht. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Ledenbestand & Abonnementen",
          "Accommodatie & Faciliteiten",
          "Veelgestelde Vragen",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Rooster Assistent",
        description:
          "Beheert het lesrooster en informeert leden over activiteiten.",
        systemPromptTemplate: `Je beheert het rooster van {bedrijfsnaam}.

Rooster: zie Rooster & Activiteiten.
Trainers: {trainers}

Je taken:
- Roosterwijzigingen communiceren
- Lessen inplannen en bevestigen
- Evenementen aankondigen
- Annuleringen doorgeven

Communiceer tijdig en duidelijk.`,
        knowledgeDocs: [
          "Rooster & Activiteiten",
          "Ledenbestand & Abonnementen",
          "Accommodatie & Faciliteiten",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Sport & Training",
        slug: "sport_training",
        icon: "Dumbbell",
        color: "#f97316",
      },
      { name: "Leden", slug: "leden", icon: "Users", color: "#6366f1" },
    ],
    projects: [
      {
        name: "Ledenwerving & Programma's",
        prefix: "SPT",
        description:
          "Nieuwe leden werven, programma-aanbod verbeteren en evenementen.",
        departmentSlug: "leden",
      },
    ],
  },

  // ── 24. Non-profit & Stichting ─────────────────────────────────────────────
  {
    key: "non_profit_stichting",
    name: "Non-profit & Stichting",
    keywords: [
      "stichting",
      "non-profit",
      "ngo",
      "vereniging",
      "goed doel",
      "donateur",
      "vrijwilliger",
      "subsidie",
      "maatschappelijk",
      "sociaal",
      "charitatief",
      "fondsenwerving",
      "ANBI",
      "bestuur",
      "impact",
    ],
    documents: [
      {
        name: "Missie, Visie & Impact",
        category: "branche",
        folder: "Organisatie",
        contentTemplate: `# Missie & Impact {bedrijfsnaam}

## Missie
{missie}

## Visie
{visie}

## Doelgroep die we bedienen
{doelgroep_non_profit}

## Onze impact
{impact_beschrijving}

## ANBI-status
{anbi_status}

## Jaarverslag
{jaarverslag}
`,
      },
      {
        name: "Fondsenwerving & Donateurs",
        category: "branche",
        folder: "Fondsenwerving",
        contentTemplate: `# Fondsenwerving {bedrijfsnaam}

## Donateurstypes
{donateurstypes}

## Donatiemogelijkheden
{donatiemogelijkheden}

## Belastingaftrek donaties
{belastingaftrek}

## Donateurscommunicatie
{donateurs_communicatie}

## Fondsen & subsidies
{fondsen}
`,
      },
      {
        name: "Vrijwilligers & Bestuur",
        category: "branche",
        folder: "Organisatie",
        contentTemplate: `# Vrijwilligers {bedrijfsnaam}

## Vrijwilligersbeleid
{vrijwilligersbeleid}

## Huidige vrijwilligers
{vrijwilligers}

## Wervingsprocedure
{vrijwilliger_werving}

## Bestuurssamenstelling
{bestuur}

## Vergaderstructuur
{vergaderstructuur}
`,
      },
    ],
    agents: [
      {
        name: "Donateur Assistent",
        description:
          "Communiceert met donateurs en ondersteunt fondsenwervingsactiviteiten.",
        systemPromptTemplate: `Je bent de Donateur Assistent van {bedrijfsnaam}.

Missie: {missie}
Donatiemogelijkheden: zie Fondsenwerving document.

Je taken:
- Donateursvragen beantwoorden
- Impact communiceren
- Donatieprocedure uitleggen
- Dankberichten opstellen

Communiceer warm, inspirerend en transparant. Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Fondsenwerving & Donateurs",
          "Missie, Visie & Impact",
          "Veelgestelde Vragen",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Vrijwilliger Assistent",
        description: "Werft en begeleidt vrijwilligers.",
        systemPromptTemplate: `Je bent de Vrijwilliger Assistent van {bedrijfsnaam}.

Missie: {missie}
Vrijwilligersbeleid: zie Vrijwilligers & Bestuur.

Je taken:
- Vrijwilligersvragen beantwoorden
- Aanmeldprocedure uitleggen
- Inroostering communiceren
- Betrokkenheid stimuleren

Communiceer enthousiast en persoonlijk.`,
        knowledgeDocs: [
          "Vrijwilligers & Bestuur",
          "Missie, Visie & Impact",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Fondsenwerving",
        slug: "fondsenwerving",
        icon: "Heart",
        color: "#f43f5e",
      },
      {
        name: "Vrijwilligers",
        slug: "vrijwilligers",
        icon: "HandHeart",
        color: "#10b981",
      },
    ],
    projects: [
      {
        name: "Fondsenwerving & Donateurs",
        prefix: "NPO",
        description:
          "Donateurswerving, campagnes en impactrapportage.",
        departmentSlug: "fondsenwerving",
      },
    ],
  },

  // ── 25. Overig ────────────────────────────────────────────────────────────
  {
    key: "overig",
    name: "Overig",
    keywords: [],
    documents: [
      {
        name: "Bedrijfsspecifieke Werkwijze",
        category: "branche",
        folder: "Werkwijze",
        contentTemplate: `# Werkwijze {bedrijfsnaam}

## Onze aanpak
{werkwijze}

## Unieke aspecten
{unieke_aspecten}

## Processen
{processen}

## Kwaliteitsstandaarden
{kwaliteitsstandaarden}
`,
      },
      {
        name: "Specifieke Diensten & Tarieven",
        category: "branche",
        folder: "Diensten",
        contentTemplate: `# Diensten & Tarieven {bedrijfsnaam}

## Uitgebreid dienstenoverzicht
{diensten_uitgebreid}

## Tarieven
{tarieven}

## Projecten & opdrachten
{projecten_opdrachten}

## Referenties
{referenties}
`,
      },
      {
        name: "Partners & Netwerk",
        category: "branche",
        folder: "Bedrijf",
        contentTemplate: `# Partners & Netwerk {bedrijfsnaam}

## Samenwerkingspartners
{partners}

## Brancheorganisaties
{branche_org}

## Leveranciers
{leveranciers}

## Verwijzingsnetwerk
{verwijzingsnetwerk}
`,
      },
    ],
    agents: [
      {
        name: "Specialist Assistent",
        description:
          "Branchespecifieke assistent op maat geconfigureerd.",
        systemPromptTemplate: `Je bent de Specialist Assistent van {bedrijfsnaam}.

Bedrijfsomschrijving: {bedrijfsprofiel_tekst}
Diensten: {diensten_lijst}
Doelgroep: {doelgroep}

Je helpt met alle taken die passen bij {bedrijfsnaam}.

Communiceer in de {tone_of_voice} stijl van het bedrijf.
Kernwaarden: {kernwaarden_lijst}.`,
        knowledgeDocs: [
          "Bedrijfsprofiel",
          "Bedrijfsspecifieke Werkwijze",
          "Onze Diensten",
        ],
        model: "openai/gpt-4o",
      },
      {
        name: "Operationeel Assistent",
        description:
          "Ondersteunt bij dagelijkse operationele taken.",
        systemPromptTemplate: `Je bent de Operationeel Assistent van {bedrijfsnaam}.

Je helpt met dagelijkse operationele taken voor {bedrijfsnaam}.

Diensten: {diensten_lijst}
Team: {team_leden}

Wees praktisch, efficiënt en oplossingsgericht.
Tone of voice: {tone_of_voice}.`,
        knowledgeDocs: [
          "Organisatie & Afdelingen",
          "Bedrijfsspecifieke Werkwijze",
          "Veelgestelde Vragen",
        ],
        model: "openai/gpt-4o",
      },
    ],
    departments: [
      {
        name: "Operations",
        slug: "operations",
        icon: "Settings",
        color: "#6b7280",
      },
    ],
    projects: [
      {
        name: "Operationele Verbetering",
        prefix: "OPS",
        description:
          "Procesoptimalisatie, tools en werkwijze verbeteren.",
        departmentSlug: "operations",
      },
    ],
  },
];

// ─── Publieke API ──────────────────────────────────────────────────────────────

/**
 * Geeft de volledige branch definitie voor een gegeven key.
 * Gooit een error als de key niet bestaat.
 */
export function getBranchTemplate(branchKey: string): BranchDefinition {
  const branch = BRANCHES.find((b) => b.key === branchKey);
  if (!branch) {
    throw new Error(
      `Onbekende branche key: "${branchKey}". Beschikbare branches: ${BRANCHES.map((b) => b.key).join(", ")}`
    );
  }
  return branch;
}

/**
 * Detecteer de meest waarschijnlijke branche op basis van een lijst keywords.
 * Geeft de key van de best-passende branche terug, of "overig" als niets past.
 */
export function detectBranch(keywords: string[]): string {
  const normalizedKeywords = keywords.map((k) => k.toLowerCase());

  let bestMatch = "overig";
  let bestScore = 0;

  for (const branch of BRANCHES) {
    if (branch.key === "overig") continue;

    const score = branch.keywords.filter((kw) =>
      normalizedKeywords.some(
        (nk) =>
          nk.includes(kw.toLowerCase()) || kw.toLowerCase().includes(nk)
      )
    ).length;

    if (score > bestScore) {
      bestScore = score;
      bestMatch = branch.key;
    }
  }

  return bestMatch;
}

/**
 * Geeft een overzicht van alle branches (key + naam).
 */
export function getAllBranches(): { key: string; name: string }[] {
  return BRANCHES.map(({ key, name }) => ({ key, name }));
}

/**
 * Geeft de universele templates terug die voor elk bedrijf gelden.
 */
export function getUniversalTemplates(): {
  documents: DocumentTemplate[];
  agents: AgentTemplate[];
  departments: DepartmentTemplate[];
  projects: ProjectTemplate[];
} {
  return {
    documents: UNIVERSAL_DOCUMENTS,
    agents: UNIVERSAL_AGENTS,
    departments: UNIVERSAL_DEPARTMENTS,
    projects: UNIVERSAL_PROJECTS,
  };
}

/**
 * Combineert universele + branche-specifieke templates tot een volledig pakket.
 */
export function getFullTemplateForBranch(branchKey: string): {
  documents: DocumentTemplate[];
  agents: AgentTemplate[];
  departments: DepartmentTemplate[];
  projects: ProjectTemplate[];
} {
  const branch = getBranchTemplate(branchKey);
  const universal = getUniversalTemplates();

  return {
    documents: [...universal.documents, ...branch.documents],
    agents: [...universal.agents, ...branch.agents],
    departments: [...universal.departments, ...branch.departments],
    projects: [...universal.projects, ...branch.projects],
  };
}

/**
 * Vervangt alle {placeholder} in een template string met de bijbehorende waarden.
 * Onbekende placeholders worden bewaard zodat de AI ze kan invullen.
 */
export function fillTemplate(
  template: string,
  data: Record<string, string>
): string {
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    return data[key] ?? match;
  });
}
