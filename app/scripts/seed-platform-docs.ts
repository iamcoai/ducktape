/**
 * Seed script: COCREATORS Platform Documentation
 *
 * Creates Knowledge Base documents in B1 Dutch covering all 7 platform categories.
 * Documents are stored as KnowledgeFile records with category='platform-docs'.
 * Keywords are set for BM25 search.
 *
 * Run: npx tsx scripts/seed-platform-docs.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface DocDef {
  name: string;
  keywords: string;
  content: string;
}

interface CategoryDef {
  folderName: string;
  slug: string;
  docs: DocDef[];
}

const PLATFORM_DOCS: CategoryDef[] = [
  // ──────────────────────────────────────────────
  // 1. Aan de slag
  // ──────────────────────────────────────────────
  {
    folderName: 'Aan de slag',
    slug: 'aan-de-slag',
    docs: [
      {
        name: 'Hoe log je in bij COCREATORS',
        keywords: 'inloggen,wachtwoord,account,login,toegang,aanmelden',
        content: `# Hoe log je in bij COCREATORS

Om COCREATORS te gebruiken heb je een account nodig. Je ontvangt van de beheerder een e-mailadres en een wachtwoord. Ga naar de inlogpagina en vul je e-mailadres en wachtwoord in. Klik daarna op "Inloggen".

Als je voor het eerst inlogt, word je gevraagd om je wachtwoord te wijzigen. Kies een sterk wachtwoord dat je makkelijk kunt onthouden. Bewaar het op een veilige plek.

Ben je je wachtwoord vergeten? Neem dan contact op met de beheerder. Die kan een nieuw wachtwoord voor je instellen.`,
      },
      {
        name: 'Eerste stappen na het inloggen',
        keywords: 'dashboard,eerste,stappen,start,beginnen,welkom,overzicht',
        content: `# Eerste stappen na het inloggen

Na het inloggen zie je het dashboard. Hier zie je een overzicht van alle activiteiten: lopende taken, recente chats, en hoeveel AI-gebruik er is geweest. Het dashboard geeft je direct een beeld van wat er speelt.

Links in de zijbalk vind je de navigatie. Van hieruit ga je naar Chat, Projecten, Kennisbank, Agenten en Beheer. Klik op een onderdeel om er naartoe te gaan. De zijbalk is altijd zichtbaar, zodat je snel kunt schakelen.

Begin met het instellen van je profiel. Klik rechtsboven op je naam en ga naar "Instellingen". Vul je naam in en stel je voorkeursinstellingen in.`,
      },
      {
        name: 'Je profiel instellen',
        keywords: 'profiel,naam,instellingen,avatar,thema,donker,licht',
        content: `# Je profiel instellen

In je profiel sla je je persoonlijke gegevens op. Ga naar "Instellingen" via het menu rechtsboven. Hier kun je je naam wijzigen en een profielfoto toevoegen.

Je kunt ook kiezen tussen een licht en donker thema. Klik op het icoontje voor thema-wisseling in de bovenbalk. Het thema wordt direct opgeslagen.

Heb je een eigen AI-budget? Dat stel je in via "Instellingen > API Sleutels". Vraag je beheerder om hulp als je niet weet hoe dit werkt.`,
      },
    ],
  },

  // ──────────────────────────────────────────────
  // 2. Chat
  // ──────────────────────────────────────────────
  {
    folderName: 'Chat',
    slug: 'chat',
    docs: [
      {
        name: 'Hoe gebruik je de AI Chat',
        keywords: 'chat,berichten,AI,sturen,gesprek,antwoord,assistent',
        content: `# Hoe gebruik je de AI Chat

Met de AI Chat kun je vragen stellen aan een AI Assistent. Ga naar "Chat" in de zijbalk. Klik op "Nieuwe chat" om een gesprek te starten. Typ je vraag onderaan in het tekstvak en druk op Enter of klik op de verzendknop.

De AI Assistent antwoordt direct. Je kunt gewoon blijven typen om het gesprek voort te zetten. Elke chat wordt automatisch opgeslagen, zodat je het gesprek later kunt terugvinden.

Je kunt eerdere gesprekken vinden in de linker zijbalk onder "Chats". Klik op een gesprek om het te openen en te lezen.`,
      },
      {
        name: 'Een AI model kiezen',
        keywords: 'model,GPT,Claude,Gemini,kiezen,selecteren,verschil,provider',
        content: `# Een AI model kiezen

COCREATORS werkt met meerdere AI modellen. Elk model heeft zijn eigen sterktes. Bovenaan het chatvenster zie je welk model nu actief is. Klik erop om een ander model te kiezen.

GPT-4 is goed voor algemene vragen en teksttaken. Claude is sterk in lange documenten en gedetailleerde analyses. Gemini is snel en handig voor korte vragen. Vraag je beheerder welk model voor jou beschikbaar is.

Niet alle modellen zijn voor iedereen beschikbaar. De beheerder stelt in welke modellen jij kunt gebruiken. Zie je een model niet staan? Dan is het niet ingesteld voor jouw account.`,
      },
      {
        name: 'Documenten taggen in een chat',
        keywords: 'document,taggen,kennisbank,at-mention,context,bijvoegen,referentie',
        content: `# Documenten taggen in een chat

Je kunt documenten uit de Kennisbank meesturen in een chat. Typ het @-teken in het tekstvak en zoek op naam. Er verschijnt een lijst met beschikbare documenten. Klik op een document om het toe te voegen.

Het getagde document wordt als extra informatie meegestuurd aan de AI Assistent. De assistent kan dan vragen beantwoorden op basis van de inhoud van het document. Dit is handig als je specifieke bedrijfsinformatie wilt gebruiken in je gesprek.

Je kunt meerdere documenten tegelijk taggen. Elk document verschijnt als een label boven het tekstvak. Klik op het kruisje om een document te verwijderen.`,
      },
    ],
  },

  // ──────────────────────────────────────────────
  // 3. Projecten
  // ──────────────────────────────────────────────
  {
    folderName: 'Projecten',
    slug: 'projecten',
    docs: [
      {
        name: 'Een project aanmaken',
        keywords: 'project,aanmaken,nieuw,naam,afdeling,beschrijving,starten',
        content: `# Een project aanmaken

Met projecten organiseer je werk binnen een afdeling. Ga naar "Projecten" in de zijbalk en klik op "Nieuw project". Vul een naam en beschrijving in en kies een afdeling. Klik op "Aanmaken" om het project te starten.

Je kunt een project kleur en icoon geven zodat het makkelijk te herkennen is. Kies een kleur die past bij de afdeling of het type werk. Dit is puur voor de overzichtelijkheid.

Na het aanmaken kun je teamleden uitnodigen. Klik op het project en ga naar "Leden". Voeg de namen toe van collega's die mee mogen werken.`,
      },
      {
        name: 'Taken beheren met Kanban',
        keywords: 'kanban,taken,kolommen,slepen,status,bord,todo,bezig,klaar',
        content: `# Taken beheren met Kanban

Het Kanban-bord toont alle taken als kaartjes in kolommen. De kolommen zijn: Backlog, Te doen, Bezig, Review en Klaar. Sleep een kaartje naar een andere kolom om de status te wijzigen.

Maak een nieuwe taak door op de "+" knop te klikken in een kolom. Vul de taaknaam in en klik op opslaan. Je kunt later meer details toevoegen zoals een beschrijving, prioriteit en deadline.

Naast het Kanban-bord zijn er ook Lijst-, Tijdlijn- en Kalenderweergave. Klik op de knopjes rechtsboven in het project om van weergave te wisselen.`,
      },
      {
        name: 'Taak details en checklist',
        keywords: 'taak,detail,checklist,opmerkingen,activiteit,prioriteit,deadline',
        content: `# Taak details en checklist

Klik op een taakkaartje om het detail-paneel te openen. Hier zie je alle informatie over de taak: beschrijving, prioriteit, deadline, en wie er aan werkt. Je kunt alles hier aanpassen.

In het detail-paneel kun je een checklist toevoegen. Klik op "Checklist toevoegen" en schrijf de stappen op. Vink stappen af zodra ze klaar zijn. Zo hou je bij wat er nog gedaan moet worden.

Onderaan het paneel zie je de activiteitslog. Hier staat wie wat heeft gedaan en wanneer. Je kunt ook opmerkingen plaatsen voor collega's via het commentaarveld.`,
      },
    ],
  },

  // ──────────────────────────────────────────────
  // 4. Kennisbank
  // ──────────────────────────────────────────────
  {
    folderName: 'Kennisbank',
    slug: 'kennisbank',
    docs: [
      {
        name: 'Documenten uploaden en beheren',
        keywords: 'document,uploaden,aanmaken,map,kennisbank,opslaan,bewerken',
        content: `# Documenten uploaden en beheren

In de Kennisbank sla je bedrijfsdocumenten op. Ga naar "Kennisbank" in de zijbalk. Je ziet een bestandsboom links. Klik op "Nieuwe map" om een map aan te maken of op "Nieuw document" om direct een document te starten.

Een document schrijf je in de editor rechts. Typ je tekst, sla op met de knop "Opslaan" bovenaan. Het document wordt automatisch getagd met trefwoorden, zodat het makkelijk te vinden is.

Je kunt documenten hernoemen door er rechts op te klikken in de bestandsboom. Zo hou je de Kennisbank netjes georganiseerd.`,
      },
      {
        name: 'Documenten zoeken in de Kennisbank',
        keywords: 'zoeken,zoekbalk,trefwoord,vinden,filter,kennisbank,resultaat',
        content: `# Documenten zoeken in de Kennisbank

Bovenaan de Kennisbank staat een zoekbalk. Typ een woord of zin en COCREATORS zoekt direct door alle documenten. De resultaten worden getoond met een korte samenvatting van het document.

De zoekfunctie gebruikt slimme zoekmethoden om de meest relevante documenten bovenaan te tonen. Je hoeft niet het exacte woord te weten — vergelijkbare woorden worden ook gevonden.

Klik op een zoekresultaat om het document te openen. Je kunt het document daarna direct bewerken of taggen in een chat.`,
      },
      {
        name: 'Versiegeschiedenis bekijken',
        keywords: 'versie,geschiedenis,wijzigingen,herstellen,oud,bewerking,audit',
        content: `# Versiegeschiedenis bekijken

COCREATORS bewaart elke keer dat je een document opslaat een nieuwe versie. Zo gaat er nooit informatie verloren. Open een document en klik op "Versies" in de rechterbovenhoek.

Je ziet een lijst met alle versies, wie ze heeft aangemaakt en wanneer. Klik op een versie om de oude inhoud te zien. Als je een oude versie wilt herstellen, klik dan op "Herstellen".

De versiegeschiedenis is ook handig als je wilt bijhouden wie welke wijzigingen heeft gemaakt. Zo is er altijd een duidelijk overzicht.`,
      },
    ],
  },

  // ──────────────────────────────────────────────
  // 5. AI Agenten
  // ──────────────────────────────────────────────
  {
    folderName: 'AI Agenten',
    slug: 'ai-agenten',
    docs: [
      {
        name: 'Wat zijn AI Agenten',
        keywords: 'agent,AI,automatisering,taak,uitvoeren,specialist,assistent',
        content: `# Wat zijn AI Agenten

AI Agenten zijn slimme assistenten die zelfstandig taken kunnen uitvoeren. Elk agent heeft een specifiek werkgebied, zoals onderzoek doen, teksten schrijven, of taken plannen. Je kunt een agent vragen een taak voor je uit te voeren.

Agenten werken op de achtergrond en gebruiken informatie uit de Kennisbank. Ze kunnen documenten lezen, vragen beantwoorden en resultaten samenvatten. Je krijgt een melding zodra een agent klaar is.

Zie agenten als slimme medewerkers die altijd beschikbaar zijn. Ze worden nooit moe en kunnen snel grote hoeveelheden informatie verwerken.`,
      },
      {
        name: 'Hoe werken AI Agenten',
        keywords: 'agent,werking,kennisbank,context,instructies,model,uitvoering',
        content: `# Hoe werken AI Agenten

Elke agent heeft een eigen beschrijving en instructies. Die instructies vertellen de agent wat zijn taak is en hoe hij moet reageren. De beheerder stelt dit in. Jij als gebruiker hoeft dit niet te begrijpen.

Wanneer je een agent uitvoert, leest hij relevante documenten uit de Kennisbank. Zo heeft hij de juiste bedrijfsinformatie bij de hand. Hij gebruikt ook het AI model dat voor hem is ingesteld.

De output van een agent wordt getoond in het taakpaneel. Je kunt de uitkomst goedkeuren of afwijzen. Als je hem afwijst, kun je uitleggen wat er beter moet.`,
      },
      {
        name: 'Een agent uitvoeren',
        keywords: 'agent,uitvoeren,starten,resultaat,goedkeuren,afwijzen,taak',
        content: `# Een agent uitvoeren

Ga naar "Agenten" in de zijbalk. Je ziet een lijst van beschikbare agenten. Klik op een agent om zijn beschrijving te lezen. Klik daarna op "Uitvoeren" om hem te starten.

Je kunt een taakbeschrijving invoeren: wat moet de agent doen? Hoe specifieker, hoe beter het resultaat. Klik op "Starten" en de agent gaat aan het werk.

Het resultaat verschijnt zodra de agent klaar is. Je krijgt ook een melding. Lees het resultaat door en klik op "Goedkeuren" als je tevreden bent, of op "Afwijzen" als het beter moet.`,
      },
    ],
  },

  // ──────────────────────────────────────────────
  // 6. Beheer
  // ──────────────────────────────────────────────
  {
    folderName: 'Beheer',
    slug: 'beheer',
    docs: [
      {
        name: 'Gebruikers toevoegen en beheren',
        keywords: 'gebruiker,toevoegen,beheer,account,rol,uitnodigen,verwijderen',
        content: `# Gebruikers toevoegen en beheren

Als beheerder kun je nieuwe gebruikers aanmaken. Ga naar "Beheer" in de zijbalk en klik op "Gebruikers". Klik op "Nieuwe gebruiker". Vul de naam en het e-mailadres in en kies een wachtwoord.

Elke gebruiker heeft een rol: Admin of Gebruiker. Een Admin kan alles beheren. Een gewone Gebruiker kan chatten, projecten bekijken en de Kennisbank raadplegen. Kies de juiste rol bij het aanmaken.

Wil je een gebruiker verwijderen? Klik op de gebruiker in de lijst en klik op "Verwijderen". Let op: dit kan niet ongedaan worden gemaakt. Controleer altijd goed of je de juiste persoon verwijdert.`,
      },
      {
        name: 'Rechten en toegang instellen',
        keywords: 'rechten,toegang,toestemming,kennisbank,AI,budget,model',
        content: `# Rechten en toegang instellen

Per gebruiker kun je instellen wat hij of zij mag doen. Open een gebruikersprofiel in "Beheer > Gebruikers". Je ziet drie opties: toegang tot de Kennisbank, toegang tot AI Chat, en een AI-budget.

Zet "Kennisbank toegang" aan als de gebruiker documenten mag lezen en bewerken. Zet "AI ingeschakeld" aan als de gebruiker de AI Chat mag gebruiken. Stel een maandelijks budget in als je wilt beperken hoeveel de gebruiker mag uitgeven aan AI.

Je kunt ook instellen welke AI modellen een gebruiker mag gebruiken. Laat het veld leeg om alle modellen toe te staan.`,
      },
      {
        name: 'Bedrijfsbranding instellen',
        keywords: 'branding,logo,kleur,naam,bedrijf,huisstijl,thema,instelling',
        content: `# Bedrijfsbranding instellen

COCREATORS past zich aan jouw bedrijf aan. Ga naar "Beheer > Instellingen" en open het tabblad "Branding". Hier vul je de bedrijfsnaam in en upload je een logo.

Je kunt een primaire kleur kiezen die past bij je huisstijl. Deze kleur wordt gebruikt in knoppen en highlights door de hele applicatie. Kies een kleur die goed leesbaar is op een donkere achtergrond.

Na het opslaan is de branding direct zichtbaar. Andere gebruikers zien de nieuwe naam en het logo de volgende keer dat ze inloggen.`,
      },
    ],
  },

  // ──────────────────────────────────────────────
  // 7. Veelgestelde vragen
  // ──────────────────────────────────────────────
  {
    folderName: 'Veelgestelde vragen',
    slug: 'veelgestelde-vragen',
    docs: [
      {
        name: 'Veelgestelde vragen over COCREATORS',
        keywords: 'faq,vragen,antwoorden,help,probleem,wachtwoord,model,document,agent,kosten',
        content: `# Veelgestelde vragen over COCREATORS

**Ik ben mijn wachtwoord vergeten. Wat nu?**
Neem contact op met de beheerder. Die kan een nieuw wachtwoord voor je instellen via "Beheer > Gebruikers".

**Waarom reageert de AI Assistent traag?**
Soms duurt het even voordat een antwoord klaar is, vooral bij lange teksten of complexe vragen. Dit is normaal. Wacht even en het antwoord verschijnt vanzelf.

**Welk AI model moet ik gebruiken?**
Voor dagelijkse vragen is GPT-4o een goede keuze. Voor lange documenten of diepgaande analyses gebruik je Claude. Voor snelle korte vragen is Gemini handig. Twijfel je? Vraag het je beheerder.

**Mijn document is verdwenen. Wat moet ik doen?**
Controleer de versiegeschiedenis. Ga naar de Kennisbank, open het document en klik op "Versies". Oude versies zijn altijd beschikbaar.

**Kan ik meerdere documenten tegelijk taggen in een chat?**
Ja. Typ @ in het chatvenster en voeg meerdere documenten toe. Ze verschijnen als labels boven het tekstvak.

**Hoe maak ik een nieuwe map aan in de Kennisbank?**
Klik op "Nieuwe map" bovenaan de bestandsboom in de Kennisbank. Geef de map een naam en klik op "Aanmaken".

**Wie kan mijn chats lezen?**
Alleen jijzelf en de beheerder kunnen jouw chats zien. Andere gebruikers hebben geen toegang tot jouw gesprekken.

**Hoe voeg ik een collega toe aan een project?**
Open het project, ga naar "Leden" en klik op "Lid toevoegen". Zoek op naam en klik op toevoegen.

**Wat is een AI Agent?**
Een AI Agent is een slimme assistent die zelfstandig taken uitvoert. Zie het als een digitale medewerker die altijd beschikbaar is en snel werkt.

**Hoeveel kost het gebruik van AI in COCREATORS?**
Kosten worden bijgehouden per gebruiker en per maand. De beheerder kan een budget instellen. Je ziet je eigen gebruik in "Instellingen > Gebruik".

**Kan ik een chat exporteren?**
Ja. Open de chat en klik op "Exporteren" in het menu. Je kunt de chat opslaan als een bestand.

**Hoe deel ik een document met een collega?**
Voeg de collega toe als lid aan het project, of geef hem of haar toegang tot de Kennisbank via "Beheer > Gebruikers".

**Waarom zie ik sommige AI modellen niet?**
De beheerder bepaalt welke modellen beschikbaar zijn. Zie je een model niet? Vraag de beheerder om het in te schakelen.

**Kan ik een taak toewijzen aan een AI Agent?**
Ja. Open een taak in het Kanban-bord en klik op "Agent uitvoeren". Kies een agent en hij gaat direct aan de slag.

**Hoe werkt de website-scraper?**
De beheerder kan een website-adres invoeren en COCREATORS haalt automatisch de inhoud op. Die informatie wordt opgeslagen in de Kennisbank.

**Wat gebeurt er als ik een document verwijder?**
Het document wordt verwijderd uit de Kennisbank. Dit kan niet ongedaan worden gemaakt. Zorg dat je zeker weet dat je het wilt verwijderen.

**Kan ik COCREATORS gebruiken op mijn telefoon?**
COCREATORS werkt in de browser van je telefoon. De interface past zich aan op kleinere schermen.

**Hoe zet ik meldingen aan?**
Meldingen worden automatisch getoond via het belpictogram rechtsboven. Je ziet een rood getal als er nieuwe meldingen zijn.

**Wat is het verschil tussen Admin en Gebruiker?**
Een Admin kan alles instellen en beheren. Een Gebruiker kan werken met chat, projecten en de Kennisbank, maar kan geen instellingen wijzigen of andere gebruikers beheren.

**Hoe log ik uit?**
Klik op je naam rechtsboven en kies "Uitloggen". Je wordt teruggestuurd naar de inlogpagina.`,
      },
    ],
  },
];

async function main() {
  console.log('Seeding COCREATORS platform documentation...\n');

  // Create root folder
  const rootPath = '/Platform Documentatie';
  let rootFolder = await prisma.knowledgeFile.findFirst({
    where: { path: rootPath, type: 'FOLDER' },
  });

  if (!rootFolder) {
    rootFolder = await prisma.knowledgeFile.create({
      data: {
        name: 'Platform Documentatie',
        path: rootPath,
        type: 'FOLDER',
        category: 'platform-docs',
        language: 'nl',
        keywords: 'platform,documentatie,handleiding,cocreators',
        tags: 'platform-docs,handleiding',
      },
    });
    console.log(`Created root folder: ${rootFolder.name}`);
  } else {
    console.log(`Root folder already exists: ${rootFolder.name}`);
  }

  let totalCreated = 0;
  let totalSkipped = 0;

  for (const category of PLATFORM_DOCS) {
    const folderPath = `${rootPath}/${category.folderName}`;

    // Create or find category folder
    let categoryFolder = await prisma.knowledgeFile.findFirst({
      where: { path: folderPath, type: 'FOLDER' },
    });

    if (!categoryFolder) {
      categoryFolder = await prisma.knowledgeFile.create({
        data: {
          name: category.folderName,
          path: folderPath,
          type: 'FOLDER',
          parentId: rootFolder.id,
          category: 'platform-docs',
          language: 'nl',
          keywords: category.slug,
          tags: `platform-docs,${category.slug}`,
        },
      });
      console.log(`  Created folder: ${category.folderName}`);
    } else {
      console.log(`  Folder exists: ${category.folderName}`);
    }

    // Create documents in this folder
    for (const doc of category.docs) {
      const docPath = `${folderPath}/${doc.name}`;

      const existing = await prisma.knowledgeFile.findFirst({
        where: { path: docPath, type: 'FILE' },
      });

      if (existing) {
        console.log(`    Skipped (exists): ${doc.name}`);
        totalSkipped++;
        continue;
      }

      const wordCount = doc.content.split(/\s+/).filter(Boolean).length;
      const abstractMatch = doc.content.match(/^#[^\n]*\n+([^\n]{20,})/);
      const abstract = abstractMatch
        ? `${doc.name}: ${abstractMatch[1].slice(0, 250)}`
        : doc.name;

      await prisma.knowledgeFile.create({
        data: {
          name: doc.name,
          path: docPath,
          type: 'FILE',
          parentId: categoryFolder.id,
          content: doc.content,
          category: 'platform-docs',
          language: 'nl',
          keywords: doc.keywords,
          tags: `platform-docs,${category.slug}`,
          abstract: abstract.slice(0, 300),
          wordCount,
        },
      });

      console.log(`    Created: ${doc.name}`);
      totalCreated++;
    }
  }

  console.log(`\nDone! Created ${totalCreated} documents, skipped ${totalSkipped} (already existed).`);
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
