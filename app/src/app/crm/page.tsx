'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Plus,
  Search,
  Star,
  Phone,
  Mail,
  Building2,
  Euro,
  TrendingUp,
  Trophy,
  XCircle,
  Loader2,
  GripVertical,
  Calendar,
  User,
  Target,
} from 'lucide-react';

/* ---------- Types ---------- */

interface CrmStage {
  id: string;
  name: string;
  sequence: number;
  isWon: boolean;
  color: string;
  fold: boolean;
  _count: { leads: number };
}

interface CrmLead {
  id: string;
  name: string;
  type: string;
  priority: string;
  tags: string;
  expectedRevenue: number;
  probability: number;
  contactName: string | null;
  partnerName: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  website: string | null;
  function: string | null;
  street: string | null;
  city: string | null;
  zip: string | null;
  country: string | null;
  source: string | null;
  medium: string | null;
  campaign: string | null;
  description: string | null;
  stageId: string;
  userId: string;
  wonStatus: string;
  dateDeadline: string | null;
  dateClosed: string | null;
  dateOpen: string | null;
  stage: { id: string; name: string; color: string; isWon: boolean };
  lostReason: { id: string; name: string } | null;
  _count: { activities: number };
  createdAt: string;
  updatedAt: string;
}

interface PipelineStats {
  totalLeads: number;
  activeLeads: number;
  wonLeads: number;
  lostLeads: number;
  winRate: number;
  pipelineRevenue: number;
  wonRevenue: number;
  stageStats: Array<{
    id: string;
    name: string;
    color: string;
    count: number;
  }>;
}

/* ---------- Priority helpers ---------- */

const PRIORITY_LABELS: Record<string, string> = {
  '0': 'Laag',
  '1': 'Normaal',
  '2': 'Hoog',
  '3': 'Urgent',
};

const PRIORITY_COLORS: Record<string, string> = {
  '0': 'text-muted-foreground',
  '1': 'text-yellow-500',
  '2': 'text-orange-500',
  '3': 'text-red-500',
};

function PriorityStars({ priority }: { priority: string }) {
  const count = parseInt(priority) + 1;
  return (
    <div className="flex gap-[0.125rem]">
      {[1, 2, 3, 4].map(i => (
        <Star
          key={i}
          className={`h-[0.75rem] w-[0.75rem] ${i <= count ? PRIORITY_COLORS[priority] + ' fill-current' : 'text-muted-foreground/30'}`}
        />
      ))}
    </div>
  );
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('nl-NL', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/* ---------- Droppable Column ---------- */

function StageColumn({
  stage,
  leads,
  onClickLead,
  columnRevenue,
}: {
  stage: CrmStage;
  leads: CrmLead[];
  onClickLead: (lead: CrmLead) => void;
  columnRevenue: number;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });

  return (
    <div
      ref={setNodeRef}
      className={`flex min-w-[18rem] max-w-[18rem] flex-col rounded-[var(--radius)] border bg-muted/30 transition-colors ${
        isOver ? 'border-primary/50 bg-primary/5' : ''
      }`}
    >
      {/* Column header */}
      <div className="flex items-center gap-[0.5rem] border-b px-[0.75rem] py-[0.5rem]">
        <div
          className="h-[0.75rem] w-[0.75rem] rounded-full shrink-0"
          style={{ backgroundColor: stage.color }}
        />
        <span className="text-[0.875rem] font-semibold truncate">{stage.name}</span>
        <Badge variant="secondary" className="ml-auto text-[0.75rem]">
          {leads.length}
        </Badge>
      </div>

      {/* Revenue subtotal */}
      {columnRevenue > 0 && (
        <div className="px-[0.75rem] py-[0.25rem] text-[0.75rem] text-muted-foreground">
          {formatCurrency(columnRevenue)}
        </div>
      )}

      {/* Lead cards */}
      <ScrollArea className="flex-1 p-[0.5rem]" style={{ maxHeight: 'calc(100vh - 16rem)' }}>
        <div className="flex flex-col gap-[0.5rem]">
          <SortableContext
            items={leads.map(l => l.id)}
            strategy={verticalListSortingStrategy}
          >
            {leads.map(lead => (
              <LeadCard key={lead.id} lead={lead} onClick={() => onClickLead(lead)} />
            ))}
          </SortableContext>
          {leads.length === 0 && (
            <p className="py-[2rem] text-center text-[0.75rem] text-muted-foreground">
              Geen leads
            </p>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

/* ---------- Draggable Lead Card ---------- */

function LeadCard({ lead, onClick, isOverlay }: { lead: CrmLead; onClick?: () => void; isOverlay?: boolean }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: lead.id, data: { lead } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`rounded-[var(--radius)] border bg-card cursor-grab active:cursor-grabbing transition-shadow select-none ${
        isDragging && !isOverlay ? 'opacity-30' : ''
      } ${isOverlay ? 'shadow-lg ring-1 ring-primary/20 rotate-2' : 'hover:shadow-md'}`}
      onClick={() => { if (!isDragging && onClick) onClick(); }}
    >
      <div className="p-[0.75rem]">
        <div className="flex items-start justify-between gap-[0.5rem]">
          <p className="text-[0.8125rem] font-medium leading-tight line-clamp-2">{lead.name}</p>
          <GripVertical className="h-[0.875rem] w-[0.875rem] shrink-0 text-muted-foreground/40" />
        </div>

        {lead.partnerName && (
          <div className="mt-[0.375rem] flex items-center gap-[0.25rem] text-[0.75rem] text-muted-foreground">
            <Building2 className="h-[0.75rem] w-[0.75rem]" />
            <span className="truncate">{lead.partnerName}</span>
          </div>
        )}

        <div className="mt-[0.375rem] flex items-center justify-between">
          {lead.expectedRevenue > 0 && (
            <span className="text-[0.8125rem] font-semibold text-emerald-600">
              {formatCurrency(lead.expectedRevenue)}
            </span>
          )}
          <PriorityStars priority={lead.priority} />
        </div>

        <div className="mt-[0.375rem] flex items-center justify-between">
          <Badge variant="outline" className="text-[0.625rem]">
            {lead.probability}%
          </Badge>
          {lead.contactName && (
            <span className="text-[0.6875rem] text-muted-foreground truncate ml-[0.25rem]">
              {lead.contactName}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Lead Detail Sheet ---------- */

function LeadDetailSheet({
  lead,
  stages,
  open,
  onClose,
  onUpdate,
}: {
  lead: CrmLead | null;
  stages: CrmStage[];
  open: boolean;
  onClose: () => void;
  onUpdate: (id: string, data: Record<string, unknown>) => Promise<void>;
}) {
  if (!lead) return null;

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[32rem] max-w-full overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="text-[1.125rem]">{lead.name}</SheetTitle>
        </SheetHeader>

        <div className="mt-[1rem] space-y-[1rem]">
          {/* Stage & Status */}
          <div className="flex items-center gap-[0.5rem]">
            <Badge style={{ backgroundColor: lead.stage.color, color: '#fff' }}>
              {lead.stage.name}
            </Badge>
            <Badge variant={lead.wonStatus === 'won' ? 'default' : lead.wonStatus === 'lost' ? 'destructive' : 'outline'}>
              {lead.wonStatus === 'won' ? 'Gewonnen' : lead.wonStatus === 'lost' ? 'Verloren' : 'In behandeling'}
            </Badge>
            <PriorityStars priority={lead.priority} />
          </div>

          {/* Quick actions */}
          <div className="flex gap-[0.5rem]">
            {lead.wonStatus === 'pending' && (
              <>
                <Button
                  size="sm"
                  variant="default"
                  className="bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => onUpdate(lead.id, { wonStatus: 'won' })}
                >
                  <Trophy className="mr-[0.25rem] h-[0.875rem] w-[0.875rem]" />
                  Gewonnen
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => onUpdate(lead.id, { wonStatus: 'lost' })}
                >
                  <XCircle className="mr-[0.25rem] h-[0.875rem] w-[0.875rem]" />
                  Verloren
                </Button>
              </>
            )}
          </div>

          <Separator />

          {/* Revenue info */}
          <div className="grid grid-cols-2 gap-[0.75rem]">
            <div>
              <p className="text-[0.75rem] text-muted-foreground">Verwachte omzet</p>
              <p className="text-[1rem] font-semibold">{formatCurrency(lead.expectedRevenue)}</p>
            </div>
            <div>
              <p className="text-[0.75rem] text-muted-foreground">Kans</p>
              <p className="text-[1rem] font-semibold">{lead.probability}%</p>
            </div>
          </div>

          <Separator />

          {/* Contact info */}
          <div className="space-y-[0.5rem]">
            <h4 className="text-[0.875rem] font-semibold">Contactgegevens</h4>
            {lead.contactName && (
              <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
                <User className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                <span>{lead.contactName}</span>
                {lead.function && <span className="text-muted-foreground">({lead.function})</span>}
              </div>
            )}
            {lead.partnerName && (
              <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
                <Building2 className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                <span>{lead.partnerName}</span>
              </div>
            )}
            {lead.email && (
              <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
                <Mail className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                <a href={`mailto:${lead.email}`} className="text-primary hover:underline">{lead.email}</a>
              </div>
            )}
            {lead.phone && (
              <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
                <Phone className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                <a href={`tel:${lead.phone}`} className="text-primary hover:underline">{lead.phone}</a>
              </div>
            )}
            {lead.city && (
              <div className="flex items-center gap-[0.5rem] text-[0.8125rem] text-muted-foreground">
                {[lead.street, lead.zip, lead.city, lead.country].filter(Boolean).join(', ')}
              </div>
            )}
          </div>

          {/* UTM / Source */}
          {(lead.source || lead.medium || lead.campaign) && (
            <>
              <Separator />
              <div className="space-y-[0.5rem]">
                <h4 className="text-[0.875rem] font-semibold">Herkomst</h4>
                <div className="grid grid-cols-3 gap-[0.5rem] text-[0.75rem]">
                  {lead.source && (
                    <div>
                      <p className="text-muted-foreground">Bron</p>
                      <p>{lead.source}</p>
                    </div>
                  )}
                  {lead.medium && (
                    <div>
                      <p className="text-muted-foreground">Kanaal</p>
                      <p>{lead.medium}</p>
                    </div>
                  )}
                  {lead.campaign && (
                    <div>
                      <p className="text-muted-foreground">Campagne</p>
                      <p>{lead.campaign}</p>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Dates */}
          <Separator />
          <div className="space-y-[0.5rem]">
            <h4 className="text-[0.875rem] font-semibold">Datums</h4>
            <div className="grid grid-cols-2 gap-[0.5rem] text-[0.75rem]">
              <div>
                <p className="text-muted-foreground">Aangemaakt</p>
                <p>{new Date(lead.createdAt).toLocaleDateString('nl-NL')}</p>
              </div>
              {lead.dateDeadline && (
                <div>
                  <p className="text-muted-foreground">Verwachte sluiting</p>
                  <p>{new Date(lead.dateDeadline).toLocaleDateString('nl-NL')}</p>
                </div>
              )}
              {lead.dateClosed && (
                <div>
                  <p className="text-muted-foreground">Gesloten op</p>
                  <p>{new Date(lead.dateClosed).toLocaleDateString('nl-NL')}</p>
                </div>
              )}
            </div>
          </div>

          {/* Description */}
          {lead.description && (
            <>
              <Separator />
              <div>
                <h4 className="text-[0.875rem] font-semibold mb-[0.25rem]">Notities</h4>
                <p className="text-[0.8125rem] text-muted-foreground whitespace-pre-wrap">{lead.description}</p>
              </div>
            </>
          )}

          {/* Activities count */}
          {lead._count?.activities > 0 && (
            <>
              <Separator />
              <div className="flex items-center gap-[0.5rem] text-[0.8125rem] text-muted-foreground">
                <Calendar className="h-[0.875rem] w-[0.875rem]" />
                <span>{lead._count.activities} activiteit(en) gepland</span>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* ---------- Main CRM Page ---------- */

export default function CrmPage() {
  const [stages, setStages] = useState<CrmStage[]>([]);
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [stats, setStats] = useState<PipelineStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Dialog state for new lead
  const [dialogOpen, setDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: '',
    stageId: '',
    partnerName: '',
    contactName: '',
    email: '',
    phone: '',
    expectedRevenue: '',
    priority: '1',
    description: '',
  });

  // Detail panel
  const [selectedLead, setSelectedLead] = useState<CrmLead | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // DnD
  const [draggedLead, setDraggedLead] = useState<CrmLead | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const fetchData = useCallback(async () => {
    try {
      const [stagesRes, leadsRes, statsRes] = await Promise.all([
        fetch('/api/crm/stages').then(r => r.json()),
        fetch(`/api/crm${search ? `?search=${encodeURIComponent(search)}` : ''}`).then(r => r.json()),
        fetch('/api/crm/stats').then(r => r.json()),
      ]);
      setStages(stagesRes);
      setLeads(leadsRes.leads ?? []);
      setStats(statsRes);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Group leads by stage
  const leadsByStage = stages.reduce<Record<string, CrmLead[]>>((acc, stage) => {
    acc[stage.id] = leads.filter(l => l.stageId === stage.id);
    return acc;
  }, {});

  // Create lead
  const handleCreate = async () => {
    if (!form.name || !form.stageId) return;
    setCreating(true);
    try {
      const res = await fetch('/api/crm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          expectedRevenue: form.expectedRevenue ? parseFloat(form.expectedRevenue) : 0,
        }),
      });
      if (res.ok) {
        setDialogOpen(false);
        setForm({
          name: '', stageId: '', partnerName: '', contactName: '',
          email: '', phone: '', expectedRevenue: '', priority: '1', description: '',
        });
        fetchData();
      }
    } finally {
      setCreating(false);
    }
  };

  // Update lead
  const handleUpdate = async (id: string, data: Record<string, unknown>) => {
    try {
      const res = await fetch(`/api/crm/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        fetchData();
        // Refresh detail panel if open
        if (selectedLead?.id === id) {
          const updated = await res.json();
          setSelectedLead(updated);
        }
      }
    } catch (e) {
      console.error('Update failed:', e);
    }
  };

  // DnD handlers
  const handleDragStart = (event: DragStartEvent) => {
    const lead = leads.find(l => l.id === event.active.id);
    if (lead) setDraggedLead(lead);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setDraggedLead(null);
    const { active, over } = event;
    if (!over) return;

    const leadId = active.id as string;
    const newStageId = over.id as string;
    const lead = leads.find(l => l.id === leadId);

    if (lead && lead.stageId !== newStageId) {
      // Optimistic update
      setLeads(prev => prev.map(l => l.id === leadId ? { ...l, stageId: newStageId } : l));
      handleUpdate(leadId, { stageId: newStageId });
    }
  };

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex flex-col gap-[1rem] px-[1.5rem] py-[1rem] border-b">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[1.5rem] font-bold">CRM Pipeline</h1>
            <p className="text-[0.875rem] text-muted-foreground">
              Beheer je leads en verkoopkansen
            </p>
          </div>
          <Button onClick={() => {
            if (stages.length > 0 && !form.stageId) {
              setForm(f => ({ ...f, stageId: stages[0].id }));
            }
            setDialogOpen(true);
          }}>
            <Plus className="mr-[0.25rem] h-[1rem] w-[1rem]" />
            Nieuwe lead
          </Button>
        </div>

        {/* Stats bar */}
        {stats && (
          <div className="flex flex-wrap gap-[1rem]">
            <div className="flex items-center gap-[0.375rem] text-[0.8125rem]">
              <Target className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
              <span className="font-medium">{stats.activeLeads}</span>
              <span className="text-muted-foreground">actieve leads</span>
            </div>
            <div className="flex items-center gap-[0.375rem] text-[0.8125rem]">
              <Euro className="h-[0.875rem] w-[0.875rem] text-emerald-600" />
              <span className="font-medium">{formatCurrency(stats.pipelineRevenue)}</span>
              <span className="text-muted-foreground">in pipeline</span>
            </div>
            <div className="flex items-center gap-[0.375rem] text-[0.8125rem]">
              <Trophy className="h-[0.875rem] w-[0.875rem] text-yellow-500" />
              <span className="font-medium">{formatCurrency(stats.wonRevenue)}</span>
              <span className="text-muted-foreground">gewonnen</span>
            </div>
            <div className="flex items-center gap-[0.375rem] text-[0.8125rem]">
              <TrendingUp className="h-[0.875rem] w-[0.875rem] text-blue-500" />
              <span className="font-medium">{stats.winRate}%</span>
              <span className="text-muted-foreground">winstpercentage</span>
            </div>
          </div>
        )}

        {/* Search */}
        <div className="relative max-w-[20rem]">
          <Search className="absolute left-[0.75rem] top-1/2 h-[0.875rem] w-[0.875rem] -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Zoek op naam, bedrijf, e-mail..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-[2rem] text-[0.875rem]"
          />
        </div>
      </div>

      {/* Kanban pipeline */}
      <div className="flex-1 overflow-x-auto px-[1rem] py-[1rem]">
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className="flex gap-[0.75rem]" style={{ minWidth: 'max-content' }}>
            {stages.map(stage => (
              <StageColumn
                key={stage.id}
                stage={stage}
                leads={leadsByStage[stage.id] ?? []}
                columnRevenue={(leadsByStage[stage.id] ?? []).reduce((sum, l) => sum + l.expectedRevenue, 0)}
                onClickLead={lead => {
                  setSelectedLead(lead);
                  setDetailOpen(true);
                }}
              />
            ))}
          </div>

          <DragOverlay>
            {draggedLead ? <LeadCard lead={draggedLead} isOverlay /> : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Lead detail sheet */}
      <LeadDetailSheet
        lead={selectedLead}
        stages={stages}
        open={detailOpen}
        onClose={() => {
          setDetailOpen(false);
          setSelectedLead(null);
        }}
        onUpdate={handleUpdate}
      />

      {/* Create lead dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[32rem]">
          <DialogHeader>
            <DialogTitle>Nieuwe lead aanmaken</DialogTitle>
          </DialogHeader>
          <div className="space-y-[0.75rem] py-[0.5rem]">
            <div>
              <label className="text-[0.8125rem] font-medium">Naam *</label>
              <Input
                placeholder="Naam van de kans"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.8125rem] font-medium">Fase *</label>
                <Select value={form.stageId} onValueChange={v => setForm(f => ({ ...f, stageId: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Kies fase" />
                  </SelectTrigger>
                  <SelectContent>
                    {stages.map(s => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[0.8125rem] font-medium">Prioriteit</label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Laag</SelectItem>
                    <SelectItem value="1">Normaal</SelectItem>
                    <SelectItem value="2">Hoog</SelectItem>
                    <SelectItem value="3">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.8125rem] font-medium">Bedrijf</label>
                <Input
                  placeholder="Bedrijfsnaam"
                  value={form.partnerName}
                  onChange={e => setForm(f => ({ ...f, partnerName: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[0.8125rem] font-medium">Contactpersoon</label>
                <Input
                  placeholder="Naam contactpersoon"
                  value={form.contactName}
                  onChange={e => setForm(f => ({ ...f, contactName: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.8125rem] font-medium">E-mail</label>
                <Input
                  type="email"
                  placeholder="email@voorbeeld.nl"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[0.8125rem] font-medium">Telefoon</label>
                <Input
                  placeholder="+31 6 12345678"
                  value={form.phone}
                  onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <label className="text-[0.8125rem] font-medium">Verwachte omzet</label>
              <Input
                type="number"
                placeholder="0"
                value={form.expectedRevenue}
                onChange={e => setForm(f => ({ ...f, expectedRevenue: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-[0.8125rem] font-medium">Notities</label>
              <Textarea
                placeholder="Interne notities over deze lead..."
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Annuleren</Button>
            <Button onClick={handleCreate} disabled={creating || !form.name || !form.stageId}>
              {creating && <Loader2 className="mr-[0.25rem] h-[0.875rem] w-[0.875rem] animate-spin" />}
              Aanmaken
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
