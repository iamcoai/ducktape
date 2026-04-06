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
  ShoppingCart,
  Euro,
  FileText,
  TrendingUp,
  ArrowLeft,
  Send,
  X,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';

/* ---------- Types ---------- */
interface SaleOrderLine {
  id?: string;
  productName: string;
  description: string | null;
  quantity: number;
  unitPrice: number;
  taxPercent: number;
  discount: number;
  subtotal: number;
}

interface SaleOrder {
  id: string;
  number: string;
  status: string;
  customerName: string;
  customerEmail: string | null;
  customerAddress: string | null;
  dateOrder: string;
  validityDate: string | null;
  paymentTerms: string | null;
  clientOrderRef: string | null;
  amountUntaxed: number;
  amountTax: number;
  amountTotal: number;
  currency: string;
  notes: string | null;
  invoiceId: string | null;
  lines: SaleOrderLine[];
  user: { id: string; name: string | null; email: string };
}

interface Stats {
  totalOrders: number;
  confirmedCount: number;
  confirmedRevenue: number;
  quotationCount: number;
  quotationValue: number;
  thisMonthRevenue: number;
}

/* ---------- Status badge helpers (Odoo statusbar_visible pattern) ---------- */
const statusConfig: Record<
  string,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  draft: { label: 'Offerte', variant: 'secondary' },
  sent: { label: 'Verstuurd', variant: 'default' },
  confirmed: { label: 'Bevestigd', variant: 'outline' },
  done: { label: 'Afgerond', variant: 'outline' },
  cancelled: { label: 'Geannuleerd', variant: 'destructive' },
};

function StatusBadge({ status }: { status: string }) {
  const config = statusConfig[status] || {
    label: status,
    variant: 'secondary' as const,
  };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

function formatCurrency(amount: number, currency: string = 'EUR') {
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency }).format(
    amount
  );
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('nl-NL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/* ---------- Empty line factory ---------- */
function emptyLine(): SaleOrderLine {
  return {
    productName: '',
    description: null,
    quantity: 1,
    unitPrice: 0,
    taxPercent: 21,
    discount: 0,
    subtotal: 0,
  };
}

/* ======================================================================== */
/*  Main Page Component                                                     */
/* ======================================================================== */
export default function SalesPage() {
  const [orders, setOrders] = useState<SaleOrder[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  // Detail view
  const [selectedOrder, setSelectedOrder] = useState<SaleOrder | null>(null);

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    customerAddress: '',
    validityDate: '',
    paymentTerms: '',
    clientOrderRef: '',
    notes: '',
  });
  const [formLines, setFormLines] = useState<SaleOrderLine[]>([emptyLine()]);

  // Confirm action
  const [confirming, setConfirming] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [ordRes, statsRes] = await Promise.all([
        fetch('/api/sales').then((r) => r.json()),
        fetch('/api/sales/stats').then((r) => r.json()),
      ]);
      setOrders(ordRes);
      setStats(statsRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  /* --- Create sale order --- */
  const handleCreate = async () => {
    if (!form.customerName || formLines.length === 0) return;
    const validLines = formLines.filter(
      (l) => l.productName && l.quantity > 0
    );
    if (validLines.length === 0) return;

    setCreating(true);
    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: form.customerName,
          customerEmail: form.customerEmail || null,
          customerAddress: form.customerAddress || null,
          validityDate: form.validityDate || null,
          paymentTerms: form.paymentTerms || null,
          clientOrderRef: form.clientOrderRef || null,
          notes: form.notes || null,
          lines: validLines.map((l) => ({
            productName: l.productName,
            description: l.description || null,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            taxPercent: l.taxPercent,
            discount: l.discount,
          })),
        }),
      });
      if (res.ok) {
        setCreateOpen(false);
        setForm({
          customerName: '',
          customerEmail: '',
          customerAddress: '',
          validityDate: '',
          paymentTerms: '',
          clientOrderRef: '',
          notes: '',
        });
        setFormLines([emptyLine()]);
        fetchData();
      }
    } finally {
      setCreating(false);
    }
  };

  /* --- Update line in form --- */
  const updateLine = (
    index: number,
    field: keyof SaleOrderLine,
    value: string | number
  ) => {
    setFormLines((prev) => {
      const updated = [...prev];
      const line = { ...updated[index], [field]: value };
      line.subtotal =
        line.quantity * line.unitPrice * (1 - line.discount / 100);
      updated[index] = line;
      return updated;
    });
  };

  /* --- Calculate form totals (mirrors Odoo oe_subtotal_footer) --- */
  const formSubtotal = formLines.reduce(
    (s, l) => s + l.quantity * l.unitPrice * (1 - l.discount / 100),
    0
  );
  const formTax = formLines.reduce(
    (s, l) =>
      s +
      l.quantity *
        l.unitPrice *
        (1 - l.discount / 100) *
        (l.taxPercent / 100),
    0
  );
  const formTotal = formSubtotal + formTax;

  /* --- Status update (Odoo header button actions) --- */
  const updateStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/sales/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const updated = await res.json();
      fetchData();
      if (selectedOrder?.id === id) {
        setSelectedOrder(updated);
      }
    }
  };

  /* --- Confirm order (creates invoice) --- */
  const handleConfirm = async (id: string) => {
    setConfirming(true);
    try {
      const res = await fetch(`/api/sales/${id}/confirm`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setSelectedOrder(data.order);
        fetchData();
      } else {
        const err = await res.json();
        alert(err.error || 'Bevestigen mislukt');
      }
    } finally {
      setConfirming(false);
    }
  };

  /* --- Delete order --- */
  const handleDelete = async (id: string) => {
    if (
      !confirm(
        'Weet je zeker dat je deze offerte wilt verwijderen?'
      )
    )
      return;
    const res = await fetch(`/api/sales/${id}`, { method: 'DELETE' });
    if (res.ok) {
      if (selectedOrder?.id === id) setSelectedOrder(null);
      fetchData();
    }
  };

  /* --- Filtered orders (Odoo search view pattern) --- */
  const filtered = orders.filter((ord) => {
    if (filterStatus !== 'all' && ord.status !== filterStatus) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        ord.number.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        (ord.clientOrderRef?.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  /* ================================================================ */
  /*  Detail view — Odoo form view equivalent                         */
  /* ================================================================ */
  if (selectedOrder) {
    return (
      <div className="space-y-[1.5rem]">
        {/* Header — Odoo form header pattern */}
        <div className="flex items-center gap-[0.75rem] flex-wrap">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSelectedOrder(null)}
          >
            <ArrowLeft className="h-[1.25rem] w-[1.25rem]" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-[1.5rem] font-bold">
              {selectedOrder.number}
            </h1>
            <p className="text-[0.875rem] text-muted-foreground">
              {selectedOrder.customerName}
              {selectedOrder.clientOrderRef && (
                <span className="ml-[0.5rem]">
                  (Ref: {selectedOrder.clientOrderRef})
                </span>
              )}
            </p>
          </div>
          <StatusBadge status={selectedOrder.status} />

          {/* Odoo header buttons — state-dependent visibility */}
          {selectedOrder.status === 'draft' && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  updateStatus(selectedOrder.id, 'sent')
                }
              >
                <Send className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Versturen
              </Button>
              <Button
                size="sm"
                onClick={() => handleConfirm(selectedOrder.id)}
                disabled={confirming}
              >
                {confirming && (
                  <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" />
                )}
                <CheckCircle2 className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Bevestigen
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => handleDelete(selectedOrder.id)}
              >
                <Trash2 className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Verwijderen
              </Button>
            </>
          )}
          {selectedOrder.status === 'sent' && (
            <>
              <Button
                size="sm"
                onClick={() => handleConfirm(selectedOrder.id)}
                disabled={confirming}
              >
                {confirming && (
                  <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" />
                )}
                <CheckCircle2 className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Bevestigen
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  updateStatus(selectedOrder.id, 'cancelled')
                }
              >
                <X className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Annuleren
              </Button>
            </>
          )}
          {selectedOrder.status === 'confirmed' && (
            <>
              <Button
                size="sm"
                onClick={() =>
                  updateStatus(selectedOrder.id, 'done')
                }
              >
                <CheckCircle2 className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Afgerond
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  updateStatus(selectedOrder.id, 'cancelled')
                }
              >
                <X className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Annuleren
              </Button>
            </>
          )}
          {selectedOrder.status === 'cancelled' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                updateStatus(selectedOrder.id, 'draft')
              }
            >
              Terug naar offerte
            </Button>
          )}
        </div>

        {/* Order meta cards — Odoo group name="sale_header" pattern */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-[1rem]">
          <Card>
            <CardContent className="pt-[1rem]">
              <p className="text-[0.75rem] text-muted-foreground">
                Orderdatum
              </p>
              <p className="text-[0.875rem] font-medium">
                {formatDate(selectedOrder.dateOrder)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-[1rem]">
              <p className="text-[0.75rem] text-muted-foreground">
                Geldig tot
              </p>
              <p className="text-[0.875rem] font-medium">
                {selectedOrder.validityDate
                  ? formatDate(selectedOrder.validityDate)
                  : '-'}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-[1rem]">
              <p className="text-[0.75rem] text-muted-foreground">
                Betalingsvoorwaarden
              </p>
              <p className="text-[0.875rem] font-medium">
                {selectedOrder.paymentTerms || 'Direct'}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-[1rem]">
              <p className="text-[0.75rem] text-muted-foreground">
                Totaal
              </p>
              <p className="text-[0.875rem] font-bold">
                {formatCurrency(selectedOrder.amountTotal)}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Invoice link (Odoo oe_stat_button pattern) */}
        {selectedOrder.invoiceId && (
          <Card>
            <CardContent className="flex items-center gap-[0.75rem] pt-[1rem]">
              <FileText className="h-[1.25rem] w-[1.25rem] text-primary" />
              <div className="flex-1">
                <p className="text-[0.875rem] font-medium">
                  Factuur aangemaakt bij bevestiging
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  (window.location.href = '/invoices')
                }
              >
                <ExternalLink className="mr-[0.375rem] h-[1rem] w-[1rem]" />
                Bekijk factuur
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Order lines table — Odoo order_line list editable="bottom" */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[1rem]">
              Orderregels
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-[0.875rem]">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-[0.5rem] font-medium">
                      Product
                    </th>
                    <th className="pb-[0.5rem] font-medium hidden sm:table-cell">
                      Omschrijving
                    </th>
                    <th className="pb-[0.5rem] font-medium text-right">
                      Aantal
                    </th>
                    <th className="pb-[0.5rem] font-medium text-right">
                      Prijs
                    </th>
                    <th className="pb-[0.5rem] font-medium text-right hidden md:table-cell">
                      Korting
                    </th>
                    <th className="pb-[0.5rem] font-medium text-right hidden md:table-cell">
                      BTW %
                    </th>
                    <th className="pb-[0.5rem] font-medium text-right">
                      Subtotaal
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.lines.map((line, i) => (
                    <tr
                      key={line.id || i}
                      className="border-b last:border-0"
                    >
                      <td className="py-[0.5rem] font-medium">
                        {line.productName}
                      </td>
                      <td className="py-[0.5rem] text-muted-foreground hidden sm:table-cell">
                        {line.description || '-'}
                      </td>
                      <td className="py-[0.5rem] text-right">
                        {line.quantity}
                      </td>
                      <td className="py-[0.5rem] text-right">
                        {formatCurrency(line.unitPrice)}
                      </td>
                      <td className="py-[0.5rem] text-right hidden md:table-cell">
                        {line.discount > 0
                          ? `${line.discount}%`
                          : '-'}
                      </td>
                      <td className="py-[0.5rem] text-right hidden md:table-cell">
                        {line.taxPercent}%
                      </td>
                      <td className="py-[0.5rem] text-right">
                        {formatCurrency(line.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {/* Totals footer — Odoo oe_subtotal_footer pattern */}
                <tfoot>
                  <tr className="text-muted-foreground">
                    <td
                      colSpan={6}
                      className="pt-[0.75rem] text-right font-medium"
                    >
                      Subtotaal excl. BTW
                    </td>
                    <td className="pt-[0.75rem] text-right">
                      {formatCurrency(
                        selectedOrder.amountUntaxed
                      )}
                    </td>
                  </tr>
                  <tr className="text-muted-foreground">
                    <td
                      colSpan={6}
                      className="text-right font-medium"
                    >
                      BTW
                    </td>
                    <td className="text-right">
                      {formatCurrency(selectedOrder.amountTax)}
                    </td>
                  </tr>
                  <tr className="font-bold">
                    <td
                      colSpan={6}
                      className="pt-[0.25rem] text-right"
                    >
                      Totaal
                    </td>
                    <td className="pt-[0.25rem] text-right">
                      {formatCurrency(selectedOrder.amountTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Notes — Odoo note_group pattern */}
        {selectedOrder.notes && (
          <Card>
            <CardHeader>
              <CardTitle className="text-[1rem]">
                Voorwaarden en opmerkingen
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[0.875rem] text-muted-foreground whitespace-pre-wrap">
                {selectedOrder.notes}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  /* ================================================================ */
  /*  List view — Odoo sale.order list view                           */
  /* ================================================================ */
  return (
    <div className="space-y-[1.5rem]">
      <div className="flex items-center justify-between">
        <h1 className="text-[1.5rem] font-bold">Verkoop</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-[0.375rem] h-[1rem] w-[1rem]" />
          Nieuwe Offerte
        </Button>
      </div>

      {/* Stats cards — Odoo dashboard pattern */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-[1rem]">
          <Card>
            <CardContent className="flex items-center gap-[0.75rem] pt-[1.25rem]">
              <div className="rounded-[var(--radius)] bg-blue-100 p-[0.625rem] dark:bg-blue-900/30">
                <FileText className="h-[1.25rem] w-[1.25rem] text-blue-600" />
              </div>
              <div>
                <p className="text-[0.75rem] text-muted-foreground">
                  Offertes
                </p>
                <p className="text-[1.25rem] font-bold">
                  {stats.quotationCount}
                </p>
                <p className="text-[0.75rem] text-muted-foreground">
                  {formatCurrency(stats.quotationValue)}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-[0.75rem] pt-[1.25rem]">
              <div className="rounded-[var(--radius)] bg-green-100 p-[0.625rem] dark:bg-green-900/30">
                <Euro className="h-[1.25rem] w-[1.25rem] text-green-600" />
              </div>
              <div>
                <p className="text-[0.75rem] text-muted-foreground">
                  Bevestigde omzet
                </p>
                <p className="text-[1.25rem] font-bold">
                  {formatCurrency(stats.confirmedRevenue)}
                </p>
                <p className="text-[0.75rem] text-muted-foreground">
                  {stats.confirmedCount} orders
                </p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-[0.75rem] pt-[1.25rem]">
              <div className="rounded-[var(--radius)] bg-purple-100 p-[0.625rem] dark:bg-purple-900/30">
                <TrendingUp className="h-[1.25rem] w-[1.25rem] text-purple-600" />
              </div>
              <div>
                <p className="text-[0.75rem] text-muted-foreground">
                  Omzet deze maand
                </p>
                <p className="text-[1.25rem] font-bold">
                  {formatCurrency(stats.thisMonthRevenue)}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters — Odoo search view pattern */}
      <div className="flex flex-col sm:flex-row gap-[0.75rem]">
        <Input
          placeholder="Zoek op nummer, klant of referentie..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-[20rem]"
        />
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[12rem]">
            <SelectValue placeholder="Alle statussen" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle statussen</SelectItem>
            <SelectItem value="draft">Offerte</SelectItem>
            <SelectItem value="sent">Verstuurd</SelectItem>
            <SelectItem value="confirmed">Bevestigd</SelectItem>
            <SelectItem value="done">Afgerond</SelectItem>
            <SelectItem value="cancelled">
              Geannuleerd
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Order table — Odoo sale_order_tree pattern */}
      {loading ? (
        <div className="flex items-center justify-center py-[4rem]">
          <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-[4rem] text-center">
            <ShoppingCart className="h-[3rem] w-[3rem] text-muted-foreground mb-[1rem]" />
            <p className="text-[1rem] font-medium">
              Nog geen verkooporders
            </p>
            <p className="text-[0.875rem] text-muted-foreground mt-[0.25rem]">
              Maak je eerste offerte aan om te beginnen.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-[0.875rem]">
                <thead>
                  {/* Odoo list header: number, date, partner, amount_total, state */}
                  <tr className="border-b bg-muted/50 text-left text-muted-foreground">
                    <th className="px-[1rem] py-[0.75rem] font-medium">
                      Nummer
                    </th>
                    <th className="px-[1rem] py-[0.75rem] font-medium">
                      Klant
                    </th>
                    <th className="px-[1rem] py-[0.75rem] font-medium hidden sm:table-cell">
                      Datum
                    </th>
                    <th className="px-[1rem] py-[0.75rem] font-medium hidden md:table-cell">
                      Geldig tot
                    </th>
                    <th className="px-[1rem] py-[0.75rem] font-medium text-right">
                      Bedrag
                    </th>
                    <th className="px-[1rem] py-[0.75rem] font-medium">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((ord) => (
                    <tr
                      key={ord.id}
                      className="border-b last:border-0 cursor-pointer hover:bg-muted/30 transition-colors"
                      onClick={() => setSelectedOrder(ord)}
                    >
                      <td className="px-[1rem] py-[0.75rem] font-mono text-[0.8125rem] font-bold">
                        {ord.number}
                      </td>
                      <td className="px-[1rem] py-[0.75rem]">
                        {ord.customerName}
                      </td>
                      <td className="px-[1rem] py-[0.75rem] hidden sm:table-cell text-muted-foreground">
                        {formatDate(ord.dateOrder)}
                      </td>
                      <td className="px-[1rem] py-[0.75rem] hidden md:table-cell text-muted-foreground">
                        {ord.validityDate
                          ? formatDate(ord.validityDate)
                          : '-'}
                      </td>
                      <td className="px-[1rem] py-[0.75rem] text-right font-bold">
                        {formatCurrency(ord.amountTotal)}
                      </td>
                      <td className="px-[1rem] py-[0.75rem]">
                        <StatusBadge status={ord.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Sale Order Dialog — Odoo form view equivalent */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-[48rem] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nieuwe Offerte</DialogTitle>
          </DialogHeader>

          <div className="space-y-[1.25rem]">
            {/* Odoo group name="partner_details" */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-[1rem]">
              <div>
                <label className="text-[0.875rem] font-medium">
                  Klantnaam *
                </label>
                <Input
                  value={form.customerName}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      customerName: e.target.value,
                    }))
                  }
                  placeholder="Naam van de klant"
                />
              </div>
              <div>
                <label className="text-[0.875rem] font-medium">
                  E-mail
                </label>
                <Input
                  type="email"
                  value={form.customerEmail}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      customerEmail: e.target.value,
                    }))
                  }
                  placeholder="klant@voorbeeld.nl"
                />
              </div>
            </div>

            <div>
              <label className="text-[0.875rem] font-medium">
                Adres
              </label>
              <Input
                value={form.customerAddress}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    customerAddress: e.target.value,
                  }))
                }
                placeholder="Straat 1, 1234 AB Stad"
              />
            </div>

            {/* Odoo group name="order_details" */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-[1rem]">
              <div>
                <label className="text-[0.875rem] font-medium">
                  Geldig tot
                </label>
                <Input
                  type="date"
                  value={form.validityDate}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      validityDate: e.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <label className="text-[0.875rem] font-medium">
                  Betalingsvoorwaarden
                </label>
                <Select
                  value={form.paymentTerms}
                  onValueChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      paymentTerms: v,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Direct" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="direct">Direct</SelectItem>
                    <SelectItem value="7_days">
                      7 dagen
                    </SelectItem>
                    <SelectItem value="14_days">
                      14 dagen
                    </SelectItem>
                    <SelectItem value="30_days">
                      30 dagen
                    </SelectItem>
                    <SelectItem value="60_days">
                      60 dagen
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[0.875rem] font-medium">
                  Klantreferentie
                </label>
                <Input
                  value={form.clientOrderRef}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      clientOrderRef: e.target.value,
                    }))
                  }
                  placeholder="PO-12345"
                />
              </div>
            </div>

            {/* Order Lines — Odoo page "Order Lines" editable list */}
            <div>
              <div className="flex items-center justify-between mb-[0.5rem]">
                <label className="text-[0.875rem] font-medium">
                  Orderregels
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setFormLines((prev) => [
                      ...prev,
                      emptyLine(),
                    ])
                  }
                >
                  <Plus className="mr-[0.25rem] h-[0.875rem] w-[0.875rem]" />
                  Product toevoegen
                </Button>
              </div>

              <div className="space-y-[0.5rem]">
                {formLines.map((line, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-12 gap-[0.5rem] items-end"
                  >
                    {/* Product (col 4) */}
                    <div className="col-span-4">
                      {i === 0 && (
                        <label className="text-[0.75rem] text-muted-foreground">
                          Product
                        </label>
                      )}
                      <Input
                        value={line.productName}
                        onChange={(e) =>
                          updateLine(
                            i,
                            'productName',
                            e.target.value
                          )
                        }
                        placeholder="Productnaam"
                      />
                    </div>
                    {/* Quantity (col 2) */}
                    <div className="col-span-2">
                      {i === 0 && (
                        <label className="text-[0.75rem] text-muted-foreground">
                          Aantal
                        </label>
                      )}
                      <Input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={line.quantity}
                        onChange={(e) =>
                          updateLine(
                            i,
                            'quantity',
                            parseFloat(e.target.value) || 0
                          )
                        }
                      />
                    </div>
                    {/* Unit Price (col 2) */}
                    <div className="col-span-2">
                      {i === 0 && (
                        <label className="text-[0.75rem] text-muted-foreground">
                          Prijs
                        </label>
                      )}
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitPrice}
                        onChange={(e) =>
                          updateLine(
                            i,
                            'unitPrice',
                            parseFloat(e.target.value) || 0
                          )
                        }
                      />
                    </div>
                    {/* Discount (col 1) */}
                    <div className="col-span-1">
                      {i === 0 && (
                        <label className="text-[0.75rem] text-muted-foreground">
                          Kort%
                        </label>
                      )}
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={line.discount}
                        onChange={(e) =>
                          updateLine(
                            i,
                            'discount',
                            parseFloat(e.target.value) || 0
                          )
                        }
                      />
                    </div>
                    {/* Tax (col 1) */}
                    <div className="col-span-1">
                      {i === 0 && (
                        <label className="text-[0.75rem] text-muted-foreground">
                          BTW%
                        </label>
                      )}
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={line.taxPercent}
                        onChange={(e) =>
                          updateLine(
                            i,
                            'taxPercent',
                            parseFloat(e.target.value) || 0
                          )
                        }
                      />
                    </div>
                    {/* Subtotal display (col 1) */}
                    <div className="col-span-1 text-right text-[0.8125rem] font-medium self-end pb-[0.5rem]">
                      {formatCurrency(
                        line.quantity *
                          line.unitPrice *
                          (1 - line.discount / 100)
                      )}
                    </div>
                    {/* Delete button (col 1) */}
                    <div className="col-span-12 sm:col-span-1 flex justify-center sm:justify-end">
                      {formLines.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-[2rem] w-[2rem]"
                          onClick={() =>
                            setFormLines((prev) =>
                              prev.filter(
                                (_, j) => j !== i
                              )
                            )
                          }
                        >
                          <Trash2 className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Totals — Odoo oe_subtotal_footer */}
              <div className="mt-[1rem] flex flex-col items-end gap-[0.25rem] text-[0.875rem]">
                <div className="flex gap-[2rem]">
                  <span className="text-muted-foreground">
                    Subtotaal:
                  </span>
                  <span>{formatCurrency(formSubtotal)}</span>
                </div>
                <div className="flex gap-[2rem]">
                  <span className="text-muted-foreground">
                    BTW:
                  </span>
                  <span>{formatCurrency(formTax)}</span>
                </div>
                <div className="flex gap-[2rem] font-bold text-[1rem]">
                  <span>Totaal:</span>
                  <span>{formatCurrency(formTotal)}</span>
                </div>
              </div>
            </div>

            {/* Notes — Odoo note field */}
            <div>
              <label className="text-[0.875rem] font-medium">
                Voorwaarden en opmerkingen
              </label>
              <Input
                value={form.notes}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    notes: e.target.value,
                  }))
                }
                placeholder="Optionele voorwaarden of opmerkingen"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Annuleren
            </Button>
            <Button
              onClick={handleCreate}
              disabled={
                creating ||
                !form.customerName ||
                formLines.every((l) => !l.productName)
              }
            >
              {creating && (
                <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" />
              )}
              Offerte aanmaken
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
