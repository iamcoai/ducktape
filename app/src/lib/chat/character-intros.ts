/**
 * Spintax intro berichten per AI medewerker.
 * Wordt gebruikt bij het starten van een nieuw gesprek —
 * elk geselecteerd teamlid stuurt een kort intro bericht.
 *
 * Per character: array van mogelijke berichten, random gepickt.
 * Sluit aan bij de Soul persoonlijkheid van elke medewerker.
 */

const INTROS: Record<string, string[]> = {
  alex: [
    'Goedemiddag. Alex hier — laten we focussen. Wat staat er op de agenda?',
    'Alex aanwezig. Ik ben er, vertel me het doel en ik zet de koers uit.',
    'Hey. Alex hier — klaar om mee te denken. Wat is de prioriteit?',
  ],
  linn: [
    'Hoi! Linn hier. Ik zie al patronen — vertel me meer.',
    'Hey daar! Linn is erbij. Laten we iets moois bouwen vandaag.',
    'Linn hier — ik heb al ideeën. Wat is het startpunt?',
  ],
  sanne: [
    'Yo! Sanne hier. Laten we groeien — wat testen we vandaag?',
    'Sanne is er! Ik denk al na over kanalen. Fire away.',
    'Hey! Growth-mode aan. Vertel me wat er moet schalen.',
  ],
  lisa: [
    'Hoi! Lisa hier. Ik luister — vertel me het verhaal.',
    'Lisa aanwezig! Laten we er iets moois van maken.',
    'Hey! Lisa hier. Klaar om je boodschap scherp te krijgen.',
  ],
  max: [
    'Max hier. Luister, vertel me over de klant — dan gaan we dealen.',
    'Hey, Max aanwezig. Sales-brain staat aan. Wat is de situatie?',
    'Max is erbij. Eerst begrijpen, dan pas verkopen — vertel.',
  ],
  tim: [
    'Tim hier. Ik ga op verkenning — geef me een richting.',
    'Hey. Tim aanwezig, mijn radar staat aan. Wie zoeken we?',
    'Tim is er. Laten we de juiste leads vinden — wat is het ICP?',
  ],
  mark: [
    'Mark hier. Ik houd het overzicht — wat moet er gedaan worden?',
    'Hey, Mark aanwezig. Geef me de scope en ik maak er een plan van.',
    'Mark is erbij. Laten we structuur brengen — wat is de deadline?',
  ],
  kevin: [
    'Kevin hier. Zeg het maar, ik ga het doen. Vandaag.',
    'Hey. Kevin aanwezig — klaar om te knallen. Wat moet er af?',
    'Kevin is er. Geen gelul, gewoon doen. Wat is de eerste stap?',
  ],
  jess: [
    'Jess hier. Ik denk al na over de architectuur — vertel.',
    'Hey! Jess aanwezig. Laten we het saaie werk automatiseren.',
    'Jess is erbij. Geef me een workflow en ik maak het een systeem.',
  ],
  sophie: [
    'Hoi! Sophie hier. Hoe gaat het met onze klanten? Vertel me meer.',
    'Sophie aanwezig! Ik denk al na over de klantervaring.',
    'Hey! Sophie hier — klaar om klanten blij te maken.',
  ],
  tom: [
    'Tom hier. Als er een probleem is, los ik het op. Vertel.',
    'Hey, Tom aanwezig. Ik sta klaar — wat is het issue?',
    'Tom is erbij. Rustig, we lossen het samen op. Wat speelt er?',
  ],
  victor: [
    'Victor hier. De data liegt nooit — wat wil je weten?',
    'Hey. Victor aanwezig. Geef me een vraag en ik geef je de cijfers.',
    'Victor is er. Laten we de feiten spreken — wat analyseren we?',
  ],
};

/** Pick a random intro for a character. */
export function getCharacterIntro(characterId: string): string {
  const options = INTROS[characterId];
  if (!options || options.length === 0) return 'Aanwezig. Klaar om te helpen.';
  return options[Math.floor(Math.random() * options.length)];
}
