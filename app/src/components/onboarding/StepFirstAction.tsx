'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';
import { MessageSquare, Sparkles, ArrowRight, LayoutDashboard } from 'lucide-react';

// Branch-specific first action suggestions
const BRANCH_SUGGESTIONS: Record<string, string[]> = {
  'Bouw & Installatie': [
    'Schrijf een offerte voor een warmtepomp installatie',
    'Maak een veiligheidsprotocol voor werken op hoogte',
    'Stel een onderhoudscontract op voor een klant',
  ],
  'Zakelijke Dienstverlening': [
    'Schrijf een voorstel voor een nieuwe klant',
    'Maak een samenvatting van onze diensten',
    'Stel een opdrachtbevestiging op',
  ],
  'IT & Software': [
    'Schrijf een voorstel voor een nieuw IT-project',
    'Maak een technische documentatie van een systeem',
    'Stel een SLA op voor een klant',
  ],
  'Marketing & Communicatie': [
    'Schrijf een campagne voorstel voor een klant',
    'Maak social media content voor deze week',
    'Stel een contentkalender op',
  ],
  'Retail & E-commerce': [
    'Schrijf productomschrijvingen voor onze topproducten',
    'Maak een e-mail voor onze nieuwsbriefabonnees',
    'Stel een retourbeleid op',
  ],
  'Horeca': [
    'Schrijf een menuomschrijving voor ons seizoensgerecht',
    'Maak een welkomstbericht voor gasten',
    'Stel een evenement aankondiging op',
  ],
  'Gezondheidszorg': [
    'Schrijf een informatiebrief voor patiënten',
    'Maak uitleg over een behandeling in begrijpelijke taal',
    'Stel een intake formulier op',
  ],
  'Persoonlijke Verzorging': [
    'Maak een Instagram post over onze nieuwe behandeling',
    'Schrijf een welkomstbericht voor nieuwe klanten',
    'Stel een behandelmenu op',
  ],
  'Onderwijs & Training': [
    'Schrijf een cursusomschrijving voor onze nieuwe training',
    'Maak lesmateriaal over een onderwerp',
    'Stel een evaluatieformulier op',
  ],
  'Transport & Logistiek': [
    'Schrijf een offerte voor een transportopdracht',
    'Maak een checklist voor chauffeurs',
    'Stel een vervoersovereenkomst op',
  ],
};

const DEFAULT_SUGGESTIONS = [
  'Schrijf een introductietekst over ons bedrijf',
  'Maak een e-mail voor nieuwe klanten',
  'Stel een offerte op voor een klant',
];

function getSuggestions(branch: string | null | undefined): string[] {
  if (!branch) return DEFAULT_SUGGESTIONS;
  return BRANCH_SUGGESTIONS[branch] ?? DEFAULT_SUGGESTIONS;
}

export function StepFirstAction() {
  const router = useRouter();
  const { businessProfile, close } = useOnboardingStore();

  const suggestions = getSuggestions(businessProfile?.branche as string | undefined);

  const handleStartChat = (message?: string) => {
    close();
    const params = message ? `?q=${encodeURIComponent(message)}` : '';
    router.push(`/chat${params}`);
  };

  const handleDashboard = () => {
    close();
    router.push('/');
  };

  return (
    <div className="flex flex-col items-center gap-[1.5rem] py-[1.5rem]">
      {/* Celebration icon */}
      <div className="flex h-[4rem] w-[4rem] items-center justify-center rounded-full bg-primary/10">
        <Sparkles className="h-[2rem] w-[2rem] text-primary" />
      </div>

      <div className="text-center space-y-[0.5rem]">
        <h3 className="text-[1.25rem] font-semibold">
          Je werkruimte is klaar!
        </h3>
        <p className="text-[0.875rem] text-muted-foreground max-w-[28rem]">
          Stel nu je eerste vraag aan je AI assistent. Probeer een van deze voorbeelden:
        </p>
      </div>

      {/* Suggestion cards */}
      <div className="w-full max-w-[30rem] space-y-[0.5rem]">
        {suggestions.map((suggestion, i) => (
          <Card
            key={i}
            className="cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors"
            onClick={() => handleStartChat(suggestion)}
          >
            <CardContent className="flex items-center justify-between py-[0.75rem] px-[1rem]">
              <span className="text-[0.875rem]">{suggestion}</span>
              <ArrowRight className="h-[1rem] w-[1rem] text-muted-foreground shrink-0 ml-[0.75rem]" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main CTA */}
      <Button onClick={() => handleStartChat()} size="lg" className="gap-[0.5rem] w-full max-w-[30rem]">
        <MessageSquare className="h-[1.125rem] w-[1.125rem]" />
        Stel je eerste vraag
      </Button>

      {/* Dashboard link */}
      <button
        type="button"
        onClick={handleDashboard}
        className="flex items-center gap-[0.375rem] text-[0.8125rem] text-muted-foreground hover:text-foreground transition-colors"
      >
        <LayoutDashboard className="h-[0.875rem] w-[0.875rem]" />
        Of verken je werkruimte →
      </button>
    </div>
  );
}
