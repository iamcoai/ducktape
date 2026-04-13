import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getModelForUser } from '@/lib/provider-routing';
import { generateObject } from 'ai';
import { z } from 'zod';
import type { CrawledPage } from '@/lib/crawl/types';

const BusinessProfileSchema = z.object({
  naam: z.string().describe('Bedrijfsnaam'),
  branche: z.string().describe('Branche of sector'),
  subBranche: z.string().describe('Specifieke deelbranche of specialisatie'),
  diensten: z.array(
    z.object({
      naam: z.string(),
      beschrijving: z.string(),
      prijs: z.string().optional().describe('Prijsindicatie indien beschikbaar'),
    })
  ).describe('Lijst van diensten of producten'),
  doelgroep: z.object({
    type: z.enum(['Zakelijke klanten', 'Particulieren', 'Beide']),
    segmenten: z.array(z.string()).describe('Specifieke klantsegmenten'),
  }).describe('Doelgroep van het bedrijf'),
  regio: z.string().describe('Werkgebied of regio'),
  communicatiestijl: z.string().describe('Hoe het bedrijf communiceert met klanten (bijv. formeel, informeel, speels)'),
  kernwaarden: z.array(z.string()).describe('Kernwaarden van het bedrijf'),
  teamleden: z.array(
    z.object({ naam: z.string(), rol: z.string() })
  ).describe('Teamleden met hun rollen (als beschikbaar)'),
  watMaaktHetBedrijfUniek: z.array(z.string()).describe('Wat maakt dit bedrijf uniek ten opzichte van concurrenten'),
  missie: z.string().optional().describe('Missie van het bedrijf'),
  visie: z.string().optional().describe('Visie van het bedrijf'),
  tagline: z.string().optional().describe('Slogan of tagline'),
  contactgegevens: z.object({
    telefoon: z.string().optional(),
    email: z.string().optional(),
    adres: z.string().optional(),
  }),
  aantalMedewerkers: z.number().optional().describe('Geschat of opgegeven aantal medewerkers'),
  opgerichtIn: z.number().optional().describe('Oprichtingsjaar'),
});

export type BusinessProfile = z.infer<typeof BusinessProfileSchema>;

const ManualBusinessInputSchema = z.object({
  naam: z.string().describe('Bedrijfsnaam'),
  branche: z.string().describe('Branche'),
  diensten: z.string().describe('Beschrijving van diensten of producten'),
  regio: z.string().describe('Werkgebied of regio'),
  aantalMedewerkers: z.enum(['1-5', '5-10', '10-25', '25-50', '50+']).optional(),
  communicatiestijl: z.enum(['Formeel', 'Informeel', 'Speels', 'Zakelijk']).optional(),
  watMaaktHetBedrijfUniek: z.string().optional().describe('Wat maakt het bedrijf uniek'),
});

export type ManualBusinessInput = z.infer<typeof ManualBusinessInputSchema>;

const RequestBodySchema = z.union([
  z.object({ pages: z.array(z.any()).min(1) }),
  z.object({ manualInput: ManualBusinessInputSchema }),
]);

/**
 * POST /api/onboarding/analyze
 * Analyzes scraped pages OR manual input and extracts a business profile.
 *
 * Body (one of):
 *   { pages: CrawledPage[] }               — Pad A: website scrape
 *   { manualInput: ManualBusinessInput }    — Pad B: handmatig formulier
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Niet ingelogd' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = RequestBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Ongeldige invoer. Geef pagina-inhoud of bedrijfsgegevens mee.' },
        { status: 400 }
      );
    }

    let prompt: string;
    const data = parsed.data;
    const isManual = 'manualInput' in data;

    if (isManual) {
      const input = (data as { manualInput: ManualBusinessInput }).manualInput;
      const medewerkerLabel = input.aantalMedewerkers
        ? `Aantal medewerkers: ${input.aantalMedewerkers}`
        : '';
      prompt = `Analyseer de volgende bedrijfsgegevens en maak een volledig bedrijfsprofiel.
Vul ontbrekende informatie aan op basis van jouw kennis van de branche "${input.branche}".

Bedrijfsnaam: ${input.naam}
Branche: ${input.branche}
Diensten/producten: ${input.diensten}
Regio/werkgebied: ${input.regio}
${medewerkerLabel}
${input.communicatiestijl ? `Hoe ze met klanten praten: ${input.communicatiestijl}` : ''}
${input.watMaaktHetBedrijfUniek ? `Wat maakt het bedrijf uniek: ${input.watMaaktHetBedrijfUniek}` : ''}

Gebruik branchekennis om velden aan te vullen die niet ingevuld zijn.`;
    } else {
      const pages = (data as { pages: CrawledPage[] }).pages;
      const contentSummary = pages
        .slice(0, 15)
        .map((p) => `## ${p.title || p.url}\n${p.content.slice(0, 600)}`)
        .join('\n\n---\n\n');

      prompt = `Analyseer de volgende website-inhoud en extraheer het bedrijfsprofiel:\n\n${contentSummary}`;
    }

    const systemPrompt = [
      'Je bent een expert business analyst. Analyseer bedrijfsinformatie en extraheer een nauwkeurig bedrijfsprofiel.',
      'Antwoord altijd in het Nederlands.',
      'Gebruik geen Engelse jargontermen in je antwoorden.',
      '"Zakelijke klanten" in plaats van "B2B".',
      '"Particulieren" in plaats van "B2C".',
      '"Wat maakt het bedrijf uniek" in plaats van "USP".',
      '"Hoe ze communiceren" in plaats van "tone of voice".',
      'Als een veld niet te bepalen is, gebruik dan een lege array of sla het veld over (voor optionele velden).',
    ].join('\n');

    // Use Vercel AI SDK for structured generation
    const { model } = await getModelForUser(session.user.id, 'openai/gpt-4o');
    const result = await generateObject({
      model,
      schema: BusinessProfileSchema,
      system: systemPrompt,
      prompt,
    });
    const object = result.object;

    return NextResponse.json({ profile: object, inputType: isManual ? 'manual' : 'scraped' });
  } catch (error) {
    console.error('[ONBOARDING_ANALYZE]', error);
    return NextResponse.json(
      { error: 'De analyse is mislukt. Probeer het opnieuw.' },
      { status: 500 }
    );
  }
}
