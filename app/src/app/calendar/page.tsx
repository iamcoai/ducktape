'use client';

import { useState, useMemo, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  MapPin,
  Clock,
  Trash2,
  Pencil,
  Check,
  X,
  HelpCircle,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/* ----- Types ----- */

interface CalendarAttendee {
  id: string;
  email: string;
  name: string | null;
  status: string;
  user: { id: string; name: string | null; email: string; avatar: string | null } | null;
}

interface CalendarEvent {
  id: string;
  name: string;
  description: string | null;
  start: string;
  stop: string;
  allDay: boolean;
  location: string | null;
  privacy: string;
  status: string;
  showAs: string;
  color: string | null;
  recurrenceRule: string | null;
  userId: string;
  user: { id: string; name: string | null; email: string; avatar: string | null };
  attendees: CalendarAttendee[];
  createdAt: string;
}

/* ----- Constants ----- */

const WEEKDAYS_NL = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'];
const MONTHS_NL = [
  'Januari', 'Februari', 'Maart', 'April', 'Mei', 'Juni',
  'Juli', 'Augustus', 'September', 'Oktober', 'November', 'December',
];

const EVENT_COLORS = [
  { label: 'Blauw', value: '#3B82F6' },
  { label: 'Rood', value: '#EF4444' },
  { label: 'Groen', value: '#22C55E' },
  { label: 'Paars', value: '#A855F7' },
  { label: 'Oranje', value: '#F97316' },
  { label: 'Roze', value: '#EC4899' },
  { label: 'Geel', value: '#EAB308' },
  { label: 'Teal', value: '#14B8A6' },
];

const STATUS_LABELS: Record<string, string> = {
  needsAction: 'Uitgenodigd',
  accepted: 'Geaccepteerd',
  declined: 'Afgewezen',
  tentative: 'Onder voorbehoud',
};

/* ----- Helpers ----- */

function getMonday(d: Date): Date {
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.getFullYear(), d.getMonth(), diff);
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
}

function toLocalDateTimeString(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toLocalDateString(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/* ----- Component ----- */

export default function CalendarPage() {
  const queryClient = useQueryClient();
  const today = new Date();

  // View state
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [currentDate, setCurrentDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  // Dialog state
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formStart, setFormStart] = useState('');
  const [formStop, setFormStop] = useState('');
  const [formAllDay, setFormAllDay] = useState(false);
  const [formLocation, setFormLocation] = useState('');
  const [formColor, setFormColor] = useState('#3B82F6');
  const [formPrivacy, setFormPrivacy] = useState('public');

  // Calculate date range for fetching
  const fetchRange = useMemo(() => {
    if (viewMode === 'month') {
      const first = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const mondayBefore = getMonday(first);
      // Show 6 weeks to always fill the grid
      const end = new Date(mondayBefore);
      end.setDate(end.getDate() + 42);
      return { from: mondayBefore.toISOString(), to: end.toISOString() };
    } else {
      const monday = getMonday(currentDate);
      const sunday = new Date(monday);
      sunday.setDate(sunday.getDate() + 7);
      return { from: monday.toISOString(), to: sunday.toISOString() };
    }
  }, [currentDate, viewMode]);

  // Fetch events
  const { data: events = [], isLoading } = useQuery<CalendarEvent[]>({
    queryKey: ['calendar-events', fetchRange.from, fetchRange.to],
    queryFn: async () => {
      const res = await fetch(`/api/calendar?from=${encodeURIComponent(fetchRange.from)}&to=${encodeURIComponent(fetchRange.to)}`);
      if (!res.ok) throw new Error('Fout bij ophalen');
      return res.json();
    },
  });

  // Create event mutation
  const createMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await fetch('/api/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Fout bij aanmaken');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      setCreateDialogOpen(false);
      resetForm();
    },
  });

  // Update event mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await fetch(`/api/calendar/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Fout bij bijwerken');
      return res.json();
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      setSelectedEvent(updated);
      setEditMode(false);
    },
  });

  // Delete event mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/calendar/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Fout bij verwijderen');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      setViewDialogOpen(false);
      setSelectedEvent(null);
    },
  });

  // Respond mutation
  const respondMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await fetch(`/api/calendar/${id}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Fout bij reageren');
      return res.json();
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      setSelectedEvent(updated);
    },
  });

  function resetForm() {
    setFormName('');
    setFormDescription('');
    setFormStart('');
    setFormStop('');
    setFormAllDay(false);
    setFormLocation('');
    setFormColor('#3B82F6');
    setFormPrivacy('public');
  }

  // Navigation
  const navigate = useCallback((direction: number) => {
    setCurrentDate((prev) => {
      if (viewMode === 'month') {
        return new Date(prev.getFullYear(), prev.getMonth() + direction, 1);
      } else {
        const d = new Date(prev);
        d.setDate(d.getDate() + direction * 7);
        return d;
      }
    });
  }, [viewMode]);

  const goToToday = useCallback(() => {
    setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1));
  }, [today]);

  // Open create dialog for a specific date
  function openCreateForDate(date: Date) {
    setSelectedDate(date);
    const start = new Date(date);
    start.setHours(9, 0, 0, 0);
    const stop = new Date(date);
    stop.setHours(10, 0, 0, 0);
    setFormStart(toLocalDateTimeString(start));
    setFormStop(toLocalDateTimeString(stop));
    setFormAllDay(false);
    setCreateDialogOpen(true);
  }

  // Open view dialog for an event
  function openEventDetail(event: CalendarEvent) {
    setSelectedEvent(event);
    setEditMode(false);
    setViewDialogOpen(true);
  }

  // Switch to edit mode
  function startEdit() {
    if (!selectedEvent) return;
    setFormName(selectedEvent.name);
    setFormDescription(selectedEvent.description ?? '');
    setFormStart(toLocalDateTimeString(new Date(selectedEvent.start)));
    setFormStop(toLocalDateTimeString(new Date(selectedEvent.stop)));
    setFormAllDay(selectedEvent.allDay);
    setFormLocation(selectedEvent.location ?? '');
    setFormColor(selectedEvent.color ?? '#3B82F6');
    setFormPrivacy(selectedEvent.privacy);
    setEditMode(true);
  }

  function handleCreate() {
    if (!formName.trim() || !formStart || !formStop) return;
    createMutation.mutate({
      name: formName.trim(),
      description: formDescription.trim() || null,
      start: new Date(formStart).toISOString(),
      stop: new Date(formStop).toISOString(),
      allDay: formAllDay,
      location: formLocation.trim() || null,
      color: formColor,
      privacy: formPrivacy,
    });
  }

  function handleUpdate() {
    if (!selectedEvent || !formName.trim()) return;
    updateMutation.mutate({
      id: selectedEvent.id,
      data: {
        name: formName.trim(),
        description: formDescription.trim() || null,
        start: new Date(formStart).toISOString(),
        stop: new Date(formStop).toISOString(),
        allDay: formAllDay,
        location: formLocation.trim() || null,
        color: formColor,
        privacy: formPrivacy,
      },
    });
  }

  // Get events for a specific day
  function eventsForDay(date: Date): CalendarEvent[] {
    return events.filter((e) => {
      const start = new Date(e.start);
      const stop = new Date(e.stop);
      if (e.allDay) {
        const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        const dayEnd = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
        return start < dayEnd && stop >= dayStart;
      }
      return isSameDay(start, date) || (start < date && stop > date);
    });
  }

  // Build calendar grid
  const calendarDays = useMemo(() => {
    if (viewMode === 'month') {
      const first = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const monday = getMonday(first);
      const days: Date[] = [];
      for (let i = 0; i < 42; i++) {
        const d = new Date(monday);
        d.setDate(d.getDate() + i);
        days.push(d);
      }
      return days;
    } else {
      const monday = getMonday(currentDate);
      const days: Date[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(monday);
        d.setDate(d.getDate() + i);
        days.push(d);
      }
      return days;
    }
  }, [currentDate, viewMode]);

  // Header title
  const headerTitle = viewMode === 'month'
    ? `${MONTHS_NL[currentDate.getMonth()]} ${currentDate.getFullYear()}`
    : (() => {
        const monday = calendarDays[0];
        const sunday = calendarDays[6];
        if (monday.getMonth() === sunday.getMonth()) {
          return `${monday.getDate()} - ${sunday.getDate()} ${MONTHS_NL[monday.getMonth()]} ${monday.getFullYear()}`;
        }
        return `${monday.getDate()} ${MONTHS_NL[monday.getMonth()]} - ${sunday.getDate()} ${MONTHS_NL[sunday.getMonth()]} ${sunday.getFullYear()}`;
      })();

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-[0.75rem] mb-[1.5rem]">
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-tight">Agenda</h1>
          <p className="text-muted-foreground text-[0.875rem]">
            Plan afspraken en bekijk je agenda
          </p>
        </div>
        <Button onClick={() => { resetForm(); setSelectedDate(null); setCreateDialogOpen(true); }}>
          <Plus className="h-[1rem] w-[1rem] mr-[0.5rem]" />
          Nieuwe afspraak
        </Button>
      </div>

      {/* Navigation bar */}
      <div className="flex items-center justify-between mb-[1rem] gap-[0.5rem] flex-wrap">
        <div className="flex items-center gap-[0.5rem]">
          <Button variant="outline" size="icon" onClick={() => navigate(-1)}>
            <ChevronLeft className="h-[1rem] w-[1rem]" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToToday}>
            Vandaag
          </Button>
          <Button variant="outline" size="icon" onClick={() => navigate(1)}>
            <ChevronRight className="h-[1rem] w-[1rem]" />
          </Button>
          <h2 className="text-[1.125rem] font-semibold ml-[0.5rem]">{headerTitle}</h2>
        </div>
        <div className="flex items-center gap-[0.25rem] rounded-[var(--radius)] border p-[0.125rem]">
          <Button
            variant={viewMode === 'week' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setViewMode('week')}
          >
            Week
          </Button>
          <Button
            variant={viewMode === 'month' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setViewMode('month')}
          >
            Maand
          </Button>
        </div>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="flex items-center justify-center py-[4rem]">
          <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
          <span className="ml-[0.5rem] text-muted-foreground">Laden...</span>
        </div>
      )}

      {/* Calendar grid */}
      {!isLoading && viewMode === 'month' && (
        <div className="border rounded-[var(--radius)] overflow-hidden flex-1">
          {/* Weekday headers */}
          <div className="grid grid-cols-7 border-b bg-muted/50">
            {WEEKDAYS_NL.map((day) => (
              <div key={day} className="text-center text-[0.75rem] font-medium text-muted-foreground py-[0.5rem]">
                {day}
              </div>
            ))}
          </div>
          {/* Day cells */}
          <div className="grid grid-cols-7 auto-rows-fr" style={{ minHeight: '28rem' }}>
            {calendarDays.map((day, idx) => {
              const isCurrentMonth = day.getMonth() === currentDate.getMonth();
              const isToday = isSameDay(day, today);
              const dayEvents = eventsForDay(day);

              return (
                <div
                  key={idx}
                  className={cn(
                    'border-b border-r p-[0.25rem] min-h-[4.5rem] cursor-pointer transition-colors hover:bg-muted/30',
                    !isCurrentMonth && 'bg-muted/20 text-muted-foreground',
                  )}
                  onClick={() => openCreateForDate(day)}
                >
                  <div className="flex items-center justify-between mb-[0.125rem]">
                    <span
                      className={cn(
                        'text-[0.75rem] font-medium w-[1.5rem] h-[1.5rem] flex items-center justify-center rounded-full',
                        isToday && 'bg-primary text-primary-foreground',
                      )}
                    >
                      {day.getDate()}
                    </span>
                  </div>
                  <div className="space-y-[0.125rem]">
                    {dayEvents.slice(0, 3).map((event) => (
                      <button
                        key={event.id}
                        className="w-full text-left text-[0.6875rem] leading-tight truncate rounded px-[0.25rem] py-[0.0625rem] text-white"
                        style={{ backgroundColor: event.color || '#3B82F6' }}
                        onClick={(e) => { e.stopPropagation(); openEventDetail(event); }}
                      >
                        {!event.allDay && (
                          <span className="opacity-80">{formatTime(new Date(event.start))} </span>
                        )}
                        {event.name}
                      </button>
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="text-[0.625rem] text-muted-foreground pl-[0.25rem]">
                        +{dayEvents.length - 3} meer
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Week view */}
      {!isLoading && viewMode === 'week' && (
        <div className="border rounded-[var(--radius)] overflow-hidden flex-1">
          <div className="grid grid-cols-7 border-b bg-muted/50">
            {calendarDays.map((day, idx) => (
              <div key={idx} className="text-center py-[0.5rem]">
                <div className="text-[0.75rem] text-muted-foreground">{WEEKDAYS_NL[idx]}</div>
                <div
                  className={cn(
                    'text-[1rem] font-semibold w-[2rem] h-[2rem] flex items-center justify-center rounded-full mx-auto',
                    isSameDay(day, today) && 'bg-primary text-primary-foreground',
                  )}
                >
                  {day.getDate()}
                </div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7" style={{ minHeight: '32rem' }}>
            {calendarDays.map((day, idx) => {
              const dayEvents = eventsForDay(day);
              return (
                <div
                  key={idx}
                  className="border-r p-[0.375rem] cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => openCreateForDate(day)}
                >
                  <div className="space-y-[0.25rem]">
                    {dayEvents.map((event) => (
                      <button
                        key={event.id}
                        className="w-full text-left rounded-[var(--radius)] p-[0.375rem] text-white text-[0.75rem]"
                        style={{ backgroundColor: event.color || '#3B82F6' }}
                        onClick={(e) => { e.stopPropagation(); openEventDetail(event); }}
                      >
                        <div className="font-medium truncate">{event.name}</div>
                        {!event.allDay && (
                          <div className="text-[0.6875rem] opacity-80">
                            {formatTime(new Date(event.start))} - {formatTime(new Date(event.stop))}
                          </div>
                        )}
                        {event.allDay && (
                          <div className="text-[0.6875rem] opacity-80">Hele dag</div>
                        )}
                        {event.location && (
                          <div className="text-[0.6875rem] opacity-80 flex items-center gap-[0.125rem] mt-[0.125rem]">
                            <MapPin className="h-[0.625rem] w-[0.625rem]" />
                            <span className="truncate">{event.location}</span>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create event dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle>Nieuwe afspraak</DialogTitle>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Titel *</label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Bijv. Teambespreking"
              />
            </div>

            <div className="flex items-center gap-[0.75rem]">
              <label className="text-[0.875rem] font-medium flex items-center gap-[0.375rem]">
                <input
                  type="checkbox"
                  checked={formAllDay}
                  onChange={(e) => setFormAllDay(e.target.checked)}
                  className="rounded"
                />
                Hele dag
              </label>
            </div>

            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Start *</label>
                <Input
                  type={formAllDay ? 'date' : 'datetime-local'}
                  value={formAllDay && formStart ? toLocalDateString(new Date(formStart)) : formStart}
                  onChange={(e) => {
                    if (formAllDay) {
                      const d = new Date(e.target.value + 'T00:00:00');
                      setFormStart(toLocalDateTimeString(d));
                    } else {
                      setFormStart(e.target.value);
                    }
                  }}
                />
              </div>
              <div>
                <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Einde *</label>
                <Input
                  type={formAllDay ? 'date' : 'datetime-local'}
                  value={formAllDay && formStop ? toLocalDateString(new Date(formStop)) : formStop}
                  onChange={(e) => {
                    if (formAllDay) {
                      const d = new Date(e.target.value + 'T23:59:59');
                      setFormStop(toLocalDateTimeString(d));
                    } else {
                      setFormStop(e.target.value);
                    }
                  }}
                />
              </div>
            </div>

            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Locatie</label>
              <Input
                value={formLocation}
                onChange={(e) => setFormLocation(e.target.value)}
                placeholder="Bijv. Vergaderzaal 1"
              />
            </div>

            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Beschrijving</label>
              <Textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={3}
                placeholder="Optionele toelichting..."
              />
            </div>

            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Kleur</label>
                <div className="flex gap-[0.25rem] flex-wrap">
                  {EVENT_COLORS.map((c) => (
                    <button
                      key={c.value}
                      className={cn(
                        'w-[1.5rem] h-[1.5rem] rounded-full border-2 transition-all',
                        formColor === c.value ? 'border-foreground scale-110' : 'border-transparent',
                      )}
                      style={{ backgroundColor: c.value }}
                      onClick={() => setFormColor(c.value)}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Privacy</label>
                <Select value={formPrivacy} onValueChange={setFormPrivacy}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="public">Openbaar</SelectItem>
                    <SelectItem value="private">Prive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
              Annuleren
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!formName.trim() || !formStart || !formStop || createMutation.isPending}
            >
              {createMutation.isPending ? (
                <Loader2 className="h-[1rem] w-[1rem] animate-spin mr-[0.5rem]" />
              ) : (
                <CalendarIcon className="h-[1rem] w-[1rem] mr-[0.5rem]" />
              )}
              Aanmaken
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View/Edit event dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={(open) => { setViewDialogOpen(open); if (!open) { setEditMode(false); } }}>
        <DialogContent className="max-w-[28rem]">
          {selectedEvent && !editMode && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-[0.5rem]">
                  <div
                    className="w-[0.75rem] h-[0.75rem] rounded-full shrink-0"
                    style={{ backgroundColor: selectedEvent.color || '#3B82F6' }}
                  />
                  <DialogTitle className="text-[1.125rem]">{selectedEvent.name}</DialogTitle>
                </div>
              </DialogHeader>

              <div className="space-y-[0.75rem]">
                {/* Time */}
                <div className="flex items-center gap-[0.5rem] text-[0.875rem]">
                  <Clock className="h-[1rem] w-[1rem] text-muted-foreground" />
                  {selectedEvent.allDay ? (
                    <span>Hele dag</span>
                  ) : (
                    <span>
                      {new Date(selectedEvent.start).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })}
                      {' '}
                      {formatTime(new Date(selectedEvent.start))} - {formatTime(new Date(selectedEvent.stop))}
                    </span>
                  )}
                </div>

                {/* Location */}
                {selectedEvent.location && (
                  <div className="flex items-center gap-[0.5rem] text-[0.875rem]">
                    <MapPin className="h-[1rem] w-[1rem] text-muted-foreground" />
                    <span>{selectedEvent.location}</span>
                  </div>
                )}

                {/* Description */}
                {selectedEvent.description && (
                  <p className="text-[0.875rem] text-muted-foreground whitespace-pre-wrap">
                    {selectedEvent.description}
                  </p>
                )}

                {/* Status */}
                <div className="flex items-center gap-[0.5rem]">
                  <Badge variant={selectedEvent.status === 'cancelled' ? 'destructive' : 'secondary'}>
                    {selectedEvent.status === 'confirmed' && 'Bevestigd'}
                    {selectedEvent.status === 'tentative' && 'Onder voorbehoud'}
                    {selectedEvent.status === 'cancelled' && 'Geannuleerd'}
                  </Badge>
                  {selectedEvent.privacy === 'private' && (
                    <Badge variant="outline">Prive</Badge>
                  )}
                </div>

                {/* Attendees */}
                {selectedEvent.attendees.length > 0 && (
                  <div>
                    <h4 className="text-[0.875rem] font-medium mb-[0.375rem]">Deelnemers</h4>
                    <div className="space-y-[0.25rem]">
                      {selectedEvent.attendees.map((att) => (
                        <div key={att.id} className="flex items-center justify-between text-[0.8125rem]">
                          <span>{att.name || att.user?.name || att.email}</span>
                          <Badge variant="outline" className="text-[0.6875rem]">
                            {STATUS_LABELS[att.status] || att.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Respond buttons */}
                <div className="flex items-center gap-[0.5rem] pt-[0.5rem]">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => respondMutation.mutate({ id: selectedEvent.id, status: 'accepted' })}
                    disabled={respondMutation.isPending}
                  >
                    <Check className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
                    Accepteren
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => respondMutation.mutate({ id: selectedEvent.id, status: 'tentative' })}
                    disabled={respondMutation.isPending}
                  >
                    <HelpCircle className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
                    Misschien
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => respondMutation.mutate({ id: selectedEvent.id, status: 'declined' })}
                    disabled={respondMutation.isPending}
                  >
                    <X className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
                    Afwijzen
                  </Button>
                </div>
              </div>

              <DialogFooter>
                <Button variant="destructive" size="sm" onClick={() => deleteMutation.mutate(selectedEvent.id)} disabled={deleteMutation.isPending}>
                  <Trash2 className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
                  Verwijderen
                </Button>
                <Button size="sm" onClick={startEdit}>
                  <Pencil className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
                  Bewerken
                </Button>
              </DialogFooter>
            </>
          )}

          {/* Edit mode */}
          {selectedEvent && editMode && (
            <>
              <DialogHeader>
                <DialogTitle>Afspraak bewerken</DialogTitle>
              </DialogHeader>
              <div className="space-y-[0.75rem]">
                <div>
                  <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Titel *</label>
                  <Input value={formName} onChange={(e) => setFormName(e.target.value)} />
                </div>
                <div className="flex items-center gap-[0.75rem]">
                  <label className="text-[0.875rem] font-medium flex items-center gap-[0.375rem]">
                    <input
                      type="checkbox"
                      checked={formAllDay}
                      onChange={(e) => setFormAllDay(e.target.checked)}
                      className="rounded"
                    />
                    Hele dag
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-[0.75rem]">
                  <div>
                    <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Start</label>
                    <Input
                      type={formAllDay ? 'date' : 'datetime-local'}
                      value={formAllDay && formStart ? toLocalDateString(new Date(formStart)) : formStart}
                      onChange={(e) => {
                        if (formAllDay) {
                          const d = new Date(e.target.value + 'T00:00:00');
                          setFormStart(toLocalDateTimeString(d));
                        } else {
                          setFormStart(e.target.value);
                        }
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Einde</label>
                    <Input
                      type={formAllDay ? 'date' : 'datetime-local'}
                      value={formAllDay && formStop ? toLocalDateString(new Date(formStop)) : formStop}
                      onChange={(e) => {
                        if (formAllDay) {
                          const d = new Date(e.target.value + 'T23:59:59');
                          setFormStop(toLocalDateTimeString(d));
                        } else {
                          setFormStop(e.target.value);
                        }
                      }}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Locatie</label>
                  <Input value={formLocation} onChange={(e) => setFormLocation(e.target.value)} />
                </div>
                <div>
                  <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Beschrijving</label>
                  <Textarea value={formDescription} onChange={(e) => setFormDescription(e.target.value)} rows={3} />
                </div>
                <div className="grid grid-cols-2 gap-[0.75rem]">
                  <div>
                    <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Kleur</label>
                    <div className="flex gap-[0.25rem] flex-wrap">
                      {EVENT_COLORS.map((c) => (
                        <button
                          key={c.value}
                          className={cn(
                            'w-[1.5rem] h-[1.5rem] rounded-full border-2 transition-all',
                            formColor === c.value ? 'border-foreground scale-110' : 'border-transparent',
                          )}
                          style={{ backgroundColor: c.value }}
                          onClick={() => setFormColor(c.value)}
                          title={c.label}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Privacy</label>
                    <Select value={formPrivacy} onValueChange={setFormPrivacy}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="public">Openbaar</SelectItem>
                        <SelectItem value="private">Prive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditMode(false)}>
                  Annuleren
                </Button>
                <Button onClick={handleUpdate} disabled={!formName.trim() || updateMutation.isPending}>
                  {updateMutation.isPending && <Loader2 className="h-[1rem] w-[1rem] animate-spin mr-[0.5rem]" />}
                  Opslaan
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
