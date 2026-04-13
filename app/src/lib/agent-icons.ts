import {
  Bot,
  Brain,
  Code,
  Cpu,
  Database,
  Flame,
  Lightbulb,
  MessageSquare,
  Mic,
  Monitor,
  Rocket,
  Shield,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react';

export const AGENT_ICONS = {
  bot: Bot,
  brain: Brain,
  code: Code,
  cpu: Cpu,
  database: Database,
  flame: Flame,
  lightbulb: Lightbulb,
  message: MessageSquare,
  mic: Mic,
  monitor: Monitor,
  rocket: Rocket,
  shield: Shield,
  sparkles: Sparkles,
  terminal: Terminal,
  wrench: Wrench,
} as const;

export type AgentIconName = keyof typeof AGENT_ICONS;

export const AGENT_ICON_NAMES = Object.keys(AGENT_ICONS) as AgentIconName[];

export function getAgentIcon(name: string | null | undefined) {
  if (!name) return AGENT_ICONS.bot;
  return AGENT_ICONS[name as AgentIconName] ?? AGENT_ICONS.bot;
}
