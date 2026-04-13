/**
 * Specialist Output Templates — gestructureerde markdown documenten
 * die elke specialist oplevert aan het einde van zijn analyse stap.
 *
 * Elk document wordt:
 * 1. Opgeslagen in CompanyIntelligence._document per sectie
 * 2. Geseed als KnowledgeFile onder /Onboarding/Analyse/
 * 3. Geseed als Wiki Company pagina onder /Wiki/Company/
 * 4. Meegegeven als context aan AI medewerkers na onboarding
 *
 * Template format: {{veldnaam}} placeholders, arrays als bullet lists,
 * lege velden worden weggelaten (niet als placeholder getoond).
 */

export interface SpecialistTemplate {
  sectionKey: string;
  filename: string;
  title: string;
  template: string;
}

export const SPECIALIST_TEMPLATES: SpecialistTemplate[] = [
  // ── Alex/Linn — Bedrijfsprofiel ──
  {
    sectionKey: 'identity',
    filename: 'bedrijfsprofiel.md',
    title: 'Bedrijfsprofiel',
    template: `---
type: company-profile
source: onboarding
specialist: alex
---

# Bedrijfsprofiel: {{companyName}}

## Kernactiviteit

{{coreActivity}}

## Marktpositie

| | |
|---|---|
| **Branche** | {{branche}} |
| **Sub-branche** | {{subBranche}} |
| **Locatie** | {{location}} |
| **Opgericht** | {{foundedIn}} |
| **Medewerkers** | {{employeeCount}} |

## Missie

{{mission}}

## Visie

{{vision}}

## Wat ons uniek maakt (USP)

{{usp}}

## Concurrentiepositie

{{competitivePosition}}

## Kernwaarden

{{coreValues}}

---
*Geanalyseerd tijdens onboarding. Wordt automatisch bijgewerkt door de Wiki Maintainer.*`,
  },

  // ── Lisa — Brand Identity ──
  {
    sectionKey: 'brand',
    filename: 'brand-identity.md',
    title: 'Brand Identity',
    template: `---
type: brand-identity
source: onboarding
specialist: lisa
---

# Brand Identity: {{companyName}}

## Tone of Voice

{{toneOfVoice}}

## Merk Archetype

**{{brandArchetype}}**

## Kernboodschap

{{coreMessage}}

## Tagline

> {{tagline}}

## Visuele Stijl

{{visualStyle}}

## Communicatiekanalen

{{channels}}

## Doelgroep-aanspreking

{{addressing}}

## Storytelling Stijl

{{storytellingStyle}}

## Brand Kleuren

| Rol | Kleur |
|---|---|
| Primair | {{primaryColor}} |
| Secundair | {{secondaryColor}} |

## Typography

| Rol | Font |
|---|---|
| Headings | {{headingFont}} |
| Body | {{bodyFont}} |

---
*Geanalyseerd door Lisa tijdens onboarding.*`,
  },

  // ── Sanne — Doelgroep & Groei ──
  {
    sectionKey: 'customers',
    filename: 'doelgroep-groei.md',
    title: 'Doelgroep & Groei Strategie',
    template: `---
type: growth-strategy
source: onboarding
specialist: sanne
---

# Doelgroep & Groei Strategie

## Ideale Klant (ICP)

{{idealCustomer}}

## Klantsegmenten

{{segments}}

## Primaire Doelgroep

{{primaryAudience}}

## Secundaire Doelgroep

{{secondaryAudience}}

## Groeimotor

**{{growthEngine}}**

## Actieve Kanalen

{{activeChannels}}

## Funnel Maturity

**{{funnelMaturity}}**

## North Star Metric

> {{northStar}}

## Content Strategie

{{contentStrategy}}

## SEO Volwassenheid

**{{seoMaturity}}**

---
*Geanalyseerd door Sanne tijdens onboarding.*`,
  },

  // ── Sophie — Klantinzicht & Customer Success ──
  {
    sectionKey: 'customerSuccess',
    filename: 'klantinzicht.md',
    title: 'Klantinzicht & Customer Success',
    template: `---
type: customer-success
source: onboarding
specialist: sophie
---

# Klantinzicht & Customer Success

## Beste Klant Voorbeeld

{{bestCustomer}}

## Slechtste Klant Voorbeeld

{{worstCustomer}}

## Veelgestelde Vragen (FAQ)

{{faq}}

## Top Bezwaren

{{objections}}

## Klanttypes

{{customerTypes}}

## Klant Onboarding

{{onboarding}}

## Retentie Risico's

{{retentionRisks}}

## Tevredenheid

**{{satisfaction}}**

## Churn Oorzaken

{{churnCauses}}

## Upsell Mogelijkheden

{{upsellOpportunities}}

---
*Geanalyseerd door Sophie tijdens onboarding.*`,
  },

  // ── Max — Sales Playbook ──
  {
    sectionKey: 'sales',
    filename: 'sales-playbook.md',
    title: 'Sales Playbook',
    template: `---
type: sales-playbook
source: onboarding
specialist: max
---

# Sales Playbook

## Pipeline Stappen

{{pipelineStages}}

## Deal Metrics

| Metric | Waarde |
|---|---|
| **Gemiddelde dealgrootte** | €{{avgDealSize}} |
| **Sales cyclus** | {{salesCycleLength}} |
| **Closing percentage** | {{closeRate}}% |
| **Sales team grootte** | {{salesTeamSize}} |
| **CRM ervaring** | {{crmExperience}} |

## Pricing Model

**{{pricingModel}}**

## Offerteproces

{{quoteProcess}}

## Top Closing Issues

{{closingIssues}}

## Opvolgstrategie

{{followUpStrategy}}

---
*Geanalyseerd door Max tijdens onboarding.*`,
  },

  // ── Tom — Product & Aanbod Analyse ──
  {
    sectionKey: 'product',
    filename: 'product-analyse.md',
    title: 'Product & Aanbod Analyse',
    template: `---
type: product-analysis
source: onboarding
specialist: tom
---

# Product & Aanbod Analyse

## Kernproduct / Dienst

{{coreProduct}}

## Aanvullende Diensten

{{additionalServices}}

## Product Profiel

| Aspect | Status |
|---|---|
| **Maatwerk vs Standaard** | {{customVsStandard}} |
| **Recurring Revenue** | {{recurringRevenue}} |
| **Complexiteit** | {{complexity}} |
| **Documentatie** | {{documentationStatus}} |
| **Support Intensiteit** | {{supportIntensity}} |
| **Marge** | {{marginIndication}} |

## Upsell Producten

{{upsellProducts}}

## Bekende Friction Points

{{frictionPoints}}

---
*Geanalyseerd door Tom tijdens onboarding.*`,
  },

  // ── Mark — Operations Handboek ──
  {
    sectionKey: 'operations',
    filename: 'operations-handboek.md',
    title: 'Operations Handboek',
    template: `---
type: operations
source: onboarding
specialist: mark
---

# Operations Handboek

## Klantreis Fasen

{{customerJourney}}

## Projectfasen

{{projectPhases}}

## Gemiddelde Projectduur

**{{avgProjectDuration}}**

## Team Rollen

{{teamRoles}}

## Gebruikte Tools

{{tools}}

## Workflow Volwassenheid

**{{workflowMaturity}}**

## Capaciteit Bottleneck

{{capacityBottleneck}}

## Kwaliteitscontrole

{{qualityControl}}

## Leverbetrouwbaarheid

**{{deliveryReliability}}**

## SLA / Deadlines

{{slaDeadlines}}

---
*Geanalyseerd door Mark tijdens onboarding.*`,
  },

  // ── Victor — Groei Dashboard & KPI's ──
  {
    sectionKey: 'growth',
    filename: 'groei-dashboard.md',
    title: 'Groei Dashboard & KPI\'s',
    template: `---
type: growth-dashboard
source: onboarding
specialist: victor
---

# Groei Dashboard & KPI's

## Omzetdoel

€{{revenueTarget}}

## Groeistrategie

{{growthStrategy}}

## Grootste Bottleneck

> {{biggestBottleneck}}

## Top 3 Prioriteiten

{{topPriorities}}

## Blokkades

{{blockers}}

## KPI's — Gemeten

{{measuredKpis}}

## KPI's — Moeten Gemeten Worden

{{neededKpis}}

## Data Volwassenheid

**{{dataMaturity}}**

## Grootste Onbenutte Kans

{{biggestOpportunity}}

## Actie #1 Na Onboarding

> {{actionAfterOnboarding}}

---
*Geanalyseerd door Victor tijdens onboarding. Dit is het afsluitende overzicht dat alle voorgaande analyses samenvat.*`,
  },
];

/* ================================================================
   Render Engine
   ================================================================ */

/**
 * Render a specialist template with the given field values.
 * - {{key}} placeholders are replaced with values
 * - Arrays are rendered as bullet lists or numbered lists
 * - Empty/missing values are omitted (section header + placeholder removed)
 * - companyName is injected from the identity section if available
 */
export function renderSpecialistDocument(
  sectionKey: string,
  data: Record<string, unknown>,
  companyName?: string,
): string | null {
  const template = SPECIALIST_TEMPLATES.find((t) => t.sectionKey === sectionKey);
  if (!template) return null;

  let doc = template.template;

  // Inject companyName from identity if not in this section's data
  const allData: Record<string, unknown> = { ...data };
  if (companyName && !allData.companyName) {
    allData.companyName = companyName;
  }

  // Replace all {{key}} placeholders
  doc = doc.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    const value = allData[key];
    if (value === undefined || value === null || value === '') return '';
    return formatValue(value);
  });

  // Clean up empty sections: remove lines that are ONLY a heading followed by empty content
  doc = cleanEmptySections(doc);

  return doc.trim();
}

/**
 * Format a value for markdown output.
 */
function formatValue(value: unknown): string {
  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    // Check if it looks like an ordered list (numbered items)
    const isOrdered = value.every((item) => typeof item === 'string');
    if (isOrdered) {
      return value.map((item, i) => `${i + 1}. ${item}`).join('\n');
    }
    return value.map((item) => `- ${String(item)}`).join('\n');
  }

  if (typeof value === 'number') {
    return value.toLocaleString('nl-NL');
  }

  return String(value);
}

/**
 * Remove empty sections from rendered markdown.
 * A section is "empty" if the heading line is followed by only whitespace
 * until the next heading or end of document.
 */
function cleanEmptySections(doc: string): string {
  const lines = doc.split('\n');
  const result: string[] = [];
  let skipUntilNextSection = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isHeading = /^#{1,3}\s/.test(line);

    if (isHeading) {
      // Check if the content after this heading (until next heading) is empty
      let hasContent = false;
      for (let j = i + 1; j < lines.length; j++) {
        const nextLine = lines[j];
        if (/^#{1,3}\s/.test(nextLine)) break; // next section
        if (nextLine.trim() && !nextLine.startsWith('---') && !nextLine.startsWith('|') || (nextLine.startsWith('|') && !nextLine.includes('|---|'))) {
          // Check if the content lines have actual values (not just table headers with empty cells)
          const stripped = nextLine.replace(/\|/g, '').replace(/\*\*/g, '').trim();
          if (stripped && stripped !== '---') {
            hasContent = true;
            break;
          }
        }
      }

      if (!hasContent && !line.startsWith('# ')) {
        // Skip this empty section (but keep the document title)
        skipUntilNextSection = true;
        continue;
      }
      skipUntilNextSection = false;
    }

    if (skipUntilNextSection && !isHeading) continue;

    result.push(line);
  }

  // Clean up multiple consecutive blank lines
  return result.join('\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Get the template for a section key.
 */
export function getSpecialistTemplate(sectionKey: string): SpecialistTemplate | undefined {
  return SPECIALIST_TEMPLATES.find((t) => t.sectionKey === sectionKey);
}

/**
 * Get all templates.
 */
export function getAllSpecialistTemplates(): SpecialistTemplate[] {
  return SPECIALIST_TEMPLATES;
}
