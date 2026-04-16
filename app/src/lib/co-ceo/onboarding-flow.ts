/**
 * Co-CEO Onboarding Flow — step-by-step wizard driven by Alex/Linn.
 *
 * Each step has a message from the Co-CEO, an optional spotlight target,
 * and an optional navigation action. Steps advance when the user clicks
 * "Volgende" or when they navigate to the target page.
 */

export interface OnboardingStep {
  id: string;
  message: string;
  /** Spotlight a sidebar nav item or other element */
  spotlightSelector?: string;
  /** Navigate to this page when the user clicks "Volgende" */
  navigateTo?: string;
  /** Which page this step is about (used for auto-advance detection) */
  targetPage?: string;
}

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'welcome',
    message: 'Welkom! Ik ben je AI Co-Founder. Samen gaan we je werkruimte inrichten. Ik leid je even rond — het duurt maar een minuutje.',
  },
  {
    id: 'team',
    message: 'Dit is je AI team — 12 specialisten die elk hun eigen expertise hebben. Van sales tot support, van marketing tot automatisering. Klik op een teamlid om ze beter te leren kennen.',
    spotlightSelector: '[data-app="agents"]',
    navigateTo: '/agents',
    targetPage: '/agents',
  },
  {
    id: 'knowledge',
    message: 'De kennisbank is het geheugen van je bedrijf. Upload hier je documenten, handleidingen en procedures. Je hele team raadpleegt deze automatisch bij elke vraag.',
    spotlightSelector: '[data-app="knowledge"]',
    navigateTo: '/knowledge',
    targetPage: '/knowledge',
  },
  {
    id: 'chat',
    message: 'Hier praat je met je team. Gebruik @naam om iemand specifiek aan te spreken, of stel een vraag aan iedereen tegelijk. Probeer het — typ iets in de chat.',
    spotlightSelector: '[data-app="chat"]',
    navigateTo: '/chat',
    targetPage: '/chat',
  },
  {
    id: 'projects',
    message: 'Projecten zijn waar het werk samenkomt. Elk project heeft een kanban board, een team, documenten en uren registratie. Maak je eerste project aan wanneer je klaar bent.',
    spotlightSelector: '[data-app="projects"]',
    navigateTo: '/projects',
    targetPage: '/projects',
  },
  {
    id: 'complete',
    message: 'Je werkruimte is klaar! Ik ben altijd hier als je me nodig hebt — klik op mijn icoon rechtsbovenin. Stel me een vraag, geef me een opdracht, of vraag om een rondleiding op elke pagina.',
  },
];

const ONBOARDING_KEY = 'cocreators-onboarding';

export interface OnboardingState {
  completed: boolean;
  currentStepIndex: number;
  stepsCompleted: string[];
}

export function loadOnboardingState(): OnboardingState {
  if (typeof window === 'undefined') {
    return { completed: false, currentStepIndex: 0, stepsCompleted: [] };
  }
  try {
    const raw = localStorage.getItem(ONBOARDING_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { completed: false, currentStepIndex: 0, stepsCompleted: [] };
}

export function saveOnboardingState(state: OnboardingState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ONBOARDING_KEY, JSON.stringify(state));
  } catch {}
}

export function markOnboardingComplete(): void {
  saveOnboardingState({ completed: true, currentStepIndex: ONBOARDING_STEPS.length, stepsCompleted: ONBOARDING_STEPS.map((s) => s.id) });
}
