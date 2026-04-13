/**
 * Co-CEO Slash Commands — power user shortcuts in the overlay chat.
 *
 * When the user types /command in the chat input, it's intercepted
 * and translated to a pre-formatted message that Alex processes.
 */

interface ParsedCommand {
  isCommand: boolean;
  /** The message to send to Alex (transformed from the slash command) */
  message: string;
}

const COMMANDS: Record<string, { help: string; transform: (args: string) => string }> = {
  '/status': {
    help: 'Toon workspace overzicht',
    transform: () => 'Geef me een kort overzicht van de huidige status van mijn workspace: agents, taken, projecten, CRM.',
  },
  '/taak': {
    help: 'Maak een taak — /taak [titel]',
    transform: (args) => `Maak een nieuwe taak aan met de titel: "${args}"`,
  },
  '/agent': {
    help: 'Dispatch agent — /agent [naam] [opdracht]',
    transform: (args) => {
      const parts = args.split(' ');
      const name = parts[0] || '';
      const task = parts.slice(1).join(' ') || '';
      return `Geef ${name} de volgende opdracht: ${task}`;
    },
  },
  '/zoek': {
    help: 'Doorzoek kennisbank — /zoek [query]',
    transform: (args) => `Zoek in de kennisbank naar: ${args}`,
  },
  '/project': {
    help: 'Open project — /project [naam]',
    transform: (args) => `Navigeer me naar het project: ${args}`,
  },
  '/lead': {
    help: 'Open CRM lead — /lead [naam]',
    transform: (args) => `Navigeer me naar de CRM lead: ${args}`,
  },
  '/help': {
    help: 'Toon beschikbare commands',
    transform: () => 'Welke slash commands kan ik gebruiken?',
  },
};

export function parseSlashCommand(input: string): ParsedCommand {
  const trimmed = input.trim();

  if (!trimmed.startsWith('/')) {
    return { isCommand: false, message: trimmed };
  }

  // Special case: /help returns the help text directly
  if (trimmed === '/help') {
    const helpLines = Object.entries(COMMANDS)
      .map(([cmd, { help }]) => `${cmd} — ${help}`)
      .join('\n');
    return { isCommand: true, message: `Beschikbare commands:\n${helpLines}` };
  }

  // Parse command + args
  const spaceIdx = trimmed.indexOf(' ');
  const cmd = spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx);
  const args = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();

  const handler = COMMANDS[cmd];
  if (!handler) {
    return { isCommand: false, message: trimmed };
  }

  return { isCommand: true, message: handler.transform(args) };
}

export function isHelpCommand(input: string): boolean {
  return input.trim() === '/help';
}

export function getHelpText(): string {
  return Object.entries(COMMANDS)
    .map(([cmd, { help }]) => `**${cmd}** — ${help}`)
    .join('\n');
}
