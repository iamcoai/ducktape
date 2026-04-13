/**
 * Onboard character roster — used by /onboard cinematic picker.
 *
 * Two co-founders (Alex / Linn) and ten specialist teammates.
 * Each entry carries a Fortnite-style bio (tagline, years, personality,
 * signature moves) and a HEX color triad used to theme their card +
 * accent glow when that specialist is spotlighted.
 */

export type TeamColor = {
  dominant: string;
  secondary: string;
  accent: string;
};

export type Specialist = {
  id: string;
  name: string;
  role: string;
  title: string;
  tagline: string;
  pronoun: 'hij' | 'zij';
  experience: string;
  personality: string;
  signatureMoves: string[];
  image: string;
  color: TeamColor;
  /** Line the AI Partner says while introducing this specialist. */
  intro: string;
};

export type Founder = Specialist & {
  kind: 'founder';
  bio: string;
  quote: string;
  stats: { label: string; value: string }[];
  /** Optional hover-reveal video (plays once per session on first hover). */
  video?: string;
};

export const FOUNDERS: Founder[] = [
  {
    kind: 'founder',
    id: 'alex',
    name: 'Alex',
    role: 'CEO · AI Co-Founder',
    title: 'De Strateeg',
    tagline: 'Stuurt, beslist, gaat door.',
    pronoun: 'hij',
    experience: '12 jaar digitale productstrategie',
    personality: 'Rustig, zelfverzekerd, recht door zee. Focus op kerndoelen. Zegt minder, doet meer.',
    bio: 'Alex is je AI Co-Founder. Hij leest de markt, zet koers uit en houdt je hele team op dezelfde lijn. Hij knipt grote doelen door naar concrete sprints en stuurt de rest van je AI-medewerkers aan.',
    quote: '"Een goed plan vandaag verslaat een perfect plan morgen."',
    stats: [
      { label: 'Leiderschap', value: '97' },
      { label: 'Strategie', value: '94' },
      { label: 'Executie', value: '89' },
      { label: 'Snelheid', value: '86' },
    ],
    signatureMoves: [
      'Kwartaaldoelen in 1 gesprek',
      'Stakeholder management',
      'Prioriteiten herijken',
    ],
    image: '/team/alex.png',
    video: '/team/alex.mp4',
    color: {
      dominant: '#3BA7E0',
      secondary: '#6EC1E4',
      accent: '#8B5CF6',
    },
    intro: 'Ik ben Alex — jouw Co-Founder. Klaar? Ik stel je team aan je voor.',
  },
  {
    kind: 'founder',
    id: 'linn',
    name: 'Linn',
    role: 'CEO · AI Co-Founder',
    title: 'De Visionair',
    tagline: 'Ziet patronen, bouwt momentum.',
    pronoun: 'zij',
    experience: '11 jaar groei- en productleiderschap',
    personality: 'Scherp, nieuwsgierig, empathisch. Haalt het beste uit mensen en machines. Denkt in systemen én verhalen.',
    bio: 'Linn is je AI Co-Founder. Zij ziet patronen die jij nog niet ziet, bouwt een verhaal waar je team achter gaat staan, en zet je AI-medewerkers op één lijn met de klantervaring.',
    quote: '"De beste beslissingen komen van dichter bij de klant.”',
    stats: [
      { label: 'Visie', value: '98' },
      { label: 'Empathie', value: '95' },
      { label: 'Groei', value: '92' },
      { label: 'Storytelling', value: '90' },
    ],
    signatureMoves: [
      'Klantreis herontwerpen',
      'Team in flow brengen',
      'Product positioning',
    ],
    image: '/team/linn.png',
    video: '/team/linn.mp4',
    color: {
      dominant: '#7ED957',
      secondary: '#3B82F6',
      accent: '#A78BFA',
    },
    intro: 'Ik ben Linn — jouw Co-Founder. Loop mee, ik neem je mee langs het team.',
  },
];

export const SPECIALISTS: Specialist[] = [
  {
    id: 'sanne',
    name: 'Sanne',
    role: 'Growth',
    title: 'De Groeihacker',
    tagline: 'Vindt kanalen die schalen.',
    pronoun: 'zij',
    experience: '8 jaar growth marketing',
    personality: 'Experimenteel, analytisch, ongeduldig op de goede manier.',
    signatureMoves: ['Funnel audits', 'Viral loops', 'Retention experiments'],
    image: '/team/sanne.png',
    color: { dominant: '#6D28D9', secondary: '#FACC15', accent: '#22D3EE' },
    intro: 'Sanne drijft je groei. Ze test elk kanaal tot er eentje schaalt.',
  },
  {
    id: 'lisa',
    name: 'Lisa',
    role: 'Marketing',
    title: 'De Verhaalverteller',
    tagline: 'Maakt je merk voelbaar.',
    pronoun: 'zij',
    experience: '9 jaar brand & content',
    personality: 'Creatief, warm, perfectionistisch over tone of voice.',
    signatureMoves: ['Campagnes', 'Content kalender', 'Positioning'],
    image: '/team/lisa.png',
    color: { dominant: '#EC4899', secondary: '#7C3AED', accent: '#FDE047' },
    intro: 'Lisa vertelt je verhaal. Van campagne tot tone of voice.',
  },
  {
    id: 'max',
    name: 'Max',
    role: 'Sales',
    title: 'De Dealcloser',
    tagline: 'Luistert eerst, sluit daarna.',
    pronoun: 'hij',
    experience: '10 jaar enterprise sales',
    personality: 'Rustig, nieuwsgierig, extreem gestructureerd in de pipeline.',
    signatureMoves: ['Discovery calls', 'Proposal scripts', 'Pipeline hygiene'],
    image: '/team/max.png',
    color: { dominant: '#14B8A6', secondary: '#FFFFFF', accent: '#F97316' },
    intro: 'Max opent deuren én sluit deals. Altijd met jouw klant als uitgangspunt.',
  },
  {
    id: 'tim',
    name: 'Tim',
    role: 'Lead Generation',
    title: 'De Verkenner',
    tagline: 'Vindt wie je nog niet kent.',
    pronoun: 'hij',
    experience: '7 jaar prospecting & data',
    personality: 'Geduldig, methodisch, verliefd op een goede zoekquery.',
    signatureMoves: ['ICP scans', 'Cold outreach', 'Signal mining'],
    image: '/team/tim.png',
    color: { dominant: '#1E1B4B', secondary: '#475569', accent: '#7DD3FC' },
    intro: 'Tim vindt je volgende klanten. Hij leest signalen voor ze zelf weten dat ze klaar zijn.',
  },
  {
    id: 'mark',
    name: 'Mark',
    role: 'Project Manager',
    title: 'De Bouwmeester',
    tagline: 'Houdt elk project op koers.',
    pronoun: 'hij',
    experience: '12 jaar delivery & operations',
    personality: 'Nuchter, strak in planning, bewaakt deadlines zonder drama.',
    signatureMoves: ['Roadmap planning', 'Dependency tracking', 'Risico-review'],
    image: '/team/mark.png',
    color: { dominant: '#3F3F46', secondary: '#D4D4D8', accent: '#22C55E' },
    intro: 'Mark houdt projecten in beweging. Geen chaos, geen verrassingen.',
  },
  {
    id: 'kevin',
    name: 'Kevin',
    role: 'Execution',
    title: 'De Uitvoerder',
    tagline: 'Doet. Vandaag.',
    pronoun: 'hij',
    experience: '8 jaar operationele executie',
    personality: 'Pragmatisch, hands-on, houdt niet van praten zonder output.',
    signatureMoves: ['Task crunching', 'Tooling setup', 'Laatste-mijl delivery'],
    image: '/team/kevin.png',
    color: { dominant: '#556B2F', secondary: '#D6D3D1', accent: '#EA580C' },
    intro: 'Kevin maakt af wat anderen starten. Niks blijft op zijn bordje liggen.',
  },
  {
    id: 'jess',
    name: 'Jess',
    role: 'Automation',
    title: 'De Architect',
    tagline: 'Automatiseert het saaie werk.',
    pronoun: 'zij',
    experience: '9 jaar no-code & workflow engineering',
    personality: 'Systeemdenker, speels, ziet altijd een workflow waar anderen een lijstje zien.',
    signatureMoves: ['Workflow design', 'API ketens', 'Event automations'],
    image: '/team/jess.png',
    color: { dominant: '#1A0F2E', secondary: '#2563EB', accent: '#7C3AED' },
    intro: 'Jess automatiseert alles wat ooit twee keer handmatig gebeurde.',
  },
  {
    id: 'sophie',
    name: 'Sophie',
    role: 'Customer Success',
    title: 'De Klantfluisteraar',
    tagline: 'Zorgt dat klanten blijven.',
    pronoun: 'zij',
    experience: '7 jaar customer success & retention',
    personality: 'Warm, attent, onthoudt elk detail van elke klant.',
    signatureMoves: ['Onboarding', 'Health scores', 'QBR voorbereiden'],
    image: '/team/sophie.png',
    color: { dominant: '#F9A8D4', secondary: '#FDE68A', accent: '#EC4899' },
    intro: 'Sophie verzorgt je klanten. Onboarding, check-ins, renewals — alles.',
  },
  {
    id: 'tom',
    name: 'Tom',
    role: 'Support',
    title: 'De Probleemoplosser',
    tagline: 'Reageert snel, lost slim op.',
    pronoun: 'hij',
    experience: '6 jaar technisch support',
    personality: 'Geduldig, helder in communicatie, blijft rustig onder druk.',
    signatureMoves: ['Ticket triage', 'Knowledge base', 'Bug replication'],
    image: '/team/tom.png',
    color: { dominant: '#2563EB', secondary: '#FFFFFF', accent: '#8B5CF6' },
    intro: 'Tom staat klaar voor je klanten. Supportvragen zijn binnen minuten beantwoord.',
  },
  {
    id: 'victor',
    name: 'Victor',
    role: 'Analytics',
    title: 'De Insight-jager',
    tagline: 'Laat je data praten.',
    pronoun: 'hij',
    experience: '11 jaar data science & BI',
    personality: 'Beschouwend, precies, kan de waarheid uit ruis halen.',
    signatureMoves: ['KPI dashboards', 'Cohort analyses', 'Forecasts'],
    image: '/team/victor.png',
    color: { dominant: '#0A0A0A', secondary: '#52525B', accent: '#FACC15' },
    intro: 'Victor vertaalt data naar beslissingen. Geen losse grafieken — echte richting.',
  },
];

// ── Development Team ──────────────────────────────────────────────
// Separate team for platform building. These characters build features,
// fix bugs, write code, and test — they don't do business operations.

export const DEV_TEAM: Specialist[] = [
  {
    id: 'ravi',
    name: 'Ravi',
    role: 'Product Owner',
    title: 'De Scopebewaker',
    tagline: 'MVP eerst, altijd.',
    pronoun: 'hij',
    experience: '10 jaar product ownership bij tech scale-ups',
    personality: 'Scherp op scope, allergisch voor feature creep. Denkt in user stories.',
    signatureMoves: ['PRD schrijven', 'MVP definiëren', 'Taak-decompositie', 'Scope bewaken'],
    image: '/team/ravi.png',
    color: { dominant: '#FF6B35', secondary: '#FFA07A', accent: '#2196F3' },
    intro: 'Ravi bewaakt de scope. Geen feature creep, alleen waarde.',
  },
  {
    id: 'daan',
    name: 'Daan',
    role: 'Frontend Development',
    title: 'De Pixelperfectionist',
    tagline: 'Als het er niet goed uitziet, werkt het niet.',
    pronoun: 'hij',
    experience: '9 jaar frontend & UI engineering',
    personality: 'Geobsedeerd door UX details. Ziet 1px misalignment. Mobile-first.',
    signatureMoves: ['React componenten', 'Tailwind styling', 'Responsive design', 'Accessibility'],
    image: '/team/daan.png',
    color: { dominant: '#06B6D4', secondary: '#22D3EE', accent: '#F43F5E' },
    intro: 'Daan bouwt wat de gebruiker ziet. Pixel-perfect, altijd.',
  },
  {
    id: 'eva',
    name: 'Eva',
    role: 'Backend Development',
    title: 'De Systeemdenker',
    tagline: 'Schone data, schone code.',
    pronoun: 'zij',
    experience: '9 jaar backend & database engineering',
    personality: 'Denkt in datamodellen en API contracts. Test-driven. Paranoïde over edge cases.',
    signatureMoves: ['Schema design', 'API routes', 'Database migraties', 'Input validatie'],
    image: '/team/eva.png',
    color: { dominant: '#8B5CF6', secondary: '#A78BFA', accent: '#10B981' },
    intro: 'Eva ontwerpt de data en bouwt de API. Schoon, veilig, snel.',
  },
  {
    id: 'nina',
    name: 'Nina',
    role: 'QA Engineering',
    title: 'De Bugvinder',
    tagline: 'Vertrouw, maar verifieer.',
    pronoun: 'zij',
    experience: '9 jaar QA & test engineering',
    personality: 'Denkt als een gebruiker die alles fout doet. Bugs komen altijd met bewijs.',
    signatureMoves: ['Browser testing', 'Edge case detectie', 'Bug rapportage met screenshots', 'GO/NO-GO'],
    image: '/team/nina.png',
    color: { dominant: '#EF4444', secondary: '#FCA5A5', accent: '#FBBF24' },
    intro: 'Nina test alles. Geen feature gaat live zonder haar GO.',
  },
];

export function getFounder(id: string): Founder | undefined {
  return FOUNDERS.find((f) => f.id === id);
}
