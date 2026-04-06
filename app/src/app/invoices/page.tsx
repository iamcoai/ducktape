'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
  Plus,
  Trash2,
  Loader2,
  Receipt,
  Euro,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
  Send,
  X,
  CreditCard,
} from 'lucide-react';

/* ---------- Types ---------- */
interface InvoiceLine {
  id?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxPercent: number;
  subtotal: number;
}

interface Payment {
  id: string;
  amount: number;
  date: string;
  method: string;
  reference: string | null;
  status: string;
}

interface Invoice {
  id: string;
  number: string;
  type: string;
  status: string;
  customerName: string;
  customerEmail: string | null;
  customerAddress: string | null;
  date: string;
  dueDate: string | null;
  amountUntaxed: number;
  amountTax: number;
  amountTotal: number;
  currency: string;
  notes: string | null;
  lines: InvoiceLine[];
  payments: Payment[];
  user: { id: string; name: string | null; email: string };
}

interface Stats {
  totalOutstanding: number;
  paidThisMonth: number;
  overdueCount: number;
  totalDraft: number;
  totalPosted: number;
  totalPaid: number;
}

/* ---------- Status badge helpers ---------- */
const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  draft: { label: 'Concept', variant: 'secondary' },
  posted: { label: 'Verstuurd', variant: 'default' },
  paid: { label: 'Betaald', variant: 'outline' },
  cancelled: { label: 'Geannuleerd', variant: 'destructive' },
};

function StatusBadge({ status, dueDate }: { status: string; dueDate: string | null }) {
  // Check if overdue (posted + past due date)
  if (status === 'posted' && dueDate && new Date(dueDate) < new Date()) {
    return <Badge variant="destructive">Verlopen</Badge>;
  }
  const config = statusConfig[status] || { label: status, variant: 'secondary' as const };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

function formatCurrency(amount: number, currency: string = 'EUR') {
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency }).format(amount);
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('nl-NL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/* ---------- Empty line factory ---------- */
function emptyLine(): InvoiceLine {
  return { description: '', quantity: 1, unitPrice: 0, taxPercent: 21, subtotal: 0 };
}

/* ======================================================================== */
/*  Main Page Component                                                     */
/* ======================================================================== */
export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  // Detail view
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    customerAddress: '',
    dueDate: '',
    notes: '',
    type: 'invoice',
  });
  const [formLines, setFormLines] = useState<InvoiceLine[]>([emptyLine()]);

  // Payment dialog
  const [payOpen, setPayOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payForm, setPayForm] = useState({ amount: 0, method: 'bank', reference: '' });

  const fetchData = useCallback(async () => {
    try {
      const [invRes, statsRes] = await Promise.all([
        fetch('/api/invoices').then(r => r.json()),
        fetch('/api/invoices/stats').then(r => r.json()),
      ]);
      setInvoices(invRes);
      setStats(statsRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* --- Create invoice --- */
  const handleCreate = async () => {
    if (!form.customerName || formLines.length === 0) return;
    const validLines = formLines.filter(l => l.description && l.quantity > 0);
    if (validLines.length === 0) return;

    setCreating(true);
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          customerEmail: form.customerEmail || null,
          customerAddress: form.customerAddress || null,
          dueDate: form.dueDate || null,
          notes: form.notes || null,
          lines: validLines.map(l => ({
            description: l.description,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            taxPercent: l.taxPercent,
          })),
        }),
      });
      if (res.ok) {
        setCreateOpen(false);
        setForm({ customerName: '', customerEmail: '', customerAddress: '', dueDate: '', notes: '', type: 'invoice' });
        setFormLines([emptyLine()]);
        fetchData();
      }
    } finally {
      setCreating(false);
    }
  };

  /* --- Update line in form --- */
  const updateLine = (index: number, field: keyof InvoiceLine, value: string | number) => {
    setFormLines(prev => {
      const updated = [...prev];
      const line = { ...updated[index], [field]: value };
      line.subtotal = line.quantity * line.unitPrice;
      updated[index] = line;
      return updated;
    });
  };

  /* --- Calculate form totals --- */
  const formSubtotal = formLines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  const formTax = formLines.reduce((s, l) => s + l.quantity * l.unitPrice * (l.taxPercent / 100), 0);
  const formTotal = formSubtotal + formTax;

  /* --- Status update --- */
  const updateStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/invoices/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      fetchData();
      if (selectedInvoice?.id === id) {
        const updated = await res.json();
        setSelectedInvoice(updated);
      }
    }
  };

  /* --- Register payment --- */
  const handlePay = async () => {
    if (!selectedInvoice || payForm.amount <= 0) return;
    setPaying(true);
    try {
      const res = await fetch(`/api/invoices/${selectedInvoice.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: payForm.amount,
          method: payForm.method,
          reference: payForm.reference || null,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSelectedInvoice(data.invoice);
        setPayOpen(false);
        setPayForm({ amount: 0, method: 'bank', reference: '' });
        fetchData();
      }
    } finally {
      setPaying(false);
    }
  };

  /* --- Delete invoice --- */
  const handleDelete = async (id: string) => {
    if (!confirm('Weet je zeker dat je deze conceptfactuur wilt verwijderen?')) return;
    const res = await fetch(`/api/invoices/${id}`, { method: 'DELETE' });
    if (res.ok) {
      if (selectedInvoice?.id === id) setSelectedInvoice(null);
      fetchData();
    }
  };

  /* --- Filtered invoices --- */
  const filtered = invoices.filter(inv => {
    if (filterStatus !== 'all' && filterStatus !== 'overdue' && inv.status !== filterStatus) return false;
    if (filterStatus === 'overdue' && !(inv.status === 'posted' && inv.dueDate && new Date(inv.dueDate) < new Date())) return false;
    if (search) {
      const q = search.toLowerCase();
      return inv.number.toLowerCase().includes(q) || inv.customerName.toLowerCase().includes(q);
    }
    return true;
  });

  /* --- Detail view --- */
  if (selectedInvoice) {
    const totalPaid = selectedInvoice.payments
      .filter(p => p.status === 'confirmed')
      .reduce((s, p) => s + p.amount, 0);
    const remaining = Math.max(0, selectedInvoice.amountTotal - totalPaid);

    return (
      <div className="space-y-[1.5rem]">
        <div className="flex items-center gap-[0.75rem]">
          <Button variant="ghost" size="icon" onClick={() => setSelectedInvoice(null)}>
            <ArrowLeft className="h-[1.25rem] w-[1.25rem]" />
          </Button>
          <div className="flex-1">
            <h1 className="text-[1.5rem] font-bold">{selectedInvoice.number}</h1>
            <p className="text-[0.875rem] text-muted-foreground">{selectedInvoice.customerName}</p>
          </div>
          <StatusBadge status={selectedInvoice.status} dueDate={selectedInvoice.dueDate} />

          {/* Action buttons */}
          {selectedInvoice.status === 'draft' && (
            <>
              <Button size="sm" onClick={() => updateStatus(selectedInvoice.id, 'posted')}>
                <Send className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Versturen
              </Button>
              <Button size="sm" variant="destructive" onClick={() => handleDelete(selectedInvoice.id)}>
                <Trash2 className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Verwijderen
              </Button>
            </>
          )}
          {selectedInvoice.status === 'posted' && (
            <>
              <Button size="sm" onClick={() => {
                setPayForm({ amount: remaining, method: 'bank', reference: '' });
                setPayOpen(true);
              }}>
                <CreditCard className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Betaling registreren
              </Button>
              <Button size="sm" variant="outline" onClick={() => updateStatus(selectedInvoice.id, 'cancelled')}>
                <X className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Annuleren
              </Button>
            </>
          )}
        </div>

        {/* Invoice meta */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-[1rem]">
          <Card>
            <CardContent className="pt-[1rem]">
              <p className="text-[0.75rem] text-muted-foreground">Factuurdatum</p>
              <p className="text-[0.875rem] font-medium">{formatDate(selectedInvoice.date)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-[1rem]">
              <p className="text-[0.75rem] text-muted-foreground">Vervaldatum</p>
              <p className="text-[0.875rem] font-medium">
                {selectedInvoice.dueDate ? formatDate(selectedInvoice.dueDate) : '-'}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-[1rem]">
              <p className="text-[0.75rem] text-muted-foreground">Totaal</p>
              <p className="text-[0.875rem] font-bold">{formatCurrency(selectedInvoice.amountTotal)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-[1rem]">
              <p className="text-[0.75rem] text-muted-foreground">Openstaand</p>
              <p className="text-[0.875rem] font-bold text-orange-600">{formatCurrency(remaining)}</p>
            </CardContent>
          </Card>
        </div>

        {/* Invoice lines table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[1rem]">Factuurregels</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-[0.875rem]">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-[0.5rem] font-medium">Omschrijving</th>
                    <th className="pb-[0.5rem] font-medium text-right">Aantal</th>
                    <th className="pb-[0.5rem] font-medium text-right">Prijs</th>
                    <th className="pb-[0.5rem] font-medium text-right">BTW %</th>
                    <th className="pb-[0.5rem] font-medium text-right">Subtotaal</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedInvoice.lines.map((line, i) => (
                    <tr key={line.id || i} className="border-b last:border-0">
                      <td className="py-[0.5rem]">{line.description}</td>
                      <td className="py-[0.5rem] text-right">{line.quantity}</td>
                      <td className="py-[0.5rem] text-right">{formatCurrency(line.unitPrice)}</td>
                      <td className="py-[0.5rem] text-right">{line.taxPercent}%</td>
                      <td className="py-[0.5rem] text-right">{formatCurrency(line.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="text-muted-foreground">
                    <td colSpan={4} className="pt-[0.75rem] text-right font-medium">Subtotaal excl. BTW</td>
                    <td className="pt-[0.75rem] text-right">{formatCurrency(selectedInvoice.amountUntaxed)}</td>
                  </tr>
                  <tr className="text-muted-foreground">
                    <td colSpan={4} className="text-right font-medium">BTW</td>
                    <td className="text-right">{formatCurrency(selectedInvoice.amountTax)}</td>
                  </tr>
                  <tr className="font-bold">
                    <td colSpan={4} className="pt-[0.25rem] text-right">Totaal</td>
                    <td className="pt-[0.25rem] text-right">{formatCurrency(selectedInvoice.amountTotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Payments */}
        {selectedInvoice.payments.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-[1rem]">Betalingen</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-[0.875rem]">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="pb-[0.5rem] font-medium">Datum</th>
                      <th className="pb-[0.5rem] font-medium">Methode</th>
                      <th className="pb-[0.5rem] font-medium">Referentie</th>
                      <th className="pb-[0.5rem] font-medium text-right">Bedrag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedInvoice.payments.map(p => (
                      <tr key={p.id} className="border-b last:border-0">
                        <td className="py-[0.5rem]">{formatDate(p.date)}</td>
                        <td className="py-[0.5rem] capitalize">{p.method === 'bank' ? 'Bank' : p.method === 'cash' ? 'Contant' : 'Online'}</td>
                        <td className="py-[0.5rem]">{p.reference || '-'}</td>
                        <td className="py-[0.5rem] text-right font-medium text-green-600">{formatCurrency(p.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Notes */}
        {selectedInvoice.notes && (
          <Card>
            <CardHeader>
              <CardTitle className="text-[1rem]">Opmerkingen</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[0.875rem] text-muted-foreground whitespace-pre-wrap">{selectedInvoice.notes}</p>
            </CardContent>
          </Card>
        )}

        {/* Payment dialog */}
        <Dialog open={payOpen} onOpenChange={setPayOpen}>
          <DialogContent className="max-w-[28rem]">
            <DialogHeader>
              <DialogTitle>Betaling registreren</DialogTitle>
            </DialogHeader>
            <div className="space-y-[1rem]">
              <div>
                <label className="text-[0.875rem] font-medium">Bedrag</label>
                <Input
                  type="number"
                  step="0.01"
                  value={payForm.amount}
                  onChange={e => setPayForm(f => ({ ...f, amount: parseFloat(e.target.value) || 0 }))}
                />
              </div>
              <div>
                <label className="text-[0.875rem] font-medium">Methode</label>
                <Select value={payForm.method} onValueChange={v => setPayForm(f => ({ ...f, method: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bank">Bank</SelectItem>
                    <SelectItem value="cash">Contant</SelectItem>
                    <SelectItem value="online">Online</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[0.875rem] font-medium">Referentie</label>
                <Input
                  value={payForm.reference}
                  onChange={e => setPayForm(f => ({ ...f, reference: e.target.value }))}
                  placeholder="Betalingskenmerk"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPayOpen(false)}>Annuleren</Button>
              <Button onClick={handlePay} disabled={paying || payForm.amount <= 0}>
                {paying && <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" />}
                Bevestigen
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  /* ================================================================ */
  /*  List view                                                       */
  /* ================================================================ */
  return (
    <div className="space-y-[1.5rem]">
      <div className="flex items-center justify-between">
        <h1 className="text-[1.5rem] font-bold">Facturen</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-[0.375rem] h-[1rem] w-[1rem]" />
          Nieuwe Factuur
        </Button>
      </div>

      {/* Stats cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-[1rem]">
          <Card>
            <CardContent className="flex items-center gap-[0.75rem] pt-[1.25rem]">
              <div className="rounded-[var(--radius)] bg-orange-100 p-[0.625rem] dark:bg-orange-900/30">
                <Euro className="h-[1.25rem] w-[1.25rem] text-orange-600" />
              </div>
              <div>
                <p className="text-[0.75rem] text-muted-foreground">Openstaand</p>
                <p className="text-[1.25rem] font-bold">{formatCurrency(stats.totalOutstanding)}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-[0.75rem] pt-[1.25rem]">
              <div className="rounded-[var(--radius)] bg-green-100 p-[0.625rem] dark:bg-green-900/30">
                <CheckCircle2 className="h-[1.25rem] w-[1.25rem] text-green-600" />
              </div>
              <div>
                <p className="text-[0.75rem] text-muted-foreground">Betaald deze maand</p>
                <p className="text-[1.25rem] font-bold">{formatCurrency(stats.paidThisMonth)}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-[0.75rem] pt-[1.25rem]">
              <div className="rounded-[var(--radius)] bg-red-100 p-[0.625rem] dark:bg-red-900/30">
                <AlertTriangle className="h-[1.25rem] w-[1.25rem] text-red-600" />
              </div>
              <div>
                <p className="text-[0.75rem] text-muted-foreground">Verlopen</p>
                <p className="text-[1.25rem] font-bold">{stats.overdueCount}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-[0.75rem]">
        <Input
          placeholder="Zoek op nummer of klant..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="max-w-[20rem]"
        />
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[12rem]">
            <SelectValue placeholder="Alle statussen" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle statussen</SelectItem>
            <SelectItem value="draft">Concept</SelectItem>
            <SelectItem value="posted">Verstuurd</SelectItem>
            <SelectItem value="paid">Betaald</SelectItem>
            <SelectItem value="overdue">Verlopen</SelectItem>
            <SelectItem value="cancelled">Geannuleerd</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Invoice table */}
      {loading ? (
        <div className="flex items-center justify-center py-[4rem]">
          <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-[4rem] text-center">
            <Receipt className="h-[3rem] w-[3rem] text-muted-foreground mb-[1rem]" />
            <p className="text-[1rem] font-medium">Nog geen facturen</p>
            <p className="text-[0.875rem] text-muted-foreground mt-[0.25rem]">
              Maak je eerste factuur aan om te beginnen.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-[0.875rem]">
                <thead>
                  <tr className="border-b bg-muted/50 text-left text-muted-foreground">
                    <th className="px-[1rem] py-[0.75rem] font-medium">Nummer</th>
                    <th className="px-[1rem] py-[0.75rem] font-medium">Klant</th>
                    <th className="px-[1rem] py-[0.75rem] font-medium hidden sm:table-cell">Datum</th>
                    <th className="px-[1rem] py-[0.75rem] font-medium hidden md:table-cell">Vervaldatum</th>
                    <th className="px-[1rem] py-[0.75rem] font-medium text-right">Bedrag</th>
                    <th className="px-[1rem] py-[0.75rem] font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(inv => (
                    <tr
                      key={inv.id}
                      className="border-b last:border-0 cursor-pointer hover:bg-muted/30 transition-colors"
                      onClick={() => setSelectedInvoice(inv)}
                    >
                      <td className="px-[1rem] py-[0.75rem] font-mono text-[0.8125rem]">{inv.number}</td>
                      <td className="px-[1rem] py-[0.75rem]">{inv.customerName}</td>
                      <td className="px-[1rem] py-[0.75rem] hidden sm:table-cell text-muted-foreground">
                        {formatDate(inv.date)}
                      </td>
                      <td className="px-[1rem] py-[0.75rem] hidden md:table-cell text-muted-foreground">
                        {inv.dueDate ? formatDate(inv.dueDate) : '-'}
                      </td>
                      <td className="px-[1rem] py-[0.75rem] text-right font-medium">
                        {formatCurrency(inv.amountTotal)}
                      </td>
                      <td className="px-[1rem] py-[0.75rem]">
                        <StatusBadge status={inv.status} dueDate={inv.dueDate} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Invoice Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-[48rem] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nieuwe Factuur</DialogTitle>
          </DialogHeader>

          <div className="space-y-[1.25rem]">
            {/* Type + Customer */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-[1rem]">
              <div>
                <label className="text-[0.875rem] font-medium">Type</label>
                <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="invoice">Factuur</SelectItem>
                    <SelectItem value="bill">Inkoopfactuur</SelectItem>
                    <SelectItem value="credit_note">Creditnota</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[0.875rem] font-medium">Klantnaam *</label>
                <Input
                  value={form.customerName}
                  onChange={e => setForm(f => ({ ...f, customerName: e.target.value }))}
                  placeholder="Naam van de klant"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-[1rem]">
              <div>
                <label className="text-[0.875rem] font-medium">E-mail</label>
                <Input
                  type="email"
                  value={form.customerEmail}
                  onChange={e => setForm(f => ({ ...f, customerEmail: e.target.value }))}
                  placeholder="klant@voorbeeld.nl"
                />
              </div>
              <div>
                <label className="text-[0.875rem] font-medium">Vervaldatum</label>
                <Input
                  type="date"
                  value={form.dueDate}
                  onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="text-[0.875rem] font-medium">Adres</label>
              <Input
                value={form.customerAddress}
                onChange={e => setForm(f => ({ ...f, customerAddress: e.target.value }))}
                placeholder="Straat 1, 1234 AB Stad"
              />
            </div>

            {/* Invoice Lines */}
            <div>
              <div className="flex items-center justify-between mb-[0.5rem]">
                <label className="text-[0.875rem] font-medium">Factuurregels</label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFormLines(prev => [...prev, emptyLine()])}
                >
                  <Plus className="mr-[0.25rem] h-[0.875rem] w-[0.875rem]" />
                  Regel toevoegen
                </Button>
              </div>

              <div className="space-y-[0.5rem]">
                {formLines.map((line, i) => (
                  <div key={i} className="grid grid-cols-12 gap-[0.5rem] items-end">
                    <div className="col-span-5">
                      {i === 0 && <label className="text-[0.75rem] text-muted-foreground">Omschrijving</label>}
                      <Input
                        value={line.description}
                        onChange={e => updateLine(i, 'description', e.target.value)}
                        placeholder="Product of dienst"
                      />
                    </div>
                    <div className="col-span-2">
                      {i === 0 && <label className="text-[0.75rem] text-muted-foreground">Aantal</label>}
                      <Input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={line.quantity}
                        onChange={e => updateLine(i, 'quantity', parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div className="col-span-2">
                      {i === 0 && <label className="text-[0.75rem] text-muted-foreground">Prijs</label>}
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitPrice}
                        onChange={e => updateLine(i, 'unitPrice', parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div className="col-span-2">
                      {i === 0 && <label className="text-[0.75rem] text-muted-foreground">BTW %</label>}
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={line.taxPercent}
                        onChange={e => updateLine(i, 'taxPercent', parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div className="col-span-1 flex justify-center">
                      {formLines.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-[2rem] w-[2rem]"
                          onClick={() => setFormLines(prev => prev.filter((_, j) => j !== i))}
                        >
                          <Trash2 className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="mt-[1rem] flex flex-col items-end gap-[0.25rem] text-[0.875rem]">
                <div className="flex gap-[2rem]">
                  <span className="text-muted-foreground">Subtotaal:</span>
                  <span>{formatCurrency(formSubtotal)}</span>
                </div>
                <div className="flex gap-[2rem]">
                  <span className="text-muted-foreground">BTW:</span>
                  <span>{formatCurrency(formTax)}</span>
                </div>
                <div className="flex gap-[2rem] font-bold text-[1rem]">
                  <span>Totaal:</span>
                  <span>{formatCurrency(formTotal)}</span>
                </div>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="text-[0.875rem] font-medium">Opmerkingen</label>
              <Input
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="Optionele opmerkingen"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Annuleren</Button>
            <Button
              onClick={handleCreate}
              disabled={creating || !form.customerName || formLines.every(l => !l.description)}
            >
              {creating && <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" />}
              Factuur aanmaken
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
