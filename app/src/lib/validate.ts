/**
 * Shared Zod validation helper for API routes.
 * Returns a NextResponse with a 400 error on validation failure,
 * or the parsed data on success.
 */
import { NextResponse } from 'next/server';
import { z, ZodSchema } from 'zod';

export { z };

export function parseBody<T>(
  schema: ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; response: NextResponse } {
  const result = schema.safeParse(data);
  if (!result.success) {
    const message = result.error.errors
      .map(e => `${e.path.join('.')}: ${e.message}`)
      .join(', ');
    return {
      success: false,
      response: NextResponse.json(
        { error: `Ongeldige invoer: ${message}` },
        { status: 400 }
      ),
    };
  }
  return { success: true, data: result.data };
}

/* ---------- Shared field schemas ---------- */
export const nonEmptyString = z.string().trim().min(1, 'Mag niet leeg zijn');
export const optionalString = z.string().trim().optional();
export const positiveInt = z.number().int().positive();

/* ---------- Agent schemas ---------- */
export const AgentCreateSchema = z.object({
  name: nonEmptyString.max(100),
  systemPrompt: nonEmptyString.max(10000),
  description: optionalString.or(z.null()).optional(),
  model: optionalString,
  parentId: optionalString.or(z.null()).optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(1).max(128000).optional(),
  tools: optionalString.or(z.null()).optional(),
});

export const AgentUpdateSchema = z.object({
  name: nonEmptyString.max(100).optional(),
  description: optionalString.or(z.null()).optional(),
  systemPrompt: nonEmptyString.max(10000).optional(),
  model: optionalString.optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(1).max(128000).optional(),
  tools: optionalString.or(z.null()).optional(),
  status: z.enum(['IDLE', 'RUNNING', 'ERROR']).optional(),
}).refine(data => Object.keys(data).length > 0, 'Geen velden om te updaten');

/* ---------- Kanban schemas ---------- */
export const KanbanTaskCreateSchema = z.object({
  columnId: nonEmptyString,
  title: nonEmptyString.max(255),
  description: optionalString.or(z.null()).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  labels: optionalString.optional(),
  assigneeId: optionalString.or(z.null()).optional(),
  agentId: optionalString.or(z.null()).optional(),
  dueDate: z.string().datetime({ offset: true }).optional().or(z.null()),
  startDate: z.string().datetime({ offset: true }).optional().or(z.null()),
  estimatedHours: z.number().min(0).optional().or(z.null()),
});

export const KanbanTaskUpdateSchema = z.object({
  id: nonEmptyString,
  columnId: optionalString.optional(),
  order: z.number().int().min(0).optional(),
  title: nonEmptyString.max(255).optional(),
  description: optionalString.or(z.null()).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  labels: optionalString.optional(),
  assigneeId: optionalString.or(z.null()).optional(),
  agentId: optionalString.or(z.null()).optional(),
  dueDate: z.string().datetime({ offset: true }).optional().or(z.null()),
  startDate: z.string().datetime({ offset: true }).optional().or(z.null()),
  estimatedHours: z.number().min(0).optional().or(z.null()),
});

/* ---------- Knowledge schemas ---------- */
export const KnowledgeFileCreateSchema = z.object({
  name: nonEmptyString.max(255),
  type: z.enum(['FILE', 'FOLDER']),
  parentId: optionalString.or(z.null()).optional(),
});

export const KnowledgeFileUpdateSchema = z.object({
  name: nonEmptyString.max(255).optional(),
  parentId: optionalString.or(z.null()).optional(),
  tags: optionalString.optional(),
  content: optionalString.or(z.null()).optional(),
});

/* ---------- Chat schemas ---------- */
export const ChatCreateSchema = z.object({
  title: z.string().trim().max(255).optional(),
  modelId: optionalString.optional(),
});

export const ChatStreamSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant', 'system']),
    content: z.string().max(100000),
  })).min(1),
  model: optionalString.optional(),
  documentIds: z.array(z.string()).optional(),
});

/* ---------- Support Chat schema ---------- */
export const SupportChatSchema = z.object({
  question: nonEmptyString.max(2000),
});
