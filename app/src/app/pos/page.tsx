'use client';

import { useState, useMemo } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Plus,
  Monitor,
  Trash2,
  Loader2,
  CreditCard,
  Banknote,
  Wifi,
  ShoppingCart,
  X,
  DoorOpen,
  DoorClosed,
  Receipt,
  Minus,
} from 'lucide-react';

/* ---------- Types ---------- */

interface PosOrderLine {
  id?: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  subtotal: number;
}

interface PosOrder {
  id: string;
  number: string;
  sessionId: string;
  customerName: string | null;
  status: string;
  amountTotal: number;
  amountPaid: number;
  paymentMethod: string;
  date: string;
  lines: PosOrderLine[];
}

interface PosSession {
  id: string;
  name: string;
  status: string;
  openingBalance: number;
  closingBalance: number | null;
  openedAt: string;
  closedAt: string | null;
  _count: { orders: number };
}

const PAYMENT_ICONS: Record<string, typeof CreditCard> = {
  cash: Banknote,
  card: CreditCard,
  online: Wifi,
};

const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Contant',
  card: 'Pin',
  online: 'Online',
};

/* ---------- Quick products for grid (demo) ---------- */
const QUICK_PRODUCTS = [
  { name: 'Koffie', price: 2.50 },
  { name: 'Thee', price: 2.00 },
  { name: 'Broodje', price: 4.50 },
  { name: 'Taart', price: 3.75 },
  { name: 'Lunch menu', price: 12.50 },
  { name: 'Drankje', price: 3.00 },
  { name: 'Snack', price: 2.25 },
  { name: 'Salade', price: 8.50 },
  { name: 'Soep', price: 5.50 },
  { name: 'Dessert', price: 4.00 },
  { name: 'Water', price: 1.50 },
  { name: 'Sap', price: 3.50 },
];

/* ---------- Component ---------- */

export default function PosPage() {
  const qc = useQueryClient();

  // Session state
  const [sessionDialogOpen, setSessionDialogOpen] = useState(false);
  const [openingBalance, setOpeningBalance] = useState('');
  const [closingDialogOpen, setClosingDialogOpen] = useState(false);
  const [closingBalance, setClosingBalance] = useState('');

  // Current order state
  const [currentLines, setCurrentLines] = useState<PosOrderLine[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customProduct, setCustomProduct] = useState('');
  const [customPrice, setCustomPrice] = useState('');

  // Payment
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [payMethod, setPayMethod] = useState('cash');
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);

  // Orders list
  const [showOrders, setShowOrders] = useState(false);

  // --- Queries ---
  const { data: sessions = [] } = useQuery<PosSession[]>({
    queryKey: ['pos-sessions'],
    queryFn: () => fetch('/api/pos/sessions').then(r => r.json()),
  });

  const activeSession = sessions.find(s => s.status === 'opened') || null;

  const { data: orders = [] } = useQuery<PosOrder[]>({
    queryKey: ['pos-orders', activeSession?.id],
    queryFn: () => activeSession
      ? fetch(`/api/pos/orders?sessionId=${activeSession.id}`).then(r => r.json())
      : Promise.resolve([]),
    enabled: !!activeSession,
  });

  // --- Mutations ---
  const openSession = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/pos/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ openingBalance: parseFloat(openingBalance) || 0 }),
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.error); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pos-sessions'] });
      setSessionDialogOpen(false);
      setOpeningBalance('');
    },
  });

  const closeSession = useMutation({
    mutationFn: async () => {
      if (!activeSession) throw new Error('Geen sessie');
      const res = await fetch(`/api/pos/sessions/${activeSession.id}/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ closingBalance: parseFloat(closingBalance) || 0 }),
      });
      if (!res.ok) throw new Error('Sluiten mislukt');
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pos-sessions'] });
      setClosingDialogOpen(false);
      setClosingBalance('');
      setCurrentLines([]);
    },
  });

  const placeOrder = useMutation({
    mutationFn: async () => {
      if (!activeSession) throw new Error('Geen sessie');
      const res = await fetch('/api/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: activeSession.id,
          customerName: customerName || null,
          lines: currentLines.map(l => ({
            productName: l.productName,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            discount: l.discount,
          })),
        }),
      });
      if (!res.ok) throw new Error('Plaatsen mislukt');
      return res.json();
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['pos-orders'] });
      qc.invalidateQueries({ queryKey: ['pos-sessions'] });
      // Immediately open pay dialog
      setPayingOrderId(data.id);
      setPayDialogOpen(true);
      setCurrentLines([]);
      setCustomerName('');
    },
  });

  const payOrder = useMutation({
    mutationFn: async () => {
      if (!payingOrderId) throw new Error('Geen order');
      const res = await fetch(`/api/pos/orders/${payingOrderId}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentMethod: payMethod }),
      });
      if (!res.ok) throw new Error('Betaling mislukt');
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pos-orders'] });
      setPayDialogOpen(false);
      setPayingOrderId(null);
      setPayMethod('cash');
    },
  });

  // --- Cart helpers ---
  const addToCart = (name: string, price: number) => {
    setCurrentLines(prev => {
      const existing = prev.find(l => l.productName === name && l.unitPrice === price);
      if (existing) {
        return prev.map(l =>
          l.productName === name && l.unitPrice === price
            ? { ...l, quantity: l.quantity + 1, subtotal: (l.quantity + 1) * l.unitPrice * (1 - l.discount / 100) }
            : l
        );
      }
      return [...prev, { productName: name, quantity: 1, unitPrice: price, discount: 0, subtotal: price }];
    });
  };

  const removeFromCart = (idx: number) => {
    setCurrentLines(prev => prev.filter((_, i) => i !== idx));
  };

  const updateQty = (idx: number, delta: number) => {
    setCurrentLines(prev =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const newQty = Math.max(1, l.quantity + delta);
        return { ...l, quantity: newQty, subtotal: newQty * l.unitPrice * (1 - l.discount / 100) };
      })
    );
  };

  const addCustomProduct = () => {
    if (!customProduct.trim() || !customPrice) return;
    addToCart(customProduct.trim(), parseFloat(customPrice) || 0);
    setCustomProduct('');
    setCustomPrice('');
  };

  const cartTotal = useMemo(
    () => currentLines.reduce((sum, l) => sum + l.subtotal, 0),
    [currentLines]
  );

  const fmtCurrency = (n: number) => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n);

  const payingOrder = payingOrderId ? orders.find(o => o.id === payingOrderId) : null;

  // --- No active session ---
  if (!activeSession) {
    return (
      <div className="space-y-[1.5rem]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[0.75rem]">
            <Monitor className="h-[1.75rem] w-[1.75rem] text-primary" />
            <h1 className="text-[1.5rem] font-bold tracking-tight">Kassa</h1>
          </div>
        </div>

        <Card>
          <CardContent className="flex flex-col items-center justify-center py-[4rem] text-center">
            <DoorClosed className="h-[3rem] w-[3rem] text-muted-foreground/50 mb-[1rem]" />
            <p className="text-[1rem] font-medium text-muted-foreground">Geen open kassasessie</p>
            <p className="text-[0.875rem] text-muted-foreground/70 mt-[0.25rem] mb-[1.5rem]">
              Open een kassasessie om bestellingen te plaatsen.
            </p>
            <Button onClick={() => setSessionDialogOpen(true)} className="gap-[0.375rem]">
              <DoorOpen className="h-[1rem] w-[1rem]" /> Kassa openen
            </Button>
          </CardContent>
        </Card>

        {/* Past sessions */}
        {sessions.filter(s => s.status === 'closed').length > 0 && (
          <div className="space-y-[0.5rem]">
            <h2 className="text-[0.875rem] font-semibold text-muted-foreground">Eerdere sessies</h2>
            {sessions.filter(s => s.status === 'closed').slice(0, 10).map(s => (
              <Card key={s.id}>
                <CardContent className="flex items-center justify-between p-[0.75rem] text-[0.875rem]">
                  <span className="font-medium">{s.name}</span>
                  <div className="flex items-center gap-[1rem] text-muted-foreground">
                    <span>{s._count.orders} orders</span>
                    <span>{new Date(s.openedAt).toLocaleDateString('nl-NL')}</span>
                    <Badge variant="secondary">Gesloten</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Open Session Dialog */}
        <Dialog open={sessionDialogOpen} onOpenChange={setSessionDialogOpen}>
          <DialogContent className="max-w-[24rem]">
            <DialogHeader>
              <DialogTitle>Kassa openen</DialogTitle>
            </DialogHeader>
            <div className="space-y-[0.75rem]">
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Startsaldo (optioneel)</label>
                <Input
                  type="number" min="0" step="0.01"
                  placeholder="0.00"
                  value={openingBalance}
                  onChange={e => setOpeningBalance(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSessionDialogOpen(false)}>Annuleren</Button>
              <Button onClick={() => openSession.mutate()} disabled={openSession.isPending}>
                {openSession.isPending && <Loader2 className="h-[1rem] w-[1rem] animate-spin mr-[0.375rem]" />}
                Openen
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // --- Active session: Split view POS ---
  return (
    <div className="space-y-[1rem]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-[0.75rem]">
          <Monitor className="h-[1.75rem] w-[1.75rem] text-primary" />
          <div>
            <h1 className="text-[1.25rem] font-bold tracking-tight">Kassa</h1>
            <p className="text-[0.75rem] text-muted-foreground">{activeSession.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-[0.5rem]">
          <Button variant="outline" size="sm" onClick={() => setShowOrders(!showOrders)} className="gap-[0.375rem]">
            <Receipt className="h-[0.875rem] w-[0.875rem]" />
            Orders ({orders.length})
          </Button>
          <Button variant="outline" size="sm" onClick={() => setClosingDialogOpen(true)} className="gap-[0.375rem]">
            <DoorClosed className="h-[0.875rem] w-[0.875rem]" />
            Kassa sluiten
          </Button>
        </div>
      </div>

      {/* Orders list (toggleable) */}
      {showOrders && (
        <Card>
          <CardHeader className="pb-[0.5rem]">
            <CardTitle className="text-[0.875rem]">Bestellingen deze sessie</CardTitle>
          </CardHeader>
          <CardContent>
            {orders.length === 0 ? (
              <p className="text-[0.875rem] text-muted-foreground py-[1rem] text-center">Nog geen bestellingen</p>
            ) : (
              <div className="space-y-[0.25rem]">
                {orders.map(o => (
                  <div key={o.id} className="flex items-center justify-between p-[0.5rem] rounded-[var(--radius)] hover:bg-muted/50 text-[0.875rem]">
                    <div className="flex items-center gap-[0.75rem]">
                      <span className="font-mono text-muted-foreground text-[0.75rem]">{o.number}</span>
                      <span>{o.customerName || 'Klant'}</span>
                      <Badge variant={o.status === 'paid' ? 'default' : 'secondary'} className="text-[0.625rem]">
                        {o.status === 'paid' ? 'Betaald' : o.status === 'draft' ? 'Open' : 'Geannuleerd'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-[0.75rem]">
                      <span className="font-medium">{fmtCurrency(o.amountTotal)}</span>
                      {o.status === 'draft' && (
                        <Button size="sm" variant="outline" onClick={() => { setPayingOrderId(o.id); setPayDialogOpen(true); }} className="text-[0.75rem]">
                          Betalen
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Split view: Products left, Cart right (Odoo POS layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_22rem] gap-[1rem]">
        {/* Left: Product Grid */}
        <Card>
          <CardHeader className="pb-[0.5rem]">
            <CardTitle className="text-[0.875rem]">Producten</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-[0.5rem] mb-[1rem]">
              {QUICK_PRODUCTS.map(p => (
                <button
                  key={p.name}
                  onClick={() => addToCart(p.name, p.price)}
                  className="flex flex-col items-center justify-center p-[0.75rem] rounded-[var(--radius)] border border-border hover:border-primary hover:bg-primary/5 transition-colors text-center min-h-[4.5rem]"
                >
                  <span className="text-[0.8125rem] font-medium leading-tight">{p.name}</span>
                  <span className="text-[0.75rem] text-muted-foreground mt-[0.25rem]">{fmtCurrency(p.price)}</span>
                </button>
              ))}
            </div>

            {/* Custom product */}
            <Separator className="my-[0.75rem]" />
            <div className="flex items-end gap-[0.5rem]">
              <div className="flex-1 space-y-[0.25rem]">
                <label className="text-[0.75rem] text-muted-foreground">Product</label>
                <Input
                  placeholder="Naam..."
                  value={customProduct}
                  onChange={e => setCustomProduct(e.target.value)}
                  className="text-[0.875rem]"
                  onKeyDown={e => e.key === 'Enter' && addCustomProduct()}
                />
              </div>
              <div className="w-[6rem] space-y-[0.25rem]">
                <label className="text-[0.75rem] text-muted-foreground">Prijs</label>
                <Input
                  type="number" min="0" step="0.01"
                  placeholder="0.00"
                  value={customPrice}
                  onChange={e => setCustomPrice(e.target.value)}
                  className="text-[0.875rem]"
                  onKeyDown={e => e.key === 'Enter' && addCustomProduct()}
                />
              </div>
              <Button size="icon" variant="outline" onClick={addCustomProduct} className="h-[2.25rem] w-[2.25rem] shrink-0">
                <Plus className="h-[1rem] w-[1rem]" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Right: Current Order */}
        <Card className="flex flex-col">
          <CardHeader className="pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] flex items-center gap-[0.375rem]">
              <ShoppingCart className="h-[1rem] w-[1rem]" /> Huidige bestelling
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            {/* Customer */}
            <Input
              placeholder="Klantnaam (optioneel)"
              value={customerName}
              onChange={e => setCustomerName(e.target.value)}
              className="text-[0.875rem] mb-[0.75rem]"
            />

            {/* Lines */}
            <ScrollArea className="flex-1 min-h-[12rem] max-h-[24rem]">
              {currentLines.length === 0 ? (
                <p className="text-[0.875rem] text-muted-foreground text-center py-[2rem]">
                  Klik op een product om toe te voegen
                </p>
              ) : (
                <div className="space-y-[0.375rem]">
                  {currentLines.map((line, idx) => (
                    <div key={idx} className="flex items-center justify-between py-[0.375rem] px-[0.25rem] rounded-[var(--radius)] hover:bg-muted/30">
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.8125rem] font-medium truncate">{line.productName}</p>
                        <p className="text-[0.6875rem] text-muted-foreground">
                          {fmtCurrency(line.unitPrice)} per stuk
                        </p>
                      </div>
                      <div className="flex items-center gap-[0.25rem] shrink-0">
                        <Button variant="ghost" size="icon" className="h-[1.5rem] w-[1.5rem]" onClick={() => updateQty(idx, -1)}>
                          <Minus className="h-[0.625rem] w-[0.625rem]" />
                        </Button>
                        <span className="text-[0.8125rem] font-medium w-[1.5rem] text-center">{line.quantity}</span>
                        <Button variant="ghost" size="icon" className="h-[1.5rem] w-[1.5rem]" onClick={() => updateQty(idx, 1)}>
                          <Plus className="h-[0.625rem] w-[0.625rem]" />
                        </Button>
                        <span className="text-[0.8125rem] font-medium w-[4rem] text-right">{fmtCurrency(line.subtotal)}</span>
                        <Button variant="ghost" size="icon" className="h-[1.5rem] w-[1.5rem]" onClick={() => removeFromCart(idx)}>
                          <X className="h-[0.625rem] w-[0.625rem]" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>

            {/* Total + Pay */}
            <Separator className="my-[0.75rem]" />
            <div className="flex items-center justify-between mb-[0.75rem]">
              <span className="text-[1rem] font-semibold">Totaal</span>
              <span className="text-[1.25rem] font-bold">{fmtCurrency(cartTotal)}</span>
            </div>
            <Button
              className="w-full gap-[0.375rem]"
              size="lg"
              disabled={currentLines.length === 0 || placeOrder.isPending}
              onClick={() => placeOrder.mutate()}
            >
              {placeOrder.isPending ? <Loader2 className="h-[1rem] w-[1rem] animate-spin" /> : <CreditCard className="h-[1rem] w-[1rem]" />}
              Bestelling plaatsen
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Payment Dialog */}
      <Dialog open={payDialogOpen} onOpenChange={(open) => { if (!open) { setPayDialogOpen(false); setPayingOrderId(null); } }}>
        <DialogContent className="max-w-[22rem]">
          <DialogHeader>
            <DialogTitle>Betaling</DialogTitle>
          </DialogHeader>
          <div className="space-y-[1rem]">
            {payingOrder && (
              <div className="text-center">
                <p className="text-[0.875rem] text-muted-foreground">{payingOrder.number}</p>
                <p className="text-[1.5rem] font-bold mt-[0.25rem]">{fmtCurrency(payingOrder.amountTotal)}</p>
              </div>
            )}
            {/* If we just placed the order but it's not in the cache yet, show cart total */}
            {!payingOrder && payingOrderId && (
              <div className="text-center">
                <p className="text-[1.5rem] font-bold">{fmtCurrency(cartTotal)}</p>
              </div>
            )}
            <div className="grid grid-cols-3 gap-[0.5rem]">
              {(['cash', 'card', 'online'] as const).map(method => {
                const Icon = PAYMENT_ICONS[method];
                return (
                  <button
                    key={method}
                    onClick={() => setPayMethod(method)}
                    className={`flex flex-col items-center gap-[0.375rem] p-[0.75rem] rounded-[var(--radius)] border-2 transition-colors ${
                      payMethod === method
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:border-muted-foreground/30'
                    }`}
                  >
                    <Icon className="h-[1.5rem] w-[1.5rem]" />
                    <span className="text-[0.75rem] font-medium">{PAYMENT_LABELS[method]}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setPayDialogOpen(false); setPayingOrderId(null); }}>Annuleren</Button>
            <Button onClick={() => payOrder.mutate()} disabled={payOrder.isPending} className="gap-[0.375rem]">
              {payOrder.isPending && <Loader2 className="h-[1rem] w-[1rem] animate-spin" />}
              Betalen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close Session Dialog */}
      <Dialog open={closingDialogOpen} onOpenChange={setClosingDialogOpen}>
        <DialogContent className="max-w-[24rem]">
          <DialogHeader>
            <DialogTitle>Kassa sluiten</DialogTitle>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div className="grid grid-cols-2 gap-[0.75rem] text-[0.875rem]">
              <div>
                <p className="text-[0.75rem] text-muted-foreground">Startsaldo</p>
                <p className="font-medium">{fmtCurrency(activeSession.openingBalance)}</p>
              </div>
              <div>
                <p className="text-[0.75rem] text-muted-foreground">Bestellingen</p>
                <p className="font-medium">{orders.length}</p>
              </div>
            </div>
            <div className="space-y-[0.25rem]">
              <label className="text-[0.8125rem] font-medium">Eindsaldo</label>
              <Input
                type="number" min="0" step="0.01"
                placeholder="0.00"
                value={closingBalance}
                onChange={e => setClosingBalance(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClosingDialogOpen(false)}>Annuleren</Button>
            <Button onClick={() => closeSession.mutate()} disabled={closeSession.isPending} variant="destructive">
              {closeSession.isPending && <Loader2 className="h-[1rem] w-[1rem] animate-spin mr-[0.375rem]" />}
              Sluiten
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
