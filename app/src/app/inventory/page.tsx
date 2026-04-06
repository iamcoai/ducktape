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
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Plus,
  Trash2,
  Loader2,
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Search,
  Pencil,
  X,
  BarChart3,
  PackageCheck,
  Euro,
} from 'lucide-react';

/* ---------- Types ---------- */

interface InventoryProduct {
  id: string;
  name: string;
  sku: string | null;
  description: string | null;
  category: string;
  unitPrice: number;
  costPrice: number;
  quantity: number;
  minStock: number;
  unit: string;
  weight: number | null;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
}

interface StockLocation {
  id: string;
  name: string;
  type: string;
  parentId: string | null;
  parent: { id: string; name: string } | null;
  children: { id: string; name: string; type: string }[];
  _count?: { movesFrom: number; movesTo: number };
}

interface StockMove {
  id: string;
  productId: string;
  product: { id: string; name: string; sku: string | null; unit: string };
  type: string;
  quantity: number;
  fromLocation: { id: string; name: string; type: string } | null;
  toLocation: { id: string; name: string; type: string } | null;
  reference: string | null;
  notes: string | null;
  status: string;
  date: string;
}

interface Stats {
  totalProducts: number;
  totalStockValue: number;
  lowStockCount: number;
  movesToday: number;
  totalLocations: number;
  movesThisWeek: number;
}

/* ---------- Helpers ---------- */

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(amount);
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('nl-NL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

const moveTypeConfig: Record<string, { label: string; icon: typeof ArrowDownToLine; color: string }> = {
  in: { label: 'Inkomend', icon: ArrowDownToLine, color: 'text-green-600' },
  out: { label: 'Uitgaand', icon: ArrowUpFromLine, color: 'text-red-600' },
  transfer: { label: 'Transfer', icon: ArrowLeftRight, color: 'text-blue-600' },
};

const moveStatusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  draft: { label: 'Concept', variant: 'secondary' },
  confirmed: { label: 'Bevestigd', variant: 'default' },
  done: { label: 'Verwerkt', variant: 'outline' },
  cancelled: { label: 'Geannuleerd', variant: 'destructive' },
};

const locationTypeConfig: Record<string, { label: string; color: string }> = {
  internal: { label: 'Intern', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' },
  supplier: { label: 'Leverancier', color: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' },
  customer: { label: 'Klant', color: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200' },
};

/* ---------- Page component ---------- */

export default function InventoryPage() {
  const [activeTab, setActiveTab] = useState('products');
  const [products, setProducts] = useState<InventoryProduct[]>([]);
  const [moves, setMoves] = useState<StockMove[]>([]);
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Product form
  const [showProductDialog, setShowProductDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<InventoryProduct | null>(null);
  const [productForm, setProductForm] = useState({
    name: '', sku: '', description: '', category: 'Algemeen',
    unitPrice: '', costPrice: '', quantity: '', minStock: '', unit: 'stuks', weight: '',
  });
  const [saving, setSaving] = useState(false);

  // Move form
  const [showMoveDialog, setShowMoveDialog] = useState(false);
  const [moveForm, setMoveForm] = useState({
    productId: '', type: 'in', quantity: '', fromLocationId: '', toLocationId: '', notes: '',
  });

  // Location form
  const [showLocationDialog, setShowLocationDialog] = useState(false);
  const [locationForm, setLocationForm] = useState({
    name: '', type: 'internal', parentId: '',
  });

  /* ---------- Fetch data ---------- */

  const fetchProducts = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      const res = await fetch(`/api/inventory/products?${params}`);
      if (res.ok) setProducts(await res.json());
    } catch (e) { console.error('Fetch products error:', e); }
  }, [search]);

  const fetchMoves = useCallback(async () => {
    try {
      const res = await fetch('/api/inventory/moves');
      if (res.ok) setMoves(await res.json());
    } catch (e) { console.error('Fetch moves error:', e); }
  }, []);

  const fetchLocations = useCallback(async () => {
    try {
      const res = await fetch('/api/inventory/locations');
      if (res.ok) setLocations(await res.json());
    } catch (e) { console.error('Fetch locations error:', e); }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/inventory/stats');
      if (res.ok) setStats(await res.json());
    } catch (e) { console.error('Fetch stats error:', e); }
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchProducts(), fetchMoves(), fetchLocations(), fetchStats()])
      .finally(() => setLoading(false));
  }, [fetchProducts, fetchMoves, fetchLocations, fetchStats]);

  /* ---------- Product CRUD ---------- */

  function openProductCreate() {
    setEditingProduct(null);
    setProductForm({
      name: '', sku: '', description: '', category: 'Algemeen',
      unitPrice: '', costPrice: '', quantity: '', minStock: '', unit: 'stuks', weight: '',
    });
    setShowProductDialog(true);
  }

  function openProductEdit(product: InventoryProduct) {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      sku: product.sku || '',
      description: product.description || '',
      category: product.category,
      unitPrice: String(product.unitPrice),
      costPrice: String(product.costPrice),
      quantity: String(product.quantity),
      minStock: String(product.minStock),
      unit: product.unit,
      weight: product.weight ? String(product.weight) : '',
    });
    setShowProductDialog(true);
  }

  async function saveProduct() {
    setSaving(true);
    try {
      const url = editingProduct
        ? `/api/inventory/products/${editingProduct.id}`
        : '/api/inventory/products';
      const method = editingProduct ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(productForm),
      });

      if (res.ok) {
        setShowProductDialog(false);
        fetchProducts();
        fetchStats();
      } else {
        const err = await res.json();
        alert(err.error || 'Fout bij opslaan');
      }
    } catch {
      alert('Fout bij opslaan');
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(id: string) {
    if (!confirm('Weet je zeker dat je dit product wilt verwijderen?')) return;
    try {
      const res = await fetch(`/api/inventory/products/${id}`, { method: 'DELETE' });
      if (res.ok) { fetchProducts(); fetchStats(); }
    } catch (e) { console.error('Delete error:', e); }
  }

  /* ---------- Move CRUD ---------- */

  function openMoveCreate() {
    setMoveForm({ productId: '', type: 'in', quantity: '', fromLocationId: '', toLocationId: '', notes: '' });
    setShowMoveDialog(true);
  }

  async function saveMove() {
    setSaving(true);
    try {
      const res = await fetch('/api/inventory/moves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(moveForm),
      });

      if (res.ok) {
        setShowMoveDialog(false);
        fetchMoves();
        fetchStats();
      } else {
        const err = await res.json();
        alert(err.error || 'Fout bij opslaan');
      }
    } catch {
      alert('Fout bij opslaan');
    } finally {
      setSaving(false);
    }
  }

  async function confirmMove(id: string) {
    try {
      const res = await fetch(`/api/inventory/moves/${id}/confirm`, { method: 'POST' });
      if (res.ok) {
        fetchMoves();
        fetchProducts();
        fetchStats();
      } else {
        const err = await res.json();
        alert(err.error || 'Fout bij bevestigen');
      }
    } catch (e) { console.error('Confirm error:', e); }
  }

  async function cancelMove(id: string) {
    try {
      const res = await fetch(`/api/inventory/moves/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled' }),
      });
      if (res.ok) { fetchMoves(); fetchStats(); }
    } catch (e) { console.error('Cancel error:', e); }
  }

  /* ---------- Location CRUD ---------- */

  function openLocationCreate() {
    setLocationForm({ name: '', type: 'internal', parentId: '' });
    setShowLocationDialog(true);
  }

  async function saveLocation() {
    setSaving(true);
    try {
      const res = await fetch('/api/inventory/locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(locationForm),
      });

      if (res.ok) {
        setShowLocationDialog(false);
        fetchLocations();
        fetchStats();
      } else {
        const err = await res.json();
        alert(err.error || 'Fout bij opslaan');
      }
    } catch {
      alert('Fout bij opslaan');
    } finally {
      setSaving(false);
    }
  }

  /* ---------- Render ---------- */

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  const lowStockProducts = products.filter((p) => p.quantity <= p.minStock && p.minStock > 0);

  return (
    <div className="flex flex-col gap-[1.5rem] p-[1.5rem]">
      {/* Header — Odoo style: title left, primary action right */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-tight">Voorraad</h1>
          <p className="text-[0.875rem] text-muted-foreground">
            Beheer je producten, voorraad en locaties
          </p>
        </div>
      </div>

      {/* Stats cards — Odoo stat buttons pattern */}
      {stats && (
        <div className="grid grid-cols-2 gap-[1rem] sm:grid-cols-3 lg:grid-cols-6">
          <Card>
            <CardContent className="flex flex-col items-center justify-center p-[1rem]">
              <Package className="h-[1.5rem] w-[1.5rem] text-muted-foreground mb-[0.25rem]" />
              <p className="text-[1.5rem] font-bold">{stats.totalProducts}</p>
              <p className="text-[0.75rem] text-muted-foreground">Producten</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col items-center justify-center p-[1rem]">
              <Euro className="h-[1.5rem] w-[1.5rem] text-muted-foreground mb-[0.25rem]" />
              <p className="text-[1.5rem] font-bold">{formatCurrency(stats.totalStockValue)}</p>
              <p className="text-[0.75rem] text-muted-foreground">Voorraadwaarde</p>
            </CardContent>
          </Card>
          <Card className={stats.lowStockCount > 0 ? 'border-red-300 dark:border-red-800' : ''}>
            <CardContent className="flex flex-col items-center justify-center p-[1rem]">
              <AlertTriangle className={`h-[1.5rem] w-[1.5rem] mb-[0.25rem] ${stats.lowStockCount > 0 ? 'text-red-500' : 'text-muted-foreground'}`} />
              <p className={`text-[1.5rem] font-bold ${stats.lowStockCount > 0 ? 'text-red-600 dark:text-red-400' : ''}`}>{stats.lowStockCount}</p>
              <p className="text-[0.75rem] text-muted-foreground">Lage voorraad</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col items-center justify-center p-[1rem]">
              <PackageCheck className="h-[1.5rem] w-[1.5rem] text-muted-foreground mb-[0.25rem]" />
              <p className="text-[1.5rem] font-bold">{stats.movesToday}</p>
              <p className="text-[0.75rem] text-muted-foreground">Bewegingen vandaag</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col items-center justify-center p-[1rem]">
              <BarChart3 className="h-[1.5rem] w-[1.5rem] text-muted-foreground mb-[0.25rem]" />
              <p className="text-[1.5rem] font-bold">{stats.movesThisWeek}</p>
              <p className="text-[0.75rem] text-muted-foreground">Deze week</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col items-center justify-center p-[1rem]">
              <MapPin className="h-[1.5rem] w-[1.5rem] text-muted-foreground mb-[0.25rem]" />
              <p className="text-[1.5rem] font-bold">{stats.totalLocations}</p>
              <p className="text-[0.75rem] text-muted-foreground">Locaties</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Low stock alerts — Odoo style warning banner */}
      {lowStockProducts.length > 0 && (
        <Card className="border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/30">
          <CardHeader className="pb-[0.5rem]">
            <CardTitle className="flex items-center gap-[0.5rem] text-[1rem] text-red-700 dark:text-red-400">
              <AlertTriangle className="h-[1.25rem] w-[1.25rem]" />
              Lage voorraad waarschuwingen ({lowStockProducts.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-[0.5rem]">
              {lowStockProducts.map((p) => (
                <Badge key={p.id} variant="destructive" className="text-[0.75rem]">
                  {p.name}: {p.quantity} / {p.minStock} {p.unit}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs — Odoo notebook pattern: Producten / Bewegingen / Locaties */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex items-center justify-between gap-[1rem] flex-wrap">
          <TabsList>
            <TabsTrigger value="products">Producten</TabsTrigger>
            <TabsTrigger value="moves">Voorraad Bewegingen</TabsTrigger>
            <TabsTrigger value="locations">Locaties</TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-[0.5rem]">
            {activeTab === 'products' && (
              <>
                <div className="relative">
                  <Search className="absolute left-[0.625rem] top-1/2 h-[1rem] w-[1rem] -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Zoek product..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-[2rem] w-[16rem]"
                  />
                </div>
                <Button onClick={openProductCreate}>
                  <Plus className="mr-[0.375rem] h-[1rem] w-[1rem]" /> Product
                </Button>
              </>
            )}
            {activeTab === 'moves' && (
              <Button onClick={openMoveCreate}>
                <Plus className="mr-[0.375rem] h-[1rem] w-[1rem]" /> Beweging
              </Button>
            )}
            {activeTab === 'locations' && (
              <Button onClick={openLocationCreate}>
                <Plus className="mr-[0.375rem] h-[1rem] w-[1rem]" /> Locatie
              </Button>
            )}
          </div>
        </div>

        {/* ============================================================ */}
        {/*  PRODUCTS TAB — Odoo product list: naam, SKU, qty, prijs     */}
        {/* ============================================================ */}
        <TabsContent value="products" className="mt-[1rem]">
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-[0.875rem]">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">Product</th>
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">SKU</th>
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">Categorie</th>
                      <th className="px-[1rem] py-[0.75rem] text-right font-medium">Voorraad</th>
                      <th className="px-[1rem] py-[0.75rem] text-right font-medium">Min.</th>
                      <th className="px-[1rem] py-[0.75rem] text-right font-medium">Verkoopprijs</th>
                      <th className="px-[1rem] py-[0.75rem] text-right font-medium">Kostprijs</th>
                      <th className="px-[1rem] py-[0.75rem] text-center font-medium">Acties</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-[1rem] py-[3rem] text-center text-muted-foreground">
                          <Package className="mx-auto h-[2rem] w-[2rem] mb-[0.5rem] opacity-50" />
                          Geen producten gevonden. Maak je eerste product aan.
                        </td>
                      </tr>
                    ) : (
                      products.map((product) => {
                        const isLowStock = product.quantity <= product.minStock && product.minStock > 0;
                        return (
                          <tr key={product.id} className="border-b hover:bg-muted/30 transition-colors">
                            <td className="px-[1rem] py-[0.75rem] font-medium">{product.name}</td>
                            <td className="px-[1rem] py-[0.75rem] text-muted-foreground font-mono text-[0.8125rem]">
                              {product.sku || '-'}
                            </td>
                            <td className="px-[1rem] py-[0.75rem]">
                              <Badge variant="secondary" className="text-[0.75rem]">{product.category}</Badge>
                            </td>
                            {/* Odoo pattern: qty colored red if below min, green if ok */}
                            <td className={`px-[1rem] py-[0.75rem] text-right font-bold ${isLowStock ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                              {product.quantity} {product.unit}
                              {isLowStock && (
                                <AlertTriangle className="inline ml-[0.25rem] h-[0.875rem] w-[0.875rem] text-red-500" />
                              )}
                            </td>
                            <td className="px-[1rem] py-[0.75rem] text-right text-muted-foreground">
                              {product.minStock > 0 ? `${product.minStock} ${product.unit}` : '-'}
                            </td>
                            <td className="px-[1rem] py-[0.75rem] text-right">{formatCurrency(product.unitPrice)}</td>
                            <td className="px-[1rem] py-[0.75rem] text-right text-muted-foreground">{formatCurrency(product.costPrice)}</td>
                            <td className="px-[1rem] py-[0.75rem]">
                              <div className="flex items-center justify-center gap-[0.25rem]">
                                <Button variant="ghost" size="icon" className="h-[2rem] w-[2rem]" onClick={() => openProductEdit(product)}>
                                  <Pencil className="h-[0.875rem] w-[0.875rem]" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-[2rem] w-[2rem] text-destructive" onClick={() => deleteProduct(product.id)}>
                                  <Trash2 className="h-[0.875rem] w-[0.875rem]" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================ */}
        {/*  MOVES TAB — Odoo stock.move list: reference, product,       */}
        {/*  from/to, qty, status badge                                  */}
        {/* ============================================================ */}
        <TabsContent value="moves" className="mt-[1rem]">
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-[0.875rem]">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">Referentie</th>
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">Product</th>
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">Type</th>
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">Van</th>
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">Naar</th>
                      <th className="px-[1rem] py-[0.75rem] text-right font-medium">Aantal</th>
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">Datum</th>
                      <th className="px-[1rem] py-[0.75rem] text-center font-medium">Status</th>
                      <th className="px-[1rem] py-[0.75rem] text-center font-medium">Acties</th>
                    </tr>
                  </thead>
                  <tbody>
                    {moves.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-[1rem] py-[3rem] text-center text-muted-foreground">
                          <ArrowLeftRight className="mx-auto h-[2rem] w-[2rem] mb-[0.5rem] opacity-50" />
                          Geen bewegingen. Maak een voorraadbeweging aan.
                        </td>
                      </tr>
                    ) : (
                      moves.map((move) => {
                        const typeConf = moveTypeConfig[move.type] || moveTypeConfig.in;
                        const statusConf = moveStatusConfig[move.status] || moveStatusConfig.draft;
                        const TypeIcon = typeConf.icon;
                        return (
                          <tr key={move.id} className="border-b hover:bg-muted/30 transition-colors">
                            <td className="px-[1rem] py-[0.75rem] font-mono text-[0.8125rem] font-medium">
                              {move.reference || '-'}
                            </td>
                            <td className="px-[1rem] py-[0.75rem]">{move.product.name}</td>
                            <td className="px-[1rem] py-[0.75rem]">
                              <span className={`flex items-center gap-[0.375rem] ${typeConf.color}`}>
                                <TypeIcon className="h-[1rem] w-[1rem]" />
                                {typeConf.label}
                              </span>
                            </td>
                            <td className="px-[1rem] py-[0.75rem] text-muted-foreground">
                              {move.fromLocation?.name || '-'}
                            </td>
                            <td className="px-[1rem] py-[0.75rem] text-muted-foreground">
                              {move.toLocation?.name || '-'}
                            </td>
                            {/* Odoo pattern: qty colored by direction */}
                            <td className={`px-[1rem] py-[0.75rem] text-right font-bold ${move.type === 'in' ? 'text-green-600 dark:text-green-400' : move.type === 'out' ? 'text-red-600 dark:text-red-400' : ''}`}>
                              {move.quantity} {move.product.unit}
                            </td>
                            <td className="px-[1rem] py-[0.75rem] text-muted-foreground">{formatDate(move.date)}</td>
                            <td className="px-[1rem] py-[0.75rem] text-center">
                              <Badge variant={statusConf.variant}>{statusConf.label}</Badge>
                            </td>
                            <td className="px-[1rem] py-[0.75rem]">
                              <div className="flex items-center justify-center gap-[0.25rem]">
                                {move.status === 'draft' && (
                                  <>
                                    <Button variant="ghost" size="icon" className="h-[2rem] w-[2rem] text-green-600" onClick={() => confirmMove(move.id)} title="Bevestigen">
                                      <CheckCircle2 className="h-[0.875rem] w-[0.875rem]" />
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-[2rem] w-[2rem] text-destructive" onClick={() => cancelMove(move.id)} title="Annuleren">
                                      <X className="h-[0.875rem] w-[0.875rem]" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================ */}
        {/*  LOCATIONS TAB — Odoo stock.location list: name, type, parent*/}
        {/* ============================================================ */}
        <TabsContent value="locations" className="mt-[1rem]">
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-[0.875rem]">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">Locatie</th>
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">Type</th>
                      <th className="px-[1rem] py-[0.75rem] text-left font-medium">Bovenliggend</th>
                      <th className="px-[1rem] py-[0.75rem] text-right font-medium">Sub-locaties</th>
                      <th className="px-[1rem] py-[0.75rem] text-right font-medium">Bewegingen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {locations.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-[1rem] py-[3rem] text-center text-muted-foreground">
                          <MapPin className="mx-auto h-[2rem] w-[2rem] mb-[0.5rem] opacity-50" />
                          Geen locaties. Maak je eerste locatie aan.
                        </td>
                      </tr>
                    ) : (
                      locations.map((loc) => {
                        const typeConf = locationTypeConfig[loc.type] || locationTypeConfig.internal;
                        const totalMoves = (loc._count?.movesFrom || 0) + (loc._count?.movesTo || 0);
                        return (
                          <tr key={loc.id} className="border-b hover:bg-muted/30 transition-colors">
                            <td className="px-[1rem] py-[0.75rem] font-medium">{loc.name}</td>
                            <td className="px-[1rem] py-[0.75rem]">
                              <span className={`inline-flex rounded-full px-[0.5rem] py-[0.125rem] text-[0.75rem] font-medium ${typeConf.color}`}>
                                {typeConf.label}
                              </span>
                            </td>
                            <td className="px-[1rem] py-[0.75rem] text-muted-foreground">
                              {loc.parent?.name || '-'}
                            </td>
                            <td className="px-[1rem] py-[0.75rem] text-right">
                              {loc.children.length > 0 ? loc.children.length : '-'}
                            </td>
                            <td className="px-[1rem] py-[0.75rem] text-right text-muted-foreground">
                              {totalMoves}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ============================================================ */}
      {/*  PRODUCT DIALOG — Odoo form: groups of fields                */}
      {/* ============================================================ */}
      <Dialog open={showProductDialog} onOpenChange={setShowProductDialog}>
        <DialogContent className="max-w-[32rem]">
          <DialogHeader>
            <DialogTitle>{editingProduct ? 'Product bewerken' : 'Nieuw product'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-[1rem] py-[1rem]">
            <div className="grid gap-[0.5rem]">
              <label className="text-[0.875rem] font-medium">Productnaam *</label>
              <Input
                value={productForm.name}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                placeholder="Bijv. Schroeven M6x30"
              />
            </div>
            <div className="grid grid-cols-2 gap-[1rem]">
              <div className="grid gap-[0.5rem]">
                <label className="text-[0.875rem] font-medium">SKU</label>
                <Input
                  value={productForm.sku}
                  onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                  placeholder="Bijv. SCH-M6-30"
                />
              </div>
              <div className="grid gap-[0.5rem]">
                <label className="text-[0.875rem] font-medium">Categorie</label>
                <Input
                  value={productForm.category}
                  onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                  placeholder="Bijv. Bevestigingsmaterialen"
                />
              </div>
            </div>
            <div className="grid gap-[0.5rem]">
              <label className="text-[0.875rem] font-medium">Beschrijving</label>
              <Input
                value={productForm.description}
                onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                placeholder="Optionele omschrijving"
              />
            </div>
            <div className="grid grid-cols-2 gap-[1rem]">
              <div className="grid gap-[0.5rem]">
                <label className="text-[0.875rem] font-medium">Verkoopprijs</label>
                <Input
                  type="number"
                  step="0.01"
                  value={productForm.unitPrice}
                  onChange={(e) => setProductForm({ ...productForm, unitPrice: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div className="grid gap-[0.5rem]">
                <label className="text-[0.875rem] font-medium">Kostprijs</label>
                <Input
                  type="number"
                  step="0.01"
                  value={productForm.costPrice}
                  onChange={(e) => setProductForm({ ...productForm, costPrice: e.target.value })}
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-[1rem]">
              <div className="grid gap-[0.5rem]">
                <label className="text-[0.875rem] font-medium">Voorraad</label>
                <Input
                  type="number"
                  value={productForm.quantity}
                  onChange={(e) => setProductForm({ ...productForm, quantity: e.target.value })}
                  placeholder="0"
                />
              </div>
              <div className="grid gap-[0.5rem]">
                <label className="text-[0.875rem] font-medium">Min. voorraad</label>
                <Input
                  type="number"
                  value={productForm.minStock}
                  onChange={(e) => setProductForm({ ...productForm, minStock: e.target.value })}
                  placeholder="0"
                />
              </div>
              <div className="grid gap-[0.5rem]">
                <label className="text-[0.875rem] font-medium">Eenheid</label>
                <Input
                  value={productForm.unit}
                  onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                  placeholder="stuks"
                />
              </div>
            </div>
            <div className="grid gap-[0.5rem]">
              <label className="text-[0.875rem] font-medium">Gewicht (kg)</label>
              <Input
                type="number"
                step="0.01"
                value={productForm.weight}
                onChange={(e) => setProductForm({ ...productForm, weight: e.target.value })}
                placeholder="Optioneel"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowProductDialog(false)}>Annuleren</Button>
            <Button onClick={saveProduct} disabled={saving || !productForm.name.trim()}>
              {saving && <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" />}
              {editingProduct ? 'Opslaan' : 'Aanmaken'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============================================================ */}
      {/*  MOVE DIALOG — Odoo picking form: product, type, qty, locs   */}
      {/* ============================================================ */}
      <Dialog open={showMoveDialog} onOpenChange={setShowMoveDialog}>
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle>Nieuwe voorraadbeweging</DialogTitle>
          </DialogHeader>
          <div className="grid gap-[1rem] py-[1rem]">
            <div className="grid gap-[0.5rem]">
              <label className="text-[0.875rem] font-medium">Product *</label>
              <Select value={moveForm.productId} onValueChange={(v) => setMoveForm({ ...moveForm, productId: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecteer product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name} {p.sku ? `(${p.sku})` : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-[1rem]">
              <div className="grid gap-[0.5rem]">
                <label className="text-[0.875rem] font-medium">Type *</label>
                <Select value={moveForm.type} onValueChange={(v) => setMoveForm({ ...moveForm, type: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="in">Inkomend</SelectItem>
                    <SelectItem value="out">Uitgaand</SelectItem>
                    <SelectItem value="transfer">Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-[0.5rem]">
                <label className="text-[0.875rem] font-medium">Aantal *</label>
                <Input
                  type="number"
                  min="1"
                  value={moveForm.quantity}
                  onChange={(e) => setMoveForm({ ...moveForm, quantity: e.target.value })}
                  placeholder="0"
                />
              </div>
            </div>
            {locations.length > 0 && (
              <div className="grid grid-cols-2 gap-[1rem]">
                <div className="grid gap-[0.5rem]">
                  <label className="text-[0.875rem] font-medium">Van locatie</label>
                  <Select value={moveForm.fromLocationId} onValueChange={(v) => setMoveForm({ ...moveForm, fromLocationId: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Optioneel" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Geen</SelectItem>
                      {locations.map((l) => (
                        <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-[0.5rem]">
                  <label className="text-[0.875rem] font-medium">Naar locatie</label>
                  <Select value={moveForm.toLocationId} onValueChange={(v) => setMoveForm({ ...moveForm, toLocationId: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Optioneel" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Geen</SelectItem>
                      {locations.map((l) => (
                        <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <div className="grid gap-[0.5rem]">
              <label className="text-[0.875rem] font-medium">Notitie</label>
              <Input
                value={moveForm.notes}
                onChange={(e) => setMoveForm({ ...moveForm, notes: e.target.value })}
                placeholder="Optionele notitie"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMoveDialog(false)}>Annuleren</Button>
            <Button onClick={saveMove} disabled={saving || !moveForm.productId || !moveForm.quantity}>
              {saving && <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" />}
              Aanmaken
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============================================================ */}
      {/*  LOCATION DIALOG — Odoo location form: name, type, parent    */}
      {/* ============================================================ */}
      <Dialog open={showLocationDialog} onOpenChange={setShowLocationDialog}>
        <DialogContent className="max-w-[24rem]">
          <DialogHeader>
            <DialogTitle>Nieuwe locatie</DialogTitle>
          </DialogHeader>
          <div className="grid gap-[1rem] py-[1rem]">
            <div className="grid gap-[0.5rem]">
              <label className="text-[0.875rem] font-medium">Locatienaam *</label>
              <Input
                value={locationForm.name}
                onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })}
                placeholder="Bijv. Magazijn A"
              />
            </div>
            <div className="grid gap-[0.5rem]">
              <label className="text-[0.875rem] font-medium">Type</label>
              <Select value={locationForm.type} onValueChange={(v) => setLocationForm({ ...locationForm, type: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="internal">Intern</SelectItem>
                  <SelectItem value="supplier">Leverancier</SelectItem>
                  <SelectItem value="customer">Klant</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {locations.length > 0 && (
              <div className="grid gap-[0.5rem]">
                <label className="text-[0.875rem] font-medium">Bovenliggende locatie</label>
                <Select value={locationForm.parentId} onValueChange={(v) => setLocationForm({ ...locationForm, parentId: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Geen (top-level)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Geen</SelectItem>
                    {locations.map((l) => (
                      <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLocationDialog(false)}>Annuleren</Button>
            <Button onClick={saveLocation} disabled={saving || !locationForm.name.trim()}>
              {saving && <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" />}
              Aanmaken
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
