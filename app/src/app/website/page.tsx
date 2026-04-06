'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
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
  Globe,
  ShoppingBag,
  FileText,
  Tag,
  Package,
  ClipboardList,
  Eye,
  EyeOff,
  Pencil,
  Star,
  StarOff,
  Search,
} from 'lucide-react';

/* ---------- Types ---------- */
interface WebPage {
  id: string;
  title: string;
  slug: string;
  content: string;
  isPublished: boolean;
  pageType: string;
  metaTitle: string | null;
  metaDescription: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

interface WebCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  parent: { id: string; name: string } | null;
  children: { id: string; name: string; slug: string }[];
  _count: { products: number };
  sortOrder: number;
}

interface WebProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  comparePrice: number | null;
  images: string;
  categoryId: string | null;
  category: { id: string; name: string; slug: string } | null;
  isPublished: boolean;
  isFeatured: boolean;
  stock: number;
  createdAt: string;
  updatedAt: string;
}

interface WebOrderItem {
  id: string;
  quantity: number;
  unitPrice: number;
  product: { id: string; name: string; slug: string; price: number };
}

interface WebOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  shippingAddress: string | null;
  status: string;
  totalAmount: number;
  notes: string | null;
  createdAt: string;
  cart: {
    items: WebOrderItem[];
  };
}

/* ---------- Tab type ---------- */
type TabKey = 'pages' | 'products' | 'categories' | 'orders';

/* ---------- Helpers ---------- */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function formatPrice(amount: number): string {
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(amount);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('nl-NL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

const orderStatusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  pending: { label: 'In afwachting', variant: 'secondary' },
  confirmed: { label: 'Bevestigd', variant: 'default' },
  shipped: { label: 'Verzonden', variant: 'default' },
  delivered: { label: 'Afgeleverd', variant: 'outline' },
  cancelled: { label: 'Geannuleerd', variant: 'destructive' },
};

/* ================================================================
   MAIN COMPONENT
   ================================================================ */
export default function WebsitePage() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') as TabKey | null;

  const [activeTab, setActiveTab] = useState<TabKey>(initialTab || 'pages');
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  /* --- Pages state --- */
  const [pages, setPages] = useState<WebPage[]>([]);
  const [showPageDialog, setShowPageDialog] = useState(false);
  const [editingPage, setEditingPage] = useState<WebPage | null>(null);
  const [pageForm, setPageForm] = useState({ title: '', slug: '', content: '', pageType: 'page', isPublished: false, metaTitle: '', metaDescription: '' });

  /* --- Products state --- */
  const [products, setProducts] = useState<WebProduct[]>([]);
  const [showProductDialog, setShowProductDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<WebProduct | null>(null);
  const [productForm, setProductForm] = useState({ name: '', slug: '', description: '', price: 0, comparePrice: 0, categoryId: '', isPublished: false, isFeatured: false, stock: 0 });

  /* --- Categories state --- */
  const [categories, setCategories] = useState<WebCategory[]>([]);
  const [showCategoryDialog, setShowCategoryDialog] = useState(false);
  const [categoryForm, setCategoryForm] = useState({ name: '', slug: '', description: '', parentId: '' });

  /* --- Orders state --- */
  const [orders, setOrders] = useState<WebOrder[]>([]);

  /* --- Fetch functions --- */
  const fetchPages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/pages');
      if (res.ok) setPages(await res.json());
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/products');
      if (res.ok) setProducts(await res.json());
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/categories');
      if (res.ok) setCategories(await res.json());
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/orders');
      if (res.ok) setOrders(await res.json());
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (activeTab === 'pages') fetchPages();
    if (activeTab === 'products') { fetchProducts(); fetchCategories(); }
    if (activeTab === 'categories') fetchCategories();
    if (activeTab === 'orders') fetchOrders();
  }, [activeTab, fetchPages, fetchProducts, fetchCategories, fetchOrders]);

  /* ================================================================
     PAGE CRUD
     ================================================================ */
  const openPageCreate = () => {
    setEditingPage(null);
    setPageForm({ title: '', slug: '', content: '', pageType: 'page', isPublished: false, metaTitle: '', metaDescription: '' });
    setShowPageDialog(true);
  };

  const openPageEdit = (page: WebPage) => {
    setEditingPage(page);
    setPageForm({
      title: page.title,
      slug: page.slug,
      content: page.content,
      pageType: page.pageType,
      isPublished: page.isPublished,
      metaTitle: page.metaTitle || '',
      metaDescription: page.metaDescription || '',
    });
    setShowPageDialog(true);
  };

  const savePage = async () => {
    if (!pageForm.title) return;
    const slug = pageForm.slug || slugify(pageForm.title);

    if (editingPage) {
      const res = await fetch(`/api/website/pages/${editingPage.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...pageForm, slug }),
      });
      if (res.ok) { setShowPageDialog(false); fetchPages(); }
    } else {
      const res = await fetch('/api/website/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...pageForm, slug }),
      });
      if (res.ok) { setShowPageDialog(false); fetchPages(); }
    }
  };

  const togglePagePublish = async (page: WebPage) => {
    await fetch(`/api/website/pages/${page.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublished: !page.isPublished }),
    });
    fetchPages();
  };

  const deletePage = async (id: string) => {
    if (!confirm('Weet je zeker dat je deze pagina wilt verwijderen?')) return;
    await fetch(`/api/website/pages/${id}`, { method: 'DELETE' });
    fetchPages();
  };

  /* ================================================================
     PRODUCT CRUD
     ================================================================ */
  const openProductCreate = () => {
    setEditingProduct(null);
    setProductForm({ name: '', slug: '', description: '', price: 0, comparePrice: 0, categoryId: '', isPublished: false, isFeatured: false, stock: 0 });
    setShowProductDialog(true);
  };

  const openProductEdit = (product: WebProduct) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      slug: product.slug,
      description: product.description,
      price: product.price,
      comparePrice: product.comparePrice || 0,
      categoryId: product.categoryId || '',
      isPublished: product.isPublished,
      isFeatured: product.isFeatured,
      stock: product.stock,
    });
    setShowProductDialog(true);
  };

  const saveProduct = async () => {
    if (!productForm.name) return;
    const slug = productForm.slug || slugify(productForm.name);
    const payload = {
      ...productForm,
      slug,
      comparePrice: productForm.comparePrice || null,
      categoryId: productForm.categoryId || null,
    };

    if (editingProduct) {
      const res = await fetch(`/api/website/products/${editingProduct.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) { setShowProductDialog(false); fetchProducts(); }
    } else {
      const res = await fetch('/api/website/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) { setShowProductDialog(false); fetchProducts(); }
    }
  };

  const toggleProductPublish = async (product: WebProduct) => {
    await fetch(`/api/website/products/${product.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublished: !product.isPublished }),
    });
    fetchProducts();
  };

  const toggleProductFeatured = async (product: WebProduct) => {
    await fetch(`/api/website/products/${product.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isFeatured: !product.isFeatured }),
    });
    fetchProducts();
  };

  const deleteProduct = async (id: string) => {
    if (!confirm('Weet je zeker dat je dit product wilt verwijderen?')) return;
    await fetch(`/api/website/products/${id}`, { method: 'DELETE' });
    fetchProducts();
  };

  /* ================================================================
     CATEGORY CRUD
     ================================================================ */
  const openCategoryCreate = () => {
    setCategoryForm({ name: '', slug: '', description: '', parentId: '' });
    setShowCategoryDialog(true);
  };

  const saveCategory = async () => {
    if (!categoryForm.name) return;
    const slug = categoryForm.slug || slugify(categoryForm.name);

    const res = await fetch('/api/website/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...categoryForm, slug, parentId: categoryForm.parentId || null }),
    });
    if (res.ok) { setShowCategoryDialog(false); fetchCategories(); }
  };

  /* ================================================================
     ORDER STATUS UPDATE
     ================================================================ */
  const updateOrderStatus = async (orderId: string, status: string) => {
    await fetch(`/api/website/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    fetchOrders();
  };

  /* --- Filtered data --- */
  const filteredPages = pages.filter((p) =>
    p.title.toLowerCase().includes(search.toLowerCase()) ||
    p.slug.toLowerCase().includes(search.toLowerCase())
  );
  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.slug.toLowerCase().includes(search.toLowerCase())
  );
  const filteredOrders = orders.filter((o) =>
    o.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
    o.customerName.toLowerCase().includes(search.toLowerCase())
  );

  /* --- Stats --- */
  const pageStats = {
    total: pages.length,
    published: pages.filter((p) => p.isPublished).length,
  };
  const productStats = {
    total: products.length,
    published: products.filter((p) => p.isPublished).length,
    featured: products.filter((p) => p.isFeatured).length,
  };
  const orderStats = {
    total: orders.length,
    pending: orders.filter((o) => o.status === 'pending').length,
    revenue: orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.totalAmount, 0),
  };

  /* --- Tabs config --- */
  const tabs: { key: TabKey; label: string; icon: typeof Globe }[] = [
    { key: 'pages', label: "Pagina's", icon: FileText },
    { key: 'products', label: 'Producten', icon: Package },
    { key: 'categories', label: 'Categorieen', icon: Tag },
    { key: 'orders', label: 'Bestellingen', icon: ClipboardList },
  ];

  return (
    <div className="space-y-[1.5rem]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[1.875rem] font-bold tracking-tight">Website & Webshop</h1>
          <p className="text-muted-foreground text-[0.875rem]">Beheer je paginas, producten en bestellingen</p>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid gap-[1rem] grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium">Paginas</CardTitle>
            <FileText className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.5rem] font-bold">{pageStats.total}</div>
            <p className="text-[0.75rem] text-muted-foreground">{pageStats.published} gepubliceerd</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium">Producten</CardTitle>
            <Package className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.5rem] font-bold">{productStats.total}</div>
            <p className="text-[0.75rem] text-muted-foreground">{productStats.published} online, {productStats.featured} uitgelicht</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium">Bestellingen</CardTitle>
            <ShoppingBag className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.5rem] font-bold">{orderStats.total}</div>
            <p className="text-[0.75rem] text-muted-foreground">{orderStats.pending} in afwachting</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium">Omzet</CardTitle>
            <Globe className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.5rem] font-bold">{formatPrice(orderStats.revenue)}</div>
            <p className="text-[0.75rem] text-muted-foreground">alle bestellingen</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-[0.5rem] border-b pb-[0.25rem]">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => { setActiveTab(tab.key); setSearch(''); }}
            className={`flex items-center gap-[0.375rem] px-[0.75rem] py-[0.5rem] text-[0.875rem] font-medium border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <tab.icon className="h-[1rem] w-[1rem]" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search + create bar */}
      <div className="flex items-center gap-[0.75rem]">
        <div className="relative flex-1 max-w-[20rem]">
          <Search className="absolute left-[0.75rem] top-1/2 -translate-y-1/2 h-[1rem] w-[1rem] text-muted-foreground" />
          <Input
            placeholder="Zoeken..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-[2.25rem]"
          />
        </div>
        {activeTab === 'pages' && (
          <Button onClick={openPageCreate} size="sm">
            <Plus className="h-[1rem] w-[1rem] mr-[0.375rem]" /> Nieuwe pagina
          </Button>
        )}
        {activeTab === 'products' && (
          <Button onClick={openProductCreate} size="sm">
            <Plus className="h-[1rem] w-[1rem] mr-[0.375rem]" /> Nieuw product
          </Button>
        )}
        {activeTab === 'categories' && (
          <Button onClick={openCategoryCreate} size="sm">
            <Plus className="h-[1rem] w-[1rem] mr-[0.375rem]" /> Nieuwe categorie
          </Button>
        )}
      </div>

      {loading && (
        <div className="flex items-center justify-center py-[3rem]">
          <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
        </div>
      )}

      {/* ================================================================
         PAGES TAB
         ================================================================ */}
      {activeTab === 'pages' && !loading && (
        <Card>
          <CardContent className="p-0">
            {filteredPages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-[3rem] text-muted-foreground">
                <FileText className="h-[2.5rem] w-[2.5rem] mb-[0.75rem]" />
                <p className="text-[0.875rem]">Nog geen paginas aangemaakt</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[0.875rem]">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Titel</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Slug</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Type</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Status</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Laatst gewijzigd</th>
                      <th className="text-right py-[0.75rem] px-[1rem] font-medium">Acties</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPages.map((page) => (
                      <tr key={page.id} className="border-b hover:bg-muted/30 transition-colors">
                        <td className="py-[0.75rem] px-[1rem] font-medium">{page.title}</td>
                        <td className="py-[0.75rem] px-[1rem] text-muted-foreground">/{page.slug}</td>
                        <td className="py-[0.75rem] px-[1rem]">
                          <Badge variant="outline">{page.pageType}</Badge>
                        </td>
                        <td className="py-[0.75rem] px-[1rem]">
                          <Badge variant={page.isPublished ? 'default' : 'secondary'}>
                            {page.isPublished ? 'Online' : 'Concept'}
                          </Badge>
                        </td>
                        <td className="py-[0.75rem] px-[1rem] text-muted-foreground">{formatDate(page.updatedAt)}</td>
                        <td className="py-[0.75rem] px-[1rem]">
                          <div className="flex items-center justify-end gap-[0.25rem]">
                            <Button variant="ghost" size="icon" className="h-[2rem] w-[2rem]" onClick={() => togglePagePublish(page)}>
                              {page.isPublished ? <EyeOff className="h-[0.875rem] w-[0.875rem]" /> : <Eye className="h-[0.875rem] w-[0.875rem]" />}
                            </Button>
                            <Button variant="ghost" size="icon" className="h-[2rem] w-[2rem]" onClick={() => openPageEdit(page)}>
                              <Pencil className="h-[0.875rem] w-[0.875rem]" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-[2rem] w-[2rem] text-destructive" onClick={() => deletePage(page.id)}>
                              <Trash2 className="h-[0.875rem] w-[0.875rem]" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ================================================================
         PRODUCTS TAB
         ================================================================ */}
      {activeTab === 'products' && !loading && (
        <div className="grid gap-[1rem] grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredProducts.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center py-[3rem] text-muted-foreground">
              <Package className="h-[2.5rem] w-[2.5rem] mb-[0.75rem]" />
              <p className="text-[0.875rem]">Nog geen producten aangemaakt</p>
            </div>
          ) : (
            filteredProducts.map((product) => (
              <Card key={product.id} className="overflow-hidden">
                {/* Image placeholder */}
                <div className="h-[10rem] bg-muted flex items-center justify-center relative">
                  <Package className="h-[2.5rem] w-[2.5rem] text-muted-foreground/50" />
                  {product.isFeatured && (
                    <div className="absolute top-[0.5rem] left-[0.5rem]">
                      <Badge variant="default" className="text-[0.625rem]">Uitgelicht</Badge>
                    </div>
                  )}
                  <div className="absolute top-[0.5rem] right-[0.5rem]">
                    <Badge variant={product.isPublished ? 'default' : 'secondary'} className="text-[0.625rem]">
                      {product.isPublished ? 'Online' : 'Concept'}
                    </Badge>
                  </div>
                </div>
                <CardContent className="p-[1rem] space-y-[0.5rem]">
                  <div className="flex items-start justify-between gap-[0.5rem]">
                    <h3 className="font-medium text-[0.875rem] leading-tight line-clamp-2">{product.name}</h3>
                  </div>
                  {product.category && (
                    <p className="text-[0.75rem] text-muted-foreground">{product.category.name}</p>
                  )}
                  <div className="flex items-center gap-[0.5rem]">
                    <span className="text-[1rem] font-bold">{formatPrice(product.price)}</span>
                    {product.comparePrice && product.comparePrice > product.price && (
                      <span className="text-[0.75rem] text-muted-foreground line-through">{formatPrice(product.comparePrice)}</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[0.75rem] text-muted-foreground">Voorraad: {product.stock}</span>
                    <div className="flex items-center gap-[0.25rem]">
                      <Button variant="ghost" size="icon" className="h-[1.75rem] w-[1.75rem]" onClick={() => toggleProductFeatured(product)}>
                        {product.isFeatured ? <Star className="h-[0.75rem] w-[0.75rem] text-yellow-500 fill-yellow-500" /> : <StarOff className="h-[0.75rem] w-[0.75rem]" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-[1.75rem] w-[1.75rem]" onClick={() => toggleProductPublish(product)}>
                        {product.isPublished ? <EyeOff className="h-[0.75rem] w-[0.75rem]" /> : <Eye className="h-[0.75rem] w-[0.75rem]" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-[1.75rem] w-[1.75rem]" onClick={() => openProductEdit(product)}>
                        <Pencil className="h-[0.75rem] w-[0.75rem]" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-[1.75rem] w-[1.75rem] text-destructive" onClick={() => deleteProduct(product.id)}>
                        <Trash2 className="h-[0.75rem] w-[0.75rem]" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* ================================================================
         CATEGORIES TAB
         ================================================================ */}
      {activeTab === 'categories' && !loading && (
        <Card>
          <CardContent className="p-0">
            {categories.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-[3rem] text-muted-foreground">
                <Tag className="h-[2.5rem] w-[2.5rem] mb-[0.75rem]" />
                <p className="text-[0.875rem]">Nog geen categorieen aangemaakt</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[0.875rem]">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Naam</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Slug</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Bovenliggende</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Producten</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Subcategorieen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((cat) => (
                      <tr key={cat.id} className="border-b hover:bg-muted/30 transition-colors">
                        <td className="py-[0.75rem] px-[1rem] font-medium">{cat.name}</td>
                        <td className="py-[0.75rem] px-[1rem] text-muted-foreground">/{cat.slug}</td>
                        <td className="py-[0.75rem] px-[1rem] text-muted-foreground">{cat.parent?.name || '-'}</td>
                        <td className="py-[0.75rem] px-[1rem]">
                          <Badge variant="outline">{cat._count.products}</Badge>
                        </td>
                        <td className="py-[0.75rem] px-[1rem] text-muted-foreground">
                          {cat.children.length > 0 ? cat.children.map((c) => c.name).join(', ') : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ================================================================
         ORDERS TAB
         ================================================================ */}
      {activeTab === 'orders' && !loading && (
        <Card>
          <CardContent className="p-0">
            {filteredOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-[3rem] text-muted-foreground">
                <ClipboardList className="h-[2.5rem] w-[2.5rem] mb-[0.75rem]" />
                <p className="text-[0.875rem]">Nog geen bestellingen ontvangen</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[0.875rem]">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Nummer</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Klant</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Artikelen</th>
                      <th className="text-right py-[0.75rem] px-[1rem] font-medium">Bedrag</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Status</th>
                      <th className="text-left py-[0.75rem] px-[1rem] font-medium">Datum</th>
                      <th className="text-right py-[0.75rem] px-[1rem] font-medium">Actie</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((order) => {
                      const cfg = orderStatusConfig[order.status] || { label: order.status, variant: 'secondary' as const };
                      return (
                        <tr key={order.id} className="border-b hover:bg-muted/30 transition-colors">
                          <td className="py-[0.75rem] px-[1rem] font-mono font-medium">{order.orderNumber}</td>
                          <td className="py-[0.75rem] px-[1rem]">
                            <div>{order.customerName}</div>
                            {order.customerEmail && (
                              <div className="text-[0.75rem] text-muted-foreground">{order.customerEmail}</div>
                            )}
                          </td>
                          <td className="py-[0.75rem] px-[1rem] text-muted-foreground">
                            {order.cart.items.length} artikel{order.cart.items.length !== 1 ? 'en' : ''}
                          </td>
                          <td className="py-[0.75rem] px-[1rem] text-right font-medium">{formatPrice(order.totalAmount)}</td>
                          <td className="py-[0.75rem] px-[1rem]">
                            <Badge variant={cfg.variant}>{cfg.label}</Badge>
                          </td>
                          <td className="py-[0.75rem] px-[1rem] text-muted-foreground">{formatDate(order.createdAt)}</td>
                          <td className="py-[0.75rem] px-[1rem]">
                            <div className="flex justify-end">
                              <Select value={order.status} onValueChange={(val) => updateOrderStatus(order.id, val)}>
                                <SelectTrigger className="h-[2rem] w-[8.5rem] text-[0.75rem]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="pending">In afwachting</SelectItem>
                                  <SelectItem value="confirmed">Bevestigd</SelectItem>
                                  <SelectItem value="shipped">Verzonden</SelectItem>
                                  <SelectItem value="delivered">Afgeleverd</SelectItem>
                                  <SelectItem value="cancelled">Geannuleerd</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ================================================================
         PAGE DIALOG
         ================================================================ */}
      <Dialog open={showPageDialog} onOpenChange={setShowPageDialog}>
        <DialogContent className="max-w-[32rem]">
          <DialogHeader>
            <DialogTitle>{editingPage ? 'Pagina bewerken' : 'Nieuwe pagina'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-[1rem]">
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Titel</label>
              <Input
                value={pageForm.title}
                onChange={(e) => {
                  setPageForm((p) => ({
                    ...p,
                    title: e.target.value,
                    slug: editingPage ? p.slug : slugify(e.target.value),
                  }));
                }}
                placeholder="Mijn pagina"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Slug (URL)</label>
              <Input
                value={pageForm.slug}
                onChange={(e) => setPageForm((p) => ({ ...p, slug: e.target.value }))}
                placeholder="mijn-pagina"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Type</label>
              <Select value={pageForm.pageType} onValueChange={(val) => setPageForm((p) => ({ ...p, pageType: val }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="page">Pagina</SelectItem>
                  <SelectItem value="blog">Blogpost</SelectItem>
                  <SelectItem value="product">Productpagina</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Inhoud (HTML)</label>
              <textarea
                className="w-full min-h-[8rem] rounded-[var(--radius)] border bg-background px-[0.75rem] py-[0.5rem] text-[0.875rem] focus:outline-none focus:ring-2 focus:ring-ring"
                value={pageForm.content}
                onChange={(e) => setPageForm((p) => ({ ...p, content: e.target.value }))}
                placeholder="<h1>Welkom</h1><p>Beschrijving...</p>"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">SEO Titel</label>
              <Input
                value={pageForm.metaTitle}
                onChange={(e) => setPageForm((p) => ({ ...p, metaTitle: e.target.value }))}
                placeholder="Optioneel"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">SEO Beschrijving</label>
              <Input
                value={pageForm.metaDescription}
                onChange={(e) => setPageForm((p) => ({ ...p, metaDescription: e.target.value }))}
                placeholder="Optioneel"
              />
            </div>
            <label className="flex items-center gap-[0.5rem] text-[0.875rem]">
              <input
                type="checkbox"
                checked={pageForm.isPublished}
                onChange={(e) => setPageForm((p) => ({ ...p, isPublished: e.target.checked }))}
                className="rounded"
              />
              Direct publiceren
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPageDialog(false)}>Annuleren</Button>
            <Button onClick={savePage}>{editingPage ? 'Opslaan' : 'Aanmaken'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ================================================================
         PRODUCT DIALOG
         ================================================================ */}
      <Dialog open={showProductDialog} onOpenChange={setShowProductDialog}>
        <DialogContent className="max-w-[32rem]">
          <DialogHeader>
            <DialogTitle>{editingProduct ? 'Product bewerken' : 'Nieuw product'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-[1rem]">
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Naam</label>
              <Input
                value={productForm.name}
                onChange={(e) => {
                  setProductForm((p) => ({
                    ...p,
                    name: e.target.value,
                    slug: editingProduct ? p.slug : slugify(e.target.value),
                  }));
                }}
                placeholder="Productnaam"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Slug</label>
              <Input
                value={productForm.slug}
                onChange={(e) => setProductForm((p) => ({ ...p, slug: e.target.value }))}
                placeholder="product-naam"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Beschrijving</label>
              <textarea
                className="w-full min-h-[5rem] rounded-[var(--radius)] border bg-background px-[0.75rem] py-[0.5rem] text-[0.875rem] focus:outline-none focus:ring-2 focus:ring-ring"
                value={productForm.description}
                onChange={(e) => setProductForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Productbeschrijving..."
              />
            </div>
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Prijs (EUR)</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={productForm.price}
                  onChange={(e) => setProductForm((p) => ({ ...p, price: parseFloat(e.target.value) || 0 }))}
                />
              </div>
              <div>
                <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Van-prijs (optioneel)</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={productForm.comparePrice || ''}
                  onChange={(e) => setProductForm((p) => ({ ...p, comparePrice: parseFloat(e.target.value) || 0 }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Voorraad</label>
                <Input
                  type="number"
                  min="0"
                  value={productForm.stock}
                  onChange={(e) => setProductForm((p) => ({ ...p, stock: parseInt(e.target.value) || 0 }))}
                />
              </div>
              <div>
                <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Categorie</label>
                <Select value={productForm.categoryId} onValueChange={(val) => setProductForm((p) => ({ ...p, categoryId: val }))}>
                  <SelectTrigger><SelectValue placeholder="Geen" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Geen</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center gap-[1.5rem]">
              <label className="flex items-center gap-[0.5rem] text-[0.875rem]">
                <input
                  type="checkbox"
                  checked={productForm.isPublished}
                  onChange={(e) => setProductForm((p) => ({ ...p, isPublished: e.target.checked }))}
                  className="rounded"
                />
                Publiceren
              </label>
              <label className="flex items-center gap-[0.5rem] text-[0.875rem]">
                <input
                  type="checkbox"
                  checked={productForm.isFeatured}
                  onChange={(e) => setProductForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                  className="rounded"
                />
                Uitgelicht
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowProductDialog(false)}>Annuleren</Button>
            <Button onClick={saveProduct}>{editingProduct ? 'Opslaan' : 'Aanmaken'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ================================================================
         CATEGORY DIALOG
         ================================================================ */}
      <Dialog open={showCategoryDialog} onOpenChange={setShowCategoryDialog}>
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle>Nieuwe categorie</DialogTitle>
          </DialogHeader>
          <div className="space-y-[1rem]">
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Naam</label>
              <Input
                value={categoryForm.name}
                onChange={(e) => {
                  setCategoryForm((p) => ({
                    ...p,
                    name: e.target.value,
                    slug: slugify(e.target.value),
                  }));
                }}
                placeholder="Categorie naam"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Slug</label>
              <Input
                value={categoryForm.slug}
                onChange={(e) => setCategoryForm((p) => ({ ...p, slug: e.target.value }))}
                placeholder="categorie-naam"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Beschrijving</label>
              <Input
                value={categoryForm.description}
                onChange={(e) => setCategoryForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Optioneel"
              />
            </div>
            <div>
              <label className="text-[0.875rem] font-medium mb-[0.25rem] block">Bovenliggende categorie</label>
              <Select value={categoryForm.parentId} onValueChange={(val) => setCategoryForm((p) => ({ ...p, parentId: val }))}>
                <SelectTrigger><SelectValue placeholder="Geen (root)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Geen (root)</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCategoryDialog(false)}>Annuleren</Button>
            <Button onClick={saveCategory}>Aanmaken</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
