'use client';

import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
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
  Factory,
  Trash2,
  Play,
  CheckCircle,
  FileText,
  Loader2,
  ClipboardList,
  Package,
  X,
} from 'lucide-react';

/* ---------- Types ---------- */

interface BomLine {
  id: string;
  componentName: string;
  quantity: number;
  unit: string;
}

interface BillOfMaterials {
  id: string;
  name: string;
  productName: string;
  quantity: number;
  unit: string;
  notes: string | null;
  isActive: boolean;
  lines: BomLine[];
  _count?: { orders: number };
  createdAt: string;
}

interface ManufacturingOrder {
  id: string;
  number: string;
  productName: string;
  quantity: number;
  status: string;
  priority: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  notes: string | null;
  bom: { id: string; name: string; productName: string } | null;
  createdAt: string;
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Concept',
  confirmed: 'Bevestigd',
  in_progress: 'In productie',
  done: 'Afgerond',
  cancelled: 'Geannuleerd',
};

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  confirmed: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  in_progress: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  done: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
};

const PRIORITY_LABELS: Record<string, string> = {
  '0': 'Normaal',
  '1': 'Hoog',
  '2': 'Urgent',
};

/* ---------- Component ---------- */

export default function ManufacturingPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('orders');

  // --- BOM state ---
  const [bomDialogOpen, setBomDialogOpen] = useState(false);
  const [bomForm, setBomForm] = useState({
    name: '', productName: '', quantity: '1', unit: 'stuks', notes: '',
    lines: [{ componentName: '', quantity: '1', unit: 'stuks' }] as { componentName: string; quantity: string; unit: string }[],
  });
  const [editingBomId, setEditingBomId] = useState<string | null>(null);

  // --- MO state ---
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [orderForm, setOrderForm] = useState({
    bomId: '', productName: '', quantity: '1', priority: '0',
    plannedStart: '', plannedEnd: '', notes: '',
  });
  const [detailOrder, setDetailOrder] = useState<ManufacturingOrder | null>(null);

  // --- Queries ---
  const { data: boms = [], isLoading: bomsLoading } = useQuery<BillOfMaterials[]>({
    queryKey: ['manufacturing-boms'],
    queryFn: () => fetch('/api/manufacturing/bom').then(r => r.json()),
  });

  const { data: orders = [], isLoading: ordersLoading } = useQuery<ManufacturingOrder[]>({
    queryKey: ['manufacturing-orders'],
    queryFn: () => fetch('/api/manufacturing/orders').then(r => r.json()),
  });

  // --- BOM mutations ---
  const saveBom = useMutation({
    mutationFn: async () => {
      const payload = {
        name: bomForm.name,
        productName: bomForm.productName,
        quantity: parseFloat(bomForm.quantity) || 1,
        unit: bomForm.unit,
        notes: bomForm.notes || null,
        lines: bomForm.lines.filter(l => l.componentName.trim()).map(l => ({
          componentName: l.componentName,
          quantity: parseFloat(l.quantity) || 1,
          unit: l.unit,
        })),
      };
      const url = editingBomId ? `/api/manufacturing/bom/${editingBomId}` : '/api/manufacturing/bom';
      const method = editingBomId ? 'PATCH' : 'POST';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error('Opslaan mislukt');
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manufacturing-boms'] });
      setBomDialogOpen(false);
      resetBomForm();
    },
  });

  const deleteBom = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/manufacturing/bom/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Verwijderen mislukt');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['manufacturing-boms'] }),
  });

  // --- Order mutations ---
  const createOrder = useMutation({
    mutationFn: async () => {
      const payload = {
        bomId: orderForm.bomId || null,
        productName: orderForm.productName || null,
        quantity: parseFloat(orderForm.quantity) || 1,
        priority: orderForm.priority,
        plannedStart: orderForm.plannedStart || null,
        plannedEnd: orderForm.plannedEnd || null,
        notes: orderForm.notes || null,
      };
      const res = await fetch('/api/manufacturing/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Aanmaken mislukt');
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manufacturing-orders'] });
      setOrderDialogOpen(false);
      resetOrderForm();
    },
  });

  const startOrder = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/manufacturing/orders/${id}/start`, { method: 'POST' });
      if (!res.ok) throw new Error('Starten mislukt');
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['manufacturing-orders'] }),
  });

  const completeOrder = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/manufacturing/orders/${id}/complete`, { method: 'POST' });
      if (!res.ok) throw new Error('Afronden mislukt');
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['manufacturing-orders'] }),
  });

  const confirmOrder = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/manufacturing/orders/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'confirmed' }),
      });
      if (!res.ok) throw new Error('Bevestigen mislukt');
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['manufacturing-orders'] }),
  });

  // --- Helpers ---
  const resetBomForm = useCallback(() => {
    setBomForm({ name: '', productName: '', quantity: '1', unit: 'stuks', notes: '', lines: [{ componentName: '', quantity: '1', unit: 'stuks' }] });
    setEditingBomId(null);
  }, []);

  const resetOrderForm = useCallback(() => {
    setOrderForm({ bomId: '', productName: '', quantity: '1', priority: '0', plannedStart: '', plannedEnd: '', notes: '' });
  }, []);

  const openEditBom = (bom: BillOfMaterials) => {
    setEditingBomId(bom.id);
    setBomForm({
      name: bom.name,
      productName: bom.productName,
      quantity: String(bom.quantity),
      unit: bom.unit,
      notes: bom.notes || '',
      lines: bom.lines.length > 0
        ? bom.lines.map(l => ({ componentName: l.componentName, quantity: String(l.quantity), unit: l.unit }))
        : [{ componentName: '', quantity: '1', unit: 'stuks' }],
    });
    setBomDialogOpen(true);
  };

  const addBomLine = () => {
    setBomForm(f => ({ ...f, lines: [...f.lines, { componentName: '', quantity: '1', unit: 'stuks' }] }));
  };

  const removeBomLine = (idx: number) => {
    setBomForm(f => ({ ...f, lines: f.lines.filter((_, i) => i !== idx) }));
  };

  const updateBomLine = (idx: number, field: string, value: string) => {
    setBomForm(f => ({
      ...f,
      lines: f.lines.map((l, i) => i === idx ? { ...l, [field]: value } : l),
    }));
  };

  const fmtDate = (d: string | null) => {
    if (!d) return '-';
    return new Date(d).toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  // --- Kanban grouping for orders ---
  const statusOrder = ['draft', 'confirmed', 'in_progress', 'done', 'cancelled'];
  const grouped = statusOrder.reduce<Record<string, ManufacturingOrder[]>>((acc, s) => {
    acc[s] = orders.filter(o => o.status === s);
    return acc;
  }, {} as Record<string, ManufacturingOrder[]>);

  return (
    <div className="space-y-[1.5rem]">
      {/* Header — Odoo style: title left, action buttons right */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-[0.75rem]">
          <Factory className="h-[1.75rem] w-[1.75rem] text-primary" />
          <h1 className="text-[1.5rem] font-bold tracking-tight">Productie</h1>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="orders" className="gap-[0.375rem]">
              <ClipboardList className="h-[1rem] w-[1rem]" />
              Productieorders
            </TabsTrigger>
            <TabsTrigger value="bom" className="gap-[0.375rem]">
              <FileText className="h-[1rem] w-[1rem]" />
              Stuklijsten
            </TabsTrigger>
          </TabsList>

          {tab === 'orders' && (
            <Button onClick={() => { resetOrderForm(); setOrderDialogOpen(true); }} size="sm" className="gap-[0.375rem]">
              <Plus className="h-[1rem] w-[1rem]" /> Nieuwe order
            </Button>
          )}
          {tab === 'bom' && (
            <Button onClick={() => { resetBomForm(); setBomDialogOpen(true); }} size="sm" className="gap-[0.375rem]">
              <Plus className="h-[1rem] w-[1rem]" /> Nieuwe stuklijst
            </Button>
          )}
        </div>

        {/* ORDERS TAB — Kanban by status (Odoo mrp_production kanban) */}
        <TabsContent value="orders" className="mt-[1rem]">
          {ordersLoading ? (
            <div className="flex items-center justify-center py-[4rem]">
              <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
            </div>
          ) : orders.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-[4rem] text-center">
                <Factory className="h-[3rem] w-[3rem] text-muted-foreground/50 mb-[1rem]" />
                <p className="text-[1rem] font-medium text-muted-foreground">Nog geen productieorders</p>
                <p className="text-[0.875rem] text-muted-foreground/70 mt-[0.25rem]">
                  Maak je eerste productieorder aan om te beginnen.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-[1rem]">
              {statusOrder.map(status => (
                <div key={status} className="space-y-[0.5rem]">
                  <div className="flex items-center justify-between px-[0.25rem]">
                    <h3 className="text-[0.8125rem] font-semibold text-muted-foreground uppercase tracking-wider">
                      {STATUS_LABELS[status]}
                    </h3>
                    <Badge variant="secondary" className="text-[0.6875rem]">{grouped[status]?.length || 0}</Badge>
                  </div>
                  <div className="space-y-[0.5rem] min-h-[4rem]">
                    {(grouped[status] || []).map(order => (
                      <Card key={order.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setDetailOrder(order)}>
                        <CardContent className="p-[0.75rem] space-y-[0.5rem]">
                          <div className="flex items-center justify-between">
                            <span className="text-[0.75rem] font-mono text-muted-foreground">{order.number}</span>
                            {order.priority !== '0' && (
                              <Badge variant="destructive" className="text-[0.625rem]">
                                {PRIORITY_LABELS[order.priority]}
                              </Badge>
                            )}
                          </div>
                          <p className="text-[0.875rem] font-medium leading-tight">{order.productName}</p>
                          <div className="flex items-center justify-between text-[0.75rem] text-muted-foreground">
                            <span>{order.quantity} stuks</span>
                            <span>{fmtDate(order.plannedStart)}</span>
                          </div>
                          {order.bom && (
                            <p className="text-[0.6875rem] text-muted-foreground/70 truncate">
                              Stuklijst: {order.bom.name}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* BOM TAB — List view (Odoo mrp_bom list) */}
        <TabsContent value="bom" className="mt-[1rem]">
          {bomsLoading ? (
            <div className="flex items-center justify-center py-[4rem]">
              <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
            </div>
          ) : boms.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-[4rem] text-center">
                <FileText className="h-[3rem] w-[3rem] text-muted-foreground/50 mb-[1rem]" />
                <p className="text-[1rem] font-medium text-muted-foreground">Nog geen stuklijsten</p>
                <p className="text-[0.875rem] text-muted-foreground/70 mt-[0.25rem]">
                  Een stuklijst beschrijft welke componenten nodig zijn voor een product.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-[0.5rem]">
              {boms.map(bom => (
                <Card key={bom.id} className="cursor-pointer hover:shadow-sm transition-shadow" onClick={() => openEditBom(bom)}>
                  <CardContent className="flex items-center justify-between p-[1rem]">
                    <div className="flex items-center gap-[1rem] min-w-0">
                      <Package className="h-[1.25rem] w-[1.25rem] text-muted-foreground shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[0.875rem] font-medium truncate">{bom.name}</p>
                        <p className="text-[0.75rem] text-muted-foreground truncate">
                          Product: {bom.productName} &middot; {bom.quantity} {bom.unit} &middot; {bom.lines.length} componenten
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-[0.5rem] shrink-0">
                      {bom._count?.orders ? (
                        <Badge variant="secondary" className="text-[0.6875rem]">{bom._count.orders} orders</Badge>
                      ) : null}
                      {!bom.isActive && <Badge variant="outline" className="text-[0.6875rem]">Inactief</Badge>}
                      <Button
                        variant="ghost" size="icon" className="h-[2rem] w-[2rem]"
                        onClick={(e) => { e.stopPropagation(); deleteBom.mutate(bom.id); }}
                      >
                        <Trash2 className="h-[0.875rem] w-[0.875rem]" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* BOM Dialog */}
      <Dialog open={bomDialogOpen} onOpenChange={(open) => { if (!open) { setBomDialogOpen(false); resetBomForm(); } else setBomDialogOpen(true); }}>
        <DialogContent className="max-w-[36rem]">
          <DialogHeader>
            <DialogTitle>{editingBomId ? 'Stuklijst bewerken' : 'Nieuwe stuklijst'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-[1rem]">
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Naam</label>
                <Input
                  placeholder="bijv. Houten Tafel"
                  value={bomForm.name}
                  onChange={e => setBomForm(f => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Product</label>
                <Input
                  placeholder="bijv. Eettafel Eiken"
                  value={bomForm.productName}
                  onChange={e => setBomForm(f => ({ ...f, productName: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Aantal</label>
                <Input
                  type="number" min="0.01" step="0.01"
                  value={bomForm.quantity}
                  onChange={e => setBomForm(f => ({ ...f, quantity: e.target.value }))}
                />
              </div>
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Eenheid</label>
                <Input
                  value={bomForm.unit}
                  onChange={e => setBomForm(f => ({ ...f, unit: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-[0.25rem]">
              <label className="text-[0.8125rem] font-medium">Opmerkingen</label>
              <Textarea
                rows={2}
                value={bomForm.notes}
                onChange={e => setBomForm(f => ({ ...f, notes: e.target.value }))}
              />
            </div>

            {/* Components */}
            <div className="space-y-[0.5rem]">
              <div className="flex items-center justify-between">
                <label className="text-[0.8125rem] font-semibold">Componenten</label>
                <Button variant="outline" size="sm" onClick={addBomLine} className="gap-[0.25rem] text-[0.75rem]">
                  <Plus className="h-[0.75rem] w-[0.75rem]" /> Regel
                </Button>
              </div>
              {/* Header row */}
              <div className="grid grid-cols-[1fr_5rem_5rem_2rem] gap-[0.5rem] text-[0.75rem] text-muted-foreground px-[0.25rem]">
                <span>Component</span>
                <span>Aantal</span>
                <span>Eenheid</span>
                <span />
              </div>
              {bomForm.lines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_5rem_5rem_2rem] gap-[0.5rem] items-center">
                  <Input
                    placeholder="Component naam"
                    value={line.componentName}
                    onChange={e => updateBomLine(idx, 'componentName', e.target.value)}
                    className="text-[0.875rem]"
                  />
                  <Input
                    type="number" min="0.01" step="0.01"
                    value={line.quantity}
                    onChange={e => updateBomLine(idx, 'quantity', e.target.value)}
                    className="text-[0.875rem]"
                  />
                  <Input
                    value={line.unit}
                    onChange={e => updateBomLine(idx, 'unit', e.target.value)}
                    className="text-[0.875rem]"
                  />
                  <Button variant="ghost" size="icon" className="h-[2rem] w-[2rem]" onClick={() => removeBomLine(idx)} disabled={bomForm.lines.length <= 1}>
                    <X className="h-[0.75rem] w-[0.75rem]" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setBomDialogOpen(false); resetBomForm(); }}>Annuleren</Button>
            <Button onClick={() => saveBom.mutate()} disabled={saveBom.isPending || !bomForm.name || !bomForm.productName}>
              {saveBom.isPending ? <Loader2 className="h-[1rem] w-[1rem] animate-spin mr-[0.375rem]" /> : null}
              {editingBomId ? 'Opslaan' : 'Aanmaken'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Order Dialog */}
      <Dialog open={orderDialogOpen} onOpenChange={(open) => { if (!open) { setOrderDialogOpen(false); resetOrderForm(); } else setOrderDialogOpen(true); }}>
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle>Nieuwe productieorder</DialogTitle>
          </DialogHeader>
          <div className="space-y-[1rem]">
            <div className="space-y-[0.25rem]">
              <label className="text-[0.8125rem] font-medium">Stuklijst (optioneel)</label>
              <Select value={orderForm.bomId} onValueChange={v => {
                setOrderForm(f => ({ ...f, bomId: v }));
                const selected = boms.find(b => b.id === v);
                if (selected) setOrderForm(f => ({ ...f, productName: selected.productName }));
              }}>
                <SelectTrigger><SelectValue placeholder="Kies een stuklijst..." /></SelectTrigger>
                <SelectContent>
                  {boms.filter(b => b.isActive).map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.name} ({b.productName})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-[0.25rem]">
              <label className="text-[0.8125rem] font-medium">Product</label>
              <Input
                placeholder="Productnaam"
                value={orderForm.productName}
                onChange={e => setOrderForm(f => ({ ...f, productName: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Aantal</label>
                <Input
                  type="number" min="1"
                  value={orderForm.quantity}
                  onChange={e => setOrderForm(f => ({ ...f, quantity: e.target.value }))}
                />
              </div>
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Prioriteit</label>
                <Select value={orderForm.priority} onValueChange={v => setOrderForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Normaal</SelectItem>
                    <SelectItem value="1">Hoog</SelectItem>
                    <SelectItem value="2">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Geplande start</label>
                <Input
                  type="date"
                  value={orderForm.plannedStart}
                  onChange={e => setOrderForm(f => ({ ...f, plannedStart: e.target.value }))}
                />
              </div>
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Geplande eind</label>
                <Input
                  type="date"
                  value={orderForm.plannedEnd}
                  onChange={e => setOrderForm(f => ({ ...f, plannedEnd: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-[0.25rem]">
              <label className="text-[0.8125rem] font-medium">Opmerkingen</label>
              <Textarea rows={2} value={orderForm.notes} onChange={e => setOrderForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOrderDialogOpen(false); resetOrderForm(); }}>Annuleren</Button>
            <Button onClick={() => createOrder.mutate()} disabled={createOrder.isPending || (!orderForm.productName && !orderForm.bomId)}>
              {createOrder.isPending ? <Loader2 className="h-[1rem] w-[1rem] animate-spin mr-[0.375rem]" /> : null}
              Aanmaken
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Order Detail Dialog */}
      <Dialog open={!!detailOrder} onOpenChange={(open) => { if (!open) setDetailOrder(null); }}>
        <DialogContent className="max-w-[32rem]">
          {detailOrder && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-[0.5rem]">
                  <span className="font-mono text-muted-foreground">{detailOrder.number}</span>
                  <Badge className={STATUS_COLORS[detailOrder.status]}>{STATUS_LABELS[detailOrder.status]}</Badge>
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-[1rem]">
                <div className="grid grid-cols-2 gap-[0.75rem] text-[0.875rem]">
                  <div>
                    <p className="text-[0.75rem] text-muted-foreground">Product</p>
                    <p className="font-medium">{detailOrder.productName}</p>
                  </div>
                  <div>
                    <p className="text-[0.75rem] text-muted-foreground">Aantal</p>
                    <p className="font-medium">{detailOrder.quantity}</p>
                  </div>
                  <div>
                    <p className="text-[0.75rem] text-muted-foreground">Prioriteit</p>
                    <p className="font-medium">{PRIORITY_LABELS[detailOrder.priority]}</p>
                  </div>
                  <div>
                    <p className="text-[0.75rem] text-muted-foreground">Stuklijst</p>
                    <p className="font-medium">{detailOrder.bom?.name || '-'}</p>
                  </div>
                  <div>
                    <p className="text-[0.75rem] text-muted-foreground">Geplande start</p>
                    <p className="font-medium">{fmtDate(detailOrder.plannedStart)}</p>
                  </div>
                  <div>
                    <p className="text-[0.75rem] text-muted-foreground">Geplande eind</p>
                    <p className="font-medium">{fmtDate(detailOrder.plannedEnd)}</p>
                  </div>
                  {detailOrder.actualStart && (
                    <div>
                      <p className="text-[0.75rem] text-muted-foreground">Werkelijke start</p>
                      <p className="font-medium">{fmtDate(detailOrder.actualStart)}</p>
                    </div>
                  )}
                  {detailOrder.actualEnd && (
                    <div>
                      <p className="text-[0.75rem] text-muted-foreground">Werkelijke eind</p>
                      <p className="font-medium">{fmtDate(detailOrder.actualEnd)}</p>
                    </div>
                  )}
                </div>
                {detailOrder.notes && (
                  <div>
                    <p className="text-[0.75rem] text-muted-foreground">Opmerkingen</p>
                    <p className="text-[0.875rem]">{detailOrder.notes}</p>
                  </div>
                )}
              </div>
              <DialogFooter className="gap-[0.5rem]">
                {detailOrder.status === 'draft' && (
                  <Button size="sm" variant="outline" onClick={() => { confirmOrder.mutate(detailOrder.id); setDetailOrder(null); }}>
                    Bevestigen
                  </Button>
                )}
                {(detailOrder.status === 'draft' || detailOrder.status === 'confirmed') && (
                  <Button size="sm" onClick={() => { startOrder.mutate(detailOrder.id); setDetailOrder(null); }} className="gap-[0.375rem]">
                    <Play className="h-[0.875rem] w-[0.875rem]" /> Starten
                  </Button>
                )}
                {detailOrder.status === 'in_progress' && (
                  <Button size="sm" onClick={() => { completeOrder.mutate(detailOrder.id); setDetailOrder(null); }} className="gap-[0.375rem]">
                    <CheckCircle className="h-[0.875rem] w-[0.875rem]" /> Afronden
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
