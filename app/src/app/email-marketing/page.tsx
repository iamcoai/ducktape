'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Plus,
  Mail,
  Send,
  Users,
  BarChart3,
  Eye,
  MousePointer,
  AlertTriangle,
  Loader2,
  Trash2,
  Calendar,
  ArrowLeft,
} from 'lucide-react';

/* ---------- Types ---------- */

interface ContactList {
  id: string;
  name: string;
  description: string | null;
  _count: { contacts: number; campaigns: number };
  createdAt: string;
}

interface EmailCampaign {
  id: string;
  name: string;
  subject: string;
  bodyHtml: string;
  status: string;
  scheduledDate: string | null;
  sentDate: string | null;
  contactListId: string | null;
  contactList: { id: string; name: string } | null;
  replyTo: string | null;
  senderName: string | null;
  _count?: { traces: number };
  createdAt: string;
}

interface EmailContact {
  id: string;
  email: string;
  name: string | null;
  status: string;
  list: { id: string; name: string };
  subscribedAt: string;
  createdAt: string;
}

interface CampaignStats {
  campaignId: string;
  total: number;
  sent: number;
  opened: number;
  clicked: number;
  bounced: number;
  error: number;
  delivered: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
  deliveryRate: number;
}

/* ---------- Status helpers ---------- */

const statusLabels: Record<string, string> = {
  draft: 'Concept',
  sending: 'Wordt verzonden',
  sent: 'Verzonden',
  cancelled: 'Geannuleerd',
};

const statusColors: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300',
  sending: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
  sent: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  cancelled: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
};

/* ---------- Main Page ---------- */

export default function EmailMarketingPage() {
  const [activeTab, setActiveTab] = useState('campagnes');

  return (
    <div className="p-[1.5rem] max-w-[80rem] mx-auto space-y-[1.5rem]">
      <div className="flex items-center gap-[0.75rem]">
        <Mail className="h-[2rem] w-[2rem] text-primary" />
        <div>
          <h1 className="text-[1.5rem] font-bold">E-mail Marketing</h1>
          <p className="text-[0.875rem] text-muted-foreground">
            Ontwerp, verstuur en volg e-mailcampagnes
          </p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="campagnes">Campagnes</TabsTrigger>
          <TabsTrigger value="contactlijsten">Contactlijsten</TabsTrigger>
        </TabsList>

        <TabsContent value="campagnes" className="mt-[1rem]">
          <CampaignesTab />
        </TabsContent>

        <TabsContent value="contactlijsten" className="mt-[1rem]">
          <ContactlijstenTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ---------- Campagnes Tab ---------- */

function CampaignesTab() {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<string | null>(null);

  const { data: campaigns = [], isLoading } = useQuery<EmailCampaign[]>({
    queryKey: ['email-campaigns'],
    queryFn: () => fetch('/api/email-marketing/campaigns').then((r) => r.json()),
  });

  const { data: lists = [] } = useQuery<ContactList[]>({
    queryKey: ['contact-lists'],
    queryFn: () => fetch('/api/email-marketing/lists').then((r) => r.json()),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/email-marketing/campaigns/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['email-campaigns'] }),
  });

  const sendMutation = useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/email-marketing/campaigns/${id}/send`, { method: 'POST' }).then((r) => {
        if (!r.ok) return r.json().then((d) => Promise.reject(d));
        return r.json();
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-campaigns'] });
      setSelectedCampaign(null);
    },
  });

  if (selectedCampaign) {
    return (
      <CampaignDetail
        campaignId={selectedCampaign}
        onBack={() => setSelectedCampaign(null)}
        onSend={(id) => sendMutation.mutate(id)}
        isSending={sendMutation.isPending}
      />
    );
  }

  return (
    <div className="space-y-[1rem]">
      <div className="flex justify-between items-center">
        <p className="text-[0.875rem] text-muted-foreground">
          {campaigns.length} campagne{campaigns.length !== 1 ? 's' : ''}
        </p>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="h-[1rem] w-[1rem] mr-[0.5rem]" />
          Nieuwe Campagne
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-[4rem]">
          <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
        </div>
      ) : campaigns.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-[4rem] text-center">
            <Mail className="h-[3rem] w-[3rem] text-muted-foreground mb-[1rem]" />
            <h3 className="text-[1.125rem] font-semibold">Geen campagnes</h3>
            <p className="text-[0.875rem] text-muted-foreground mt-[0.5rem]">
              Maak je eerste e-mailcampagne aan om te beginnen.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-[1rem] md:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((campaign) => (
            <Card
              key={campaign.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => setSelectedCampaign(campaign.id)}
            >
              <CardHeader className="pb-[0.5rem]">
                <div className="flex justify-between items-start">
                  <CardTitle className="text-[1rem] line-clamp-1">{campaign.name}</CardTitle>
                  <Badge className={statusColors[campaign.status] ?? ''}>
                    {statusLabels[campaign.status] ?? campaign.status}
                  </Badge>
                </div>
                <CardDescription className="line-clamp-1">
                  {campaign.subject}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-[1rem] text-[0.8125rem] text-muted-foreground">
                  {campaign.contactList && (
                    <span className="flex items-center gap-[0.25rem]">
                      <Users className="h-[0.875rem] w-[0.875rem]" />
                      {campaign.contactList.name}
                    </span>
                  )}
                  {campaign.sentDate && (
                    <span className="flex items-center gap-[0.25rem]">
                      <Send className="h-[0.875rem] w-[0.875rem]" />
                      {new Date(campaign.sentDate).toLocaleDateString('nl-NL')}
                    </span>
                  )}
                  {campaign._count && campaign._count.traces > 0 && (
                    <span className="flex items-center gap-[0.25rem]">
                      <BarChart3 className="h-[0.875rem] w-[0.875rem]" />
                      {campaign._count.traces} verzonden
                    </span>
                  )}
                </div>
                <div className="flex gap-[0.5rem] mt-[0.75rem]">
                  {campaign.status === 'draft' && (
                    <>
                      <Button
                        size="sm"
                        variant="default"
                        onClick={(e) => {
                          e.stopPropagation();
                          sendMutation.mutate(campaign.id);
                        }}
                        disabled={sendMutation.isPending || !campaign.contactListId}
                      >
                        <Send className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                        Verstuur
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm('Weet je zeker dat je deze campagne wilt verwijderen?')) {
                            deleteMutation.mutate(campaign.id);
                          }
                        }}
                      >
                        <Trash2 className="h-[0.75rem] w-[0.75rem]" />
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Campaign Dialog */}
      <CreateCampaignDialog
        open={showCreate}
        onOpenChange={setShowCreate}
        lists={lists}
      />
    </div>
  );
}

/* ---------- Campaign Detail ---------- */

function CampaignDetail({
  campaignId,
  onBack,
  onSend,
  isSending,
}: {
  campaignId: string;
  onBack: () => void;
  onSend: (id: string) => void;
  isSending: boolean;
}) {
  const { data: campaign } = useQuery<EmailCampaign>({
    queryKey: ['email-campaign', campaignId],
    queryFn: () => fetch(`/api/email-marketing/campaigns/${campaignId}`).then((r) => r.json()),
  });

  const { data: stats } = useQuery<CampaignStats>({
    queryKey: ['email-campaign-stats', campaignId],
    queryFn: () => fetch(`/api/email-marketing/campaigns/${campaignId}/stats`).then((r) => r.json()),
    enabled: campaign?.status === 'sent' || campaign?.status === 'sending',
  });

  if (!campaign) {
    return (
      <div className="flex items-center justify-center py-[4rem]">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-[1.5rem]">
      <div className="flex items-center gap-[0.75rem]">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-[1rem] w-[1rem] mr-[0.5rem]" />
          Terug
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-[0.75rem]">
            <h2 className="text-[1.25rem] font-bold">{campaign.name}</h2>
            <Badge className={statusColors[campaign.status] ?? ''}>
              {statusLabels[campaign.status] ?? campaign.status}
            </Badge>
          </div>
          <p className="text-[0.875rem] text-muted-foreground">{campaign.subject}</p>
        </div>
        {campaign.status === 'draft' && (
          <Button onClick={() => onSend(campaign.id)} disabled={isSending || !campaign.contactListId}>
            {isSending ? (
              <Loader2 className="h-[1rem] w-[1rem] mr-[0.5rem] animate-spin" />
            ) : (
              <Send className="h-[1rem] w-[1rem] mr-[0.5rem]" />
            )}
            Verstuur Campagne
          </Button>
        )}
      </div>

      {/* Stats cards (shown when sent) */}
      {stats && stats.total > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-[1rem]">
          <StatCard
            label="Verzonden"
            value={stats.total}
            icon={<Send className="h-[1.25rem] w-[1.25rem]" />}
            color="text-blue-600"
          />
          <StatCard
            label="Geopend"
            value={`${stats.openRate}%`}
            subtitle={`${stats.opened + stats.clicked} van ${stats.total}`}
            icon={<Eye className="h-[1.25rem] w-[1.25rem]" />}
            color="text-green-600"
          />
          <StatCard
            label="Geklik"
            value={`${stats.clickRate}%`}
            subtitle={`${stats.clicked} van ${stats.total}`}
            icon={<MousePointer className="h-[1.25rem] w-[1.25rem]" />}
            color="text-purple-600"
          />
          <StatCard
            label="Bounced"
            value={`${stats.bounceRate}%`}
            subtitle={`${stats.bounced} van ${stats.total}`}
            icon={<AlertTriangle className="h-[1.25rem] w-[1.25rem]" />}
            color="text-orange-600"
          />
          <StatCard
            label="Afgeleverd"
            value={`${stats.deliveryRate}%`}
            subtitle={`${stats.delivered} van ${stats.total}`}
            icon={<BarChart3 className="h-[1.25rem] w-[1.25rem]" />}
            color="text-emerald-600"
          />
        </div>
      )}

      {/* Campaign info */}
      <div className="grid md:grid-cols-2 gap-[1rem]">
        <Card>
          <CardHeader>
            <CardTitle className="text-[1rem]">Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-[0.75rem] text-[0.875rem]">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Onderwerp</span>
              <span className="font-medium">{campaign.subject}</span>
            </div>
            {campaign.contactList && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Contactlijst</span>
                <span className="font-medium">{campaign.contactList.name}</span>
              </div>
            )}
            {campaign.senderName && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Afzender</span>
                <span className="font-medium">{campaign.senderName}</span>
              </div>
            )}
            {campaign.replyTo && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Antwoord naar</span>
                <span className="font-medium">{campaign.replyTo}</span>
              </div>
            )}
            {campaign.scheduledDate && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gepland</span>
                <span className="font-medium">
                  {new Date(campaign.scheduledDate).toLocaleString('nl-NL')}
                </span>
              </div>
            )}
            {campaign.sentDate && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Verzonden op</span>
                <span className="font-medium">
                  {new Date(campaign.sentDate).toLocaleString('nl-NL')}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-[1rem]">Voorbeeld</CardTitle>
          </CardHeader>
          <CardContent>
            {campaign.bodyHtml ? (
              <div
                className="border rounded-[var(--radius)] p-[1rem] max-h-[20rem] overflow-auto text-[0.875rem] bg-white dark:bg-gray-950"
                dangerouslySetInnerHTML={{ __html: campaign.bodyHtml }}
              />
            ) : (
              <p className="text-[0.875rem] text-muted-foreground italic">
                Geen inhoud ingesteld
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ---------- Stat Card ---------- */

function StatCard({
  label,
  value,
  subtitle,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <Card>
      <CardContent className="pt-[1rem] pb-[1rem]">
        <div className="flex items-center gap-[0.5rem] mb-[0.5rem]">
          <span className={color}>{icon}</span>
          <span className="text-[0.75rem] text-muted-foreground">{label}</span>
        </div>
        <p className="text-[1.5rem] font-bold">{value}</p>
        {subtitle && (
          <p className="text-[0.75rem] text-muted-foreground">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  );
}

/* ---------- Create Campaign Dialog ---------- */

function CreateCampaignDialog({
  open,
  onOpenChange,
  lists,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lists: ContactList[];
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: '',
    subject: '',
    bodyHtml: '',
    contactListId: '',
    senderName: '',
    replyTo: '',
    scheduledDate: '',
  });

  const createMutation = useMutation({
    mutationFn: (data: typeof form) =>
      fetch('/api/email-marketing/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          contactListId: data.contactListId || null,
          scheduledDate: data.scheduledDate || null,
          replyTo: data.replyTo || null,
          senderName: data.senderName || null,
        }),
      }).then((r) => {
        if (!r.ok) return r.json().then((d) => Promise.reject(d));
        return r.json();
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-campaigns'] });
      onOpenChange(false);
      setForm({ name: '', subject: '', bodyHtml: '', contactListId: '', senderName: '', replyTo: '', scheduledDate: '' });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[36rem]">
        <DialogHeader>
          <DialogTitle>Nieuwe Campagne</DialogTitle>
          <DialogDescription>Maak een nieuwe e-mailcampagne aan.</DialogDescription>
        </DialogHeader>

        <div className="space-y-[1rem]">
          <div>
            <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Naam</label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Bijvoorbeeld: Nieuwsbrief april"
            />
          </div>

          <div>
            <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Onderwerp</label>
            <Input
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Het onderwerp van je e-mail"
            />
          </div>

          <div>
            <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Contactlijst</label>
            <Select
              value={form.contactListId}
              onValueChange={(v) => setForm({ ...form, contactListId: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecteer een lijst" />
              </SelectTrigger>
              <SelectContent>
                {lists.map((list) => (
                  <SelectItem key={list.id} value={list.id}>
                    {list.name} ({list._count.contacts} contacten)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-[0.875rem] font-medium mb-[0.25rem] block">
              Inhoud (HTML)
            </label>
            <Textarea
              value={form.bodyHtml}
              onChange={(e) => setForm({ ...form, bodyHtml: e.target.value })}
              placeholder="<h1>Hallo!</h1><p>Dit is je nieuwsbrief...</p>"
              rows={6}
            />
          </div>

          <div className="grid grid-cols-2 gap-[0.75rem]">
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">
                Afzendernaam
              </label>
              <Input
                value={form.senderName}
                onChange={(e) => setForm({ ...form, senderName: e.target.value })}
                placeholder="Optioneel"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">
                Antwoord e-mail
              </label>
              <Input
                value={form.replyTo}
                onChange={(e) => setForm({ ...form, replyTo: e.target.value })}
                placeholder="reply@voorbeeld.nl"
              />
            </div>
          </div>

          <div>
            <label className="text-[0.875rem] font-medium mb-[0.25rem] block">
              <Calendar className="h-[0.875rem] w-[0.875rem] inline mr-[0.25rem]" />
              Inplannen (optioneel)
            </label>
            <Input
              type="datetime-local"
              value={form.scheduledDate}
              onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuleren
          </Button>
          <Button
            onClick={() => createMutation.mutate(form)}
            disabled={createMutation.isPending || !form.name || !form.subject}
          >
            {createMutation.isPending ? (
              <Loader2 className="h-[1rem] w-[1rem] mr-[0.5rem] animate-spin" />
            ) : (
              <Plus className="h-[1rem] w-[1rem] mr-[0.5rem]" />
            )}
            Aanmaken
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Contactlijsten Tab ---------- */

function ContactlijstenTab() {
  const queryClient = useQueryClient();
  const [showCreateList, setShowCreateList] = useState(false);
  const [selectedList, setSelectedList] = useState<string | null>(null);
  const [newListName, setNewListName] = useState('');
  const [newListDescription, setNewListDescription] = useState('');
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContactEmail, setNewContactEmail] = useState('');
  const [newContactName, setNewContactName] = useState('');

  const { data: lists = [], isLoading } = useQuery<ContactList[]>({
    queryKey: ['contact-lists'],
    queryFn: () => fetch('/api/email-marketing/lists').then((r) => r.json()),
  });

  const { data: contacts = [] } = useQuery<EmailContact[]>({
    queryKey: ['email-contacts', selectedList],
    queryFn: () =>
      fetch(`/api/email-marketing/contacts?listId=${selectedList}`).then((r) => r.json()),
    enabled: !!selectedList,
  });

  const createListMutation = useMutation({
    mutationFn: () =>
      fetch('/api/email-marketing/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newListName, description: newListDescription || null }),
      }).then((r) => {
        if (!r.ok) return r.json().then((d) => Promise.reject(d));
        return r.json();
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact-lists'] });
      setShowCreateList(false);
      setNewListName('');
      setNewListDescription('');
    },
  });

  const addContactMutation = useMutation({
    mutationFn: () =>
      fetch('/api/email-marketing/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newContactEmail,
          name: newContactName || null,
          listId: selectedList,
        }),
      }).then((r) => {
        if (!r.ok) return r.json().then((d) => Promise.reject(d));
        return r.json();
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-contacts', selectedList] });
      queryClient.invalidateQueries({ queryKey: ['contact-lists'] });
      setShowAddContact(false);
      setNewContactEmail('');
      setNewContactName('');
    },
  });

  return (
    <div className="space-y-[1rem]">
      <div className="flex justify-between items-center">
        <p className="text-[0.875rem] text-muted-foreground">
          {lists.length} contactlijst{lists.length !== 1 ? 'en' : ''}
        </p>
        <Button onClick={() => setShowCreateList(true)}>
          <Plus className="h-[1rem] w-[1rem] mr-[0.5rem]" />
          Nieuwe Lijst
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-[4rem]">
          <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid md:grid-cols-3 gap-[1rem]">
          {/* Lists column */}
          <div className="space-y-[0.5rem]">
            {lists.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-[3rem] text-center">
                  <Users className="h-[2rem] w-[2rem] text-muted-foreground mb-[0.75rem]" />
                  <p className="text-[0.875rem] text-muted-foreground">
                    Nog geen contactlijsten
                  </p>
                </CardContent>
              </Card>
            ) : (
              lists.map((list) => (
                <Card
                  key={list.id}
                  className={`cursor-pointer transition-shadow hover:shadow-md ${
                    selectedList === list.id ? 'ring-2 ring-primary' : ''
                  }`}
                  onClick={() => setSelectedList(list.id)}
                >
                  <CardHeader className="pb-[0.25rem]">
                    <CardTitle className="text-[0.9375rem]">{list.name}</CardTitle>
                    {list.description && (
                      <CardDescription className="text-[0.8125rem] line-clamp-1">
                        {list.description}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="pb-[0.75rem]">
                    <div className="flex gap-[1rem] text-[0.8125rem] text-muted-foreground">
                      <span className="flex items-center gap-[0.25rem]">
                        <Users className="h-[0.75rem] w-[0.75rem]" />
                        {list._count.contacts} contacten
                      </span>
                      <span className="flex items-center gap-[0.25rem]">
                        <Mail className="h-[0.75rem] w-[0.75rem]" />
                        {list._count.campaigns} campagnes
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          {/* Contacts column */}
          <div className="md:col-span-2">
            {selectedList ? (
              <Card>
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-[1rem]">
                      Contacten ({contacts.length})
                    </CardTitle>
                    <Button size="sm" onClick={() => setShowAddContact(true)}>
                      <Plus className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
                      Contact Toevoegen
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {contacts.length === 0 ? (
                    <p className="text-[0.875rem] text-muted-foreground text-center py-[2rem]">
                      Nog geen contacten in deze lijst
                    </p>
                  ) : (
                    <div className="space-y-[0.25rem]">
                      <div className="grid grid-cols-3 gap-[0.5rem] text-[0.75rem] font-medium text-muted-foreground uppercase tracking-wide py-[0.5rem] border-b">
                        <span>E-mail</span>
                        <span>Naam</span>
                        <span>Status</span>
                      </div>
                      {contacts.map((contact) => (
                        <div
                          key={contact.id}
                          className="grid grid-cols-3 gap-[0.5rem] text-[0.875rem] py-[0.5rem] border-b border-border/50"
                        >
                          <span className="truncate">{contact.email}</span>
                          <span className="truncate text-muted-foreground">
                            {contact.name || '-'}
                          </span>
                          <Badge
                            variant="secondary"
                            className="w-fit text-[0.75rem]"
                          >
                            {contact.status === 'subscribed'
                              ? 'Abonnee'
                              : contact.status === 'unsubscribed'
                                ? 'Uitgeschreven'
                                : 'Bounced'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-[4rem] text-center">
                  <Users className="h-[2rem] w-[2rem] text-muted-foreground mb-[0.75rem]" />
                  <p className="text-[0.875rem] text-muted-foreground">
                    Selecteer een contactlijst om de contacten te bekijken
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Create List Dialog */}
      <Dialog open={showCreateList} onOpenChange={setShowCreateList}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nieuwe Contactlijst</DialogTitle>
            <DialogDescription>
              Maak een nieuwe lijst aan om contacten te groeperen.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-[1rem]">
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Naam</label>
              <Input
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="Bijvoorbeeld: Nieuwsbrief abonnees"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">
                Beschrijving (optioneel)
              </label>
              <Input
                value={newListDescription}
                onChange={(e) => setNewListDescription(e.target.value)}
                placeholder="Korte beschrijving van deze lijst"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateList(false)}>
              Annuleren
            </Button>
            <Button
              onClick={() => createListMutation.mutate()}
              disabled={createListMutation.isPending || !newListName.trim()}
            >
              {createListMutation.isPending ? (
                <Loader2 className="h-[1rem] w-[1rem] mr-[0.5rem] animate-spin" />
              ) : (
                <Plus className="h-[1rem] w-[1rem] mr-[0.5rem]" />
              )}
              Aanmaken
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Contact Dialog */}
      <Dialog open={showAddContact} onOpenChange={setShowAddContact}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Contact Toevoegen</DialogTitle>
            <DialogDescription>
              Voeg een nieuw e-mailadres toe aan deze lijst.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-[1rem]">
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">
                E-mailadres
              </label>
              <Input
                type="email"
                value={newContactEmail}
                onChange={(e) => setNewContactEmail(e.target.value)}
                placeholder="naam@voorbeeld.nl"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">
                Naam (optioneel)
              </label>
              <Input
                value={newContactName}
                onChange={(e) => setNewContactName(e.target.value)}
                placeholder="Volledige naam"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddContact(false)}>
              Annuleren
            </Button>
            <Button
              onClick={() => addContactMutation.mutate()}
              disabled={addContactMutation.isPending || !newContactEmail.trim()}
            >
              {addContactMutation.isPending ? (
                <Loader2 className="h-[1rem] w-[1rem] mr-[0.5rem] animate-spin" />
              ) : (
                <Plus className="h-[1rem] w-[1rem] mr-[0.5rem]" />
              )}
              Toevoegen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
