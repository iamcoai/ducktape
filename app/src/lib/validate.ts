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
  role: optionalString.or(z.null()).optional(),
  title: optionalString.or(z.null()).optional(),
  icon: optionalString.or(z.null()).optional(),
  capabilities: optionalString.or(z.null()).optional(),
  reportsTo: optionalString.or(z.null()).optional(),
  adapterType: optionalString.or(z.null()).optional(),
  adapterConfig: z.union([z.record(z.string(), z.unknown()), z.null()]).optional(),
  heartbeatEnabled: z.boolean().optional(),
  pauseReason: optionalString.or(z.null()).optional(),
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
  role: optionalString.or(z.null()).optional(),
  title: optionalString.or(z.null()).optional(),
  icon: optionalString.or(z.null()).optional(),
  capabilities: optionalString.or(z.null()).optional(),
  reportsTo: optionalString.or(z.null()).optional(),
  adapterType: optionalString.or(z.null()).optional(),
  adapterConfig: z.union([z.record(z.string(), z.unknown()), z.null()]).optional(),
  heartbeatEnabled: z.boolean().optional(),
  pauseReason: optionalString.or(z.null()).optional(),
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
  milestoneId: optionalString.or(z.null()).optional(),
  dependencies: optionalString.or(z.null()).optional(),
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
  milestoneId: optionalString.or(z.null()).optional(),
  dependencies: optionalString.or(z.null()).optional(),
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

/* ---------- Invoice schemas ---------- */
export const InvoiceLineSchema = z.object({
  description: nonEmptyString.max(500),
  quantity: z.number().min(0.01),
  unitPrice: z.number().min(0),
  taxPercent: z.number().min(0).max(100).optional(),
});

export const InvoiceCreateSchema = z.object({
  type: z.enum(['invoice', 'bill', 'credit_note']).optional(),
  customerName: nonEmptyString.max(255),
  customerEmail: z.string().email().optional().or(z.literal('')).or(z.null()),
  customerAddress: optionalString.or(z.null()).optional(),
  date: z.string().optional(),
  dueDate: z.string().optional().or(z.null()),
  currency: z.string().max(3).optional(),
  notes: optionalString.or(z.null()).optional(),
  contactId: optionalString.or(z.null()).optional(),
  projectId: optionalString.or(z.null()).optional(),
  lines: z.array(InvoiceLineSchema).min(1, 'Minimaal 1 factuurregel vereist'),
});

export const InvoiceUpdateSchema = z.object({
  customerName: nonEmptyString.max(255).optional(),
  customerEmail: z.string().email().optional().or(z.literal('')).or(z.null()),
  customerAddress: optionalString.or(z.null()).optional(),
  dueDate: z.string().optional().or(z.null()),
  currency: z.string().max(3).optional(),
  notes: optionalString.or(z.null()).optional(),
  contactId: optionalString.or(z.null()).optional(),
  projectId: optionalString.or(z.null()).optional(),
  status: z.enum(['draft', 'posted', 'paid', 'cancelled']).optional(),
  lines: z.array(InvoiceLineSchema).min(1).optional(),
});

export const PaymentCreateSchema = z.object({
  amount: z.number().min(0.01),
  method: z.enum(['bank', 'cash', 'online']).optional(),
  reference: optionalString.or(z.null()).optional(),
  date: z.string().optional(),
});

/* ---------- Sales Order schemas ---------- */
export const SaleOrderLineSchema = z.object({
  productName: nonEmptyString.max(255),
  description: optionalString.or(z.null()).optional(),
  quantity: z.number().min(0.01),
  unitPrice: z.number().min(0),
  taxPercent: z.number().min(0).max(100).optional(),
  discount: z.number().min(0).max(100).optional(),
});

export const SaleOrderCreateSchema = z.object({
  customerName: nonEmptyString.max(255),
  customerEmail: z.string().email().optional().or(z.literal('')).or(z.null()),
  customerAddress: optionalString.or(z.null()).optional(),
  dateOrder: z.string().optional(),
  validityDate: z.string().optional().or(z.null()),
  paymentTerms: optionalString.or(z.null()).optional(),
  currency: z.string().max(3).optional(),
  notes: optionalString.or(z.null()).optional(),
  clientOrderRef: optionalString.or(z.null()).optional(),
  contactId: optionalString.or(z.null()).optional(),
  projectId: optionalString.or(z.null()).optional(),
  lines: z.array(SaleOrderLineSchema).min(1, 'Minimaal 1 orderregel vereist'),
});

export const SaleOrderUpdateSchema = z.object({
  customerName: nonEmptyString.max(255).optional(),
  customerEmail: z.string().email().optional().or(z.literal('')).or(z.null()),
  customerAddress: optionalString.or(z.null()).optional(),
  validityDate: z.string().optional().or(z.null()),
  paymentTerms: optionalString.or(z.null()).optional(),
  currency: z.string().max(3).optional(),
  notes: optionalString.or(z.null()).optional(),
  clientOrderRef: optionalString.or(z.null()).optional(),
  contactId: optionalString.or(z.null()).optional(),
  projectId: optionalString.or(z.null()).optional(),
  status: z.enum(['draft', 'sent', 'confirmed', 'cancelled', 'done']).optional(),
  lines: z.array(SaleOrderLineSchema).min(1).optional(),
});

/* ---------- Email Marketing schemas ---------- */
export const EmailCampaignCreateSchema = z.object({
  name: nonEmptyString.max(255),
  subject: nonEmptyString.max(500),
  bodyHtml: z.string().optional(),
  contactListId: optionalString.or(z.null()).optional(),
  replyTo: z.string().email().optional().or(z.literal('')).or(z.null()),
  senderName: optionalString.or(z.null()).optional(),
  scheduledDate: z.string().optional().or(z.null()),
});

export const EmailCampaignUpdateSchema = z.object({
  name: nonEmptyString.max(255).optional(),
  subject: nonEmptyString.max(500).optional(),
  bodyHtml: z.string().optional(),
  contactListId: optionalString.or(z.null()).optional(),
  replyTo: z.string().email().optional().or(z.literal('')).or(z.null()),
  senderName: optionalString.or(z.null()).optional(),
  scheduledDate: z.string().optional().or(z.null()),
  status: z.enum(['draft', 'sending', 'sent', 'cancelled']).optional(),
});

export const ContactListCreateSchema = z.object({
  name: nonEmptyString.max(255),
  description: optionalString.or(z.null()).optional(),
});

export const EmailContactCreateSchema = z.object({
  email: z.string().email('Ongeldig e-mailadres'),
  name: optionalString.or(z.null()).optional(),
  listId: nonEmptyString,
});

/* ---------- Employee schemas ---------- */
export const EmployeeCreateSchema = z.object({
  name: nonEmptyString.max(100),
  email: z.string().email().optional().or(z.literal('')).or(z.null()),
  phone: optionalString.or(z.null()).optional(),
  jobTitle: optionalString.or(z.null()).optional(),
  departmentId: optionalString.or(z.null()).optional(),
  managerId: optionalString.or(z.null()).optional(),
  jobPositionId: optionalString.or(z.null()).optional(),
  userId: optionalString.or(z.null()).optional(),
  startDate: z.string().optional().or(z.null()),
  address: optionalString.or(z.null()).optional(),
  emergencyContact: optionalString.or(z.null()).optional(),
  emergencyPhone: optionalString.or(z.null()).optional(),
  notes: optionalString.or(z.null()).optional(),
  status: z.enum(['active', 'archived']).optional(),
  avatar: optionalString.or(z.null()).optional(),
});

export const EmployeeUpdateSchema = z.object({
  name: nonEmptyString.max(100).optional(),
  email: z.string().email().optional().or(z.literal('')).or(z.null()),
  phone: optionalString.or(z.null()).optional(),
  jobTitle: optionalString.or(z.null()).optional(),
  departmentId: optionalString.or(z.null()).optional(),
  managerId: optionalString.or(z.null()).optional(),
  jobPositionId: optionalString.or(z.null()).optional(),
  userId: optionalString.or(z.null()).optional(),
  startDate: z.string().optional().or(z.null()),
  address: optionalString.or(z.null()).optional(),
  emergencyContact: optionalString.or(z.null()).optional(),
  emergencyPhone: optionalString.or(z.null()).optional(),
  notes: optionalString.or(z.null()).optional(),
  status: z.enum(['active', 'archived']).optional(),
  avatar: optionalString.or(z.null()).optional(),
  skills: z.array(z.object({
    name: nonEmptyString.max(100),
    level: z.enum(['beginner', 'intermediate', 'expert']).optional(),
  })).optional(),
}).refine(data => Object.keys(data).length > 0, 'Geen velden om te updaten');

/* ---------- JobPosition schemas ---------- */
export const JobPositionCreateSchema = z.object({
  title: nonEmptyString.max(100),
  departmentId: optionalString.or(z.null()).optional(),
  description: optionalString.or(z.null()).optional(),
  requirements: optionalString.or(z.null()).optional(),
  status: z.enum(['open', 'filled', 'closed']).optional(),
});

export const JobPositionUpdateSchema = z.object({
  title: nonEmptyString.max(100).optional(),
  departmentId: optionalString.or(z.null()).optional(),
  description: optionalString.or(z.null()).optional(),
  requirements: optionalString.or(z.null()).optional(),
  status: z.enum(['open', 'filled', 'closed']).optional(),
}).refine(data => Object.keys(data).length > 0, 'Geen velden om te updaten');

/* ---------- Calendar schemas ---------- */

const CalendarAttendeeInputSchema = z.object({
  email: z.string().email('Ongeldig e-mailadres'),
  name: optionalString.or(z.null()).optional(),
});

export const CalendarEventCreateSchema = z.object({
  name: nonEmptyString.max(255),
  description: optionalString.or(z.null()).optional(),
  start: z.string().min(1, 'Starttijd is verplicht'),
  stop: z.string().min(1, 'Eindtijd is verplicht'),
  allDay: z.boolean().optional(),
  location: optionalString.or(z.null()).optional(),
  privacy: z.enum(['public', 'private']).optional(),
  status: z.enum(['confirmed', 'tentative', 'cancelled']).optional(),
  showAs: z.enum(['busy', 'free']).optional(),
  color: optionalString.or(z.null()).optional(),
  recurrenceRule: optionalString.or(z.null()).optional(),
  attendees: z.array(CalendarAttendeeInputSchema).optional(),
});

export const CalendarEventUpdateSchema = z.object({
  name: nonEmptyString.max(255).optional(),
  description: optionalString.or(z.null()).optional(),
  start: z.string().optional(),
  stop: z.string().optional(),
  allDay: z.boolean().optional(),
  location: optionalString.or(z.null()).optional(),
  privacy: z.enum(['public', 'private']).optional(),
  status: z.enum(['confirmed', 'tentative', 'cancelled']).optional(),
  showAs: z.enum(['busy', 'free']).optional(),
  color: optionalString.or(z.null()).optional(),
  recurrenceRule: optionalString.or(z.null()).optional(),
  attendees: z.array(CalendarAttendeeInputSchema).optional(),
}).refine(data => Object.keys(data).length > 0, 'Geen velden om te updaten (agenda)');

export const CalendarRespondSchema = z.object({
  status: z.enum(['accepted', 'declined', 'tentative']),
});

/* ---------- CRM schemas ---------- */
export const CrmLeadCreateSchema = z.object({
  name: nonEmptyString.max(255),
  type: z.enum(['lead', 'opportunity']).optional(),
  stageId: nonEmptyString,
  priority: z.enum(['0', '1', '2', '3']).optional(),
  tags: optionalString.optional(),
  expectedRevenue: z.number().min(0).optional(),
  probability: z.number().min(0).max(100).optional(),
  recurringRevenue: z.number().min(0).optional(),
  recurringPlanMonths: z.number().int().min(0).optional(),
  contactName: optionalString.or(z.null()).optional(),
  partnerName: optionalString.or(z.null()).optional(),
  email: optionalString.or(z.null()).optional(),
  phone: optionalString.or(z.null()).optional(),
  mobile: optionalString.or(z.null()).optional(),
  website: optionalString.or(z.null()).optional(),
  function: optionalString.or(z.null()).optional(),
  street: optionalString.or(z.null()).optional(),
  street2: optionalString.or(z.null()).optional(),
  city: optionalString.or(z.null()).optional(),
  zip: optionalString.or(z.null()).optional(),
  state: optionalString.or(z.null()).optional(),
  country: optionalString.or(z.null()).optional(),
  source: optionalString.or(z.null()).optional(),
  medium: optionalString.or(z.null()).optional(),
  campaign: optionalString.or(z.null()).optional(),
  dateDeadline: z.string().datetime({ offset: true }).optional().or(z.null()),
  description: optionalString.or(z.null()).optional(),
  referred: optionalString.or(z.null()).optional(),
  // Many2one link to an existing Contact. When set, skips the auto-resolve
  // and wins over contactName/partnerName.
  contactId: optionalString.or(z.null()).optional(),
});

export const CrmLeadUpdateSchema = z.object({
  name: nonEmptyString.max(255).optional(),
  type: z.enum(['lead', 'opportunity']).optional(),
  stageId: optionalString.optional(),
  priority: z.enum(['0', '1', '2', '3']).optional(),
  tags: optionalString.optional(),
  expectedRevenue: z.number().min(0).optional(),
  probability: z.number().min(0).max(100).optional(),
  recurringRevenue: z.number().min(0).optional(),
  recurringPlanMonths: z.number().int().min(0).optional(),
  contactName: optionalString.or(z.null()).optional(),
  partnerName: optionalString.or(z.null()).optional(),
  email: optionalString.or(z.null()).optional(),
  phone: optionalString.or(z.null()).optional(),
  mobile: optionalString.or(z.null()).optional(),
  website: optionalString.or(z.null()).optional(),
  function: optionalString.or(z.null()).optional(),
  street: optionalString.or(z.null()).optional(),
  street2: optionalString.or(z.null()).optional(),
  city: optionalString.or(z.null()).optional(),
  zip: optionalString.or(z.null()).optional(),
  state: optionalString.or(z.null()).optional(),
  country: optionalString.or(z.null()).optional(),
  source: optionalString.or(z.null()).optional(),
  medium: optionalString.or(z.null()).optional(),
  campaign: optionalString.or(z.null()).optional(),
  dateDeadline: z.string().datetime({ offset: true }).optional().or(z.null()),
  description: optionalString.or(z.null()).optional(),
  referred: optionalString.or(z.null()).optional(),
  wonStatus: z.enum(['won', 'lost', 'pending']).optional(),
  lostReasonId: optionalString.or(z.null()).optional(),
  active: z.boolean().optional(),
  // Many2one link to an existing Contact (res.partner in Odoo-speak).
  // When set explicitly, skips the auto-resolve from contactName/email.
  contactId: optionalString.or(z.null()).optional(),
}).refine(data => Object.keys(data).length > 0, 'Geen velden om te updaten');

export const CrmStageCreateSchema = z.object({
  name: nonEmptyString.max(100),
  sequence: z.number().int().min(0).optional(),
  isWon: z.boolean().optional(),
  color: optionalString.optional(),
  fold: z.boolean().optional(),
  rottingThresholdDays: z.number().int().min(0).optional(),
  requirements: optionalString.or(z.null()).optional(),
});

export const CrmLeadConvertSchema = z.object({
  partnerAction: z.enum(['create', 'exist', 'none']).optional(),
  assigneeUserId: optionalString.or(z.null()).optional(),
  teamId: optionalString.or(z.null()).optional(),
  contactName: optionalString.or(z.null()).optional(),
  partnerName: optionalString.or(z.null()).optional(),
  email: optionalString.or(z.null()).optional(),
  phone: optionalString.or(z.null()).optional(),
});

export const CrmLeadLostSchema = z.object({
  lostReasonId: optionalString.or(z.null()).optional(),
  feedback: optionalString.or(z.null()).optional(),
});

export const CrmLeadMergeSchema = z.object({
  leadIds: z.array(nonEmptyString).min(2),
});

export const CrmLeadAssignSchema = z.object({
  userId: optionalString.or(z.null()).optional(),
  auto: z.boolean().optional(),
}).refine(
  data => Boolean(data.auto) || Boolean(data.userId),
  'Geef een gebruiker op of zet auto assignment aan'
);

export const CrmLeadQuotationSchema = z.object({
  customerName: optionalString.or(z.null()).optional(),
  customerEmail: z.string().email().optional().or(z.literal('')).or(z.null()),
  customerAddress: optionalString.or(z.null()).optional(),
  paymentTerms: optionalString.or(z.null()).optional(),
  notes: optionalString.or(z.null()).optional(),
  validityDate: z.string().datetime({ offset: true }).optional().or(z.null()),
  clientOrderRef: optionalString.or(z.null()).optional(),
  lineDescription: optionalString.or(z.null()).optional(),
  quantity: z.number().min(0.01).optional(),
  unitPrice: z.number().min(0).optional(),
  taxPercent: z.number().min(0).max(100).optional(),
  discount: z.number().min(0).max(100).optional(),
});

export const CrmActivityCreateSchema = z.object({
  type: z.enum(['call', 'email', 'meeting', 'todo']).optional(),
  summary: nonEmptyString.max(255),
  note: optionalString.or(z.null()).optional(),
  dueDate: z.string().datetime({ offset: true }),
  userId: optionalString.or(z.null()).optional(),
});

export const CrmActivityUpdateSchema = z.object({
  type: z.enum(['call', 'email', 'meeting', 'todo']).optional(),
  summary: nonEmptyString.max(255).optional(),
  note: optionalString.or(z.null()).optional(),
  dueDate: z.string().datetime({ offset: true }).optional(),
  done: z.boolean().optional(),
  userId: optionalString.or(z.null()).optional(),
}).refine(data => Object.keys(data).length > 0, 'Geen velden om te updaten');

/* ---------- Contacts schemas ---------- */
export const ContactCreateSchema = z.object({
  name: nonEmptyString.max(255),
  type: z.enum(['person', 'company']).optional(),
  title: optionalString.or(z.null()).optional(),
  jobTitle: optionalString.or(z.null()).optional(),
  email: optionalString.or(z.null()).optional(),
  phone: optionalString.or(z.null()).optional(),
  mobile: optionalString.or(z.null()).optional(),
  website: optionalString.or(z.null()).optional(),
  street: optionalString.or(z.null()).optional(),
  street2: optionalString.or(z.null()).optional(),
  city: optionalString.or(z.null()).optional(),
  zip: optionalString.or(z.null()).optional(),
  state: optionalString.or(z.null()).optional(),
  country: optionalString.or(z.null()).optional(),
  vatNumber: optionalString.or(z.null()).optional(),
  companyRegistry: optionalString.or(z.null()).optional(),
  ref: optionalString.or(z.null()).optional(),
  isCustomer: z.boolean().optional(),
  isSupplier: z.boolean().optional(),
  tags: optionalString.optional(),
  parentId: optionalString.or(z.null()).optional(),
  notes: optionalString.or(z.null()).optional(),
  avatar: optionalString.or(z.null()).optional(),
});

export const ContactUpdateSchema = z.object({
  name: nonEmptyString.max(255).optional(),
  type: z.enum(['person', 'company']).optional(),
  title: optionalString.or(z.null()).optional(),
  jobTitle: optionalString.or(z.null()).optional(),
  email: optionalString.or(z.null()).optional(),
  phone: optionalString.or(z.null()).optional(),
  mobile: optionalString.or(z.null()).optional(),
  website: optionalString.or(z.null()).optional(),
  street: optionalString.or(z.null()).optional(),
  street2: optionalString.or(z.null()).optional(),
  city: optionalString.or(z.null()).optional(),
  zip: optionalString.or(z.null()).optional(),
  state: optionalString.or(z.null()).optional(),
  country: optionalString.or(z.null()).optional(),
  vatNumber: optionalString.or(z.null()).optional(),
  companyRegistry: optionalString.or(z.null()).optional(),
  ref: optionalString.or(z.null()).optional(),
  isCustomer: z.boolean().optional(),
  isSupplier: z.boolean().optional(),
  tags: optionalString.optional(),
  parentId: optionalString.or(z.null()).optional(),
  notes: optionalString.or(z.null()).optional(),
  avatar: optionalString.or(z.null()).optional(),
  active: z.boolean().optional(),
}).refine(data => Object.keys(data).length > 0, 'Geen velden om te updaten');
