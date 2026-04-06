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
import { Separator } from '@/components/ui/separator';
import {
  Plus,
  Car,
  Fuel,
  Wrench,
  Trash2,
  Loader2,
  ArrowLeft,
  Gauge,
  Calendar,
  User,
  X,
} from 'lucide-react';

/* ---------- Types ---------- */

interface VehicleLogFuel {
  id: string;
  date: string;
  fuelQuantity: number;
  pricePerUnit: number;
  totalCost: number;
  mileage: number | null;
}

interface VehicleLogService {
  id: string;
  date: string;
  serviceType: string;
  description: string | null;
  cost: number;
  vendor: string | null;
  mileage: number | null;
}

interface Vehicle {
  id: string;
  name: string;
  licensePlate: string | null;
  brand: string;
  model: string;
  year: number | null;
  fuelType: string;
  mileage: number;
  status: string;
  driverName: string | null;
  acquisitionDate: string | null;
  notes: string | null;
  fuelLogs?: VehicleLogFuel[];
  serviceLogs?: VehicleLogService[];
  _count?: { fuelLogs: number; serviceLogs: number };
  createdAt: string;
}

interface FleetStats {
  totalVehicles: number;
  activeVehicles: number;
  totalFuelCost: number;
  totalServiceCost: number;
  totalCost: number;
}

const FUEL_TYPE_LABELS: Record<string, string> = {
  diesel: 'Diesel',
  gasoline: 'Benzine',
  electric: 'Elektrisch',
  hybrid: 'Hybride',
};

const SERVICE_TYPES = ['APK', 'Onderhoud', 'Reparatie', 'Banden', 'Olie', 'Remmen', 'Accu', 'Anders'];

/* ---------- Component ---------- */

export default function FleetPage() {
  const qc = useQueryClient();

  // State
  const [vehicleDialogOpen, setVehicleDialogOpen] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [vehicleForm, setVehicleForm] = useState({
    brand: '', model: '', licensePlate: '', year: '', fuelType: 'diesel',
    mileage: '0', driverName: '', acquisitionDate: '', notes: '',
  });

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState('info');

  // Fuel/service log dialogs
  const [fuelDialogOpen, setFuelDialogOpen] = useState(false);
  const [fuelForm, setFuelForm] = useState({ fuelQuantity: '', pricePerUnit: '', mileage: '', date: '' });
  const [serviceDialogOpen, setServiceDialogOpen] = useState(false);
  const [serviceForm, setServiceForm] = useState({ serviceType: 'Onderhoud', description: '', cost: '', vendor: '', mileage: '', date: '' });

  // --- Queries ---
  const { data: vehicles = [], isLoading: vehiclesLoading } = useQuery<Vehicle[]>({
    queryKey: ['fleet-vehicles'],
    queryFn: () => fetch('/api/fleet/vehicles').then(r => r.json()),
  });

  const { data: stats } = useQuery<FleetStats>({
    queryKey: ['fleet-stats'],
    queryFn: () => fetch('/api/fleet/stats').then(r => r.json()),
  });

  const { data: vehicleDetail } = useQuery<Vehicle>({
    queryKey: ['fleet-vehicle', selectedVehicleId],
    queryFn: () => fetch(`/api/fleet/vehicles/${selectedVehicleId}`).then(r => r.json()),
    enabled: !!selectedVehicleId,
  });

  // --- Mutations ---
  const saveVehicle = useMutation({
    mutationFn: async () => {
      const payload = {
        brand: vehicleForm.brand,
        model: vehicleForm.model,
        licensePlate: vehicleForm.licensePlate || null,
        year: vehicleForm.year || null,
        fuelType: vehicleForm.fuelType,
        mileage: parseInt(vehicleForm.mileage) || 0,
        driverName: vehicleForm.driverName || null,
        acquisitionDate: vehicleForm.acquisitionDate || null,
        notes: vehicleForm.notes || null,
      };
      const url = editingVehicleId ? `/api/fleet/vehicles/${editingVehicleId}` : '/api/fleet/vehicles';
      const method = editingVehicleId ? 'PATCH' : 'POST';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error('Opslaan mislukt');
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fleet-vehicles'] });
      qc.invalidateQueries({ queryKey: ['fleet-stats'] });
      setVehicleDialogOpen(false);
      resetVehicleForm();
    },
  });

  const deleteVehicle = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/fleet/vehicles/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Verwijderen mislukt');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fleet-vehicles'] });
      qc.invalidateQueries({ queryKey: ['fleet-stats'] });
      if (selectedVehicleId) setSelectedVehicleId(null);
    },
  });

  const addFuelLog = useMutation({
    mutationFn: async () => {
      if (!selectedVehicleId) throw new Error('Geen voertuig');
      const res = await fetch(`/api/fleet/vehicles/${selectedVehicleId}/fuel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fuelQuantity: parseFloat(fuelForm.fuelQuantity) || 0,
          pricePerUnit: parseFloat(fuelForm.pricePerUnit) || 0,
          mileage: fuelForm.mileage || null,
          date: fuelForm.date || null,
        }),
      });
      if (!res.ok) throw new Error('Aanmaken mislukt');
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fleet-vehicle', selectedVehicleId] });
      qc.invalidateQueries({ queryKey: ['fleet-vehicles'] });
      qc.invalidateQueries({ queryKey: ['fleet-stats'] });
      setFuelDialogOpen(false);
      setFuelForm({ fuelQuantity: '', pricePerUnit: '', mileage: '', date: '' });
    },
  });

  const addServiceLog = useMutation({
    mutationFn: async () => {
      if (!selectedVehicleId) throw new Error('Geen voertuig');
      const res = await fetch(`/api/fleet/vehicles/${selectedVehicleId}/service`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceType: serviceForm.serviceType,
          description: serviceForm.description || null,
          cost: parseFloat(serviceForm.cost) || 0,
          vendor: serviceForm.vendor || null,
          mileage: serviceForm.mileage || null,
          date: serviceForm.date || null,
        }),
      });
      if (!res.ok) throw new Error('Aanmaken mislukt');
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fleet-vehicle', selectedVehicleId] });
      qc.invalidateQueries({ queryKey: ['fleet-vehicles'] });
      qc.invalidateQueries({ queryKey: ['fleet-stats'] });
      setServiceDialogOpen(false);
      setServiceForm({ serviceType: 'Onderhoud', description: '', cost: '', vendor: '', mileage: '', date: '' });
    },
  });

  // --- Helpers ---
  const resetVehicleForm = useCallback(() => {
    setVehicleForm({ brand: '', model: '', licensePlate: '', year: '', fuelType: 'diesel', mileage: '0', driverName: '', acquisitionDate: '', notes: '' });
    setEditingVehicleId(null);
  }, []);

  const openEditVehicle = (v: Vehicle) => {
    setEditingVehicleId(v.id);
    setVehicleForm({
      brand: v.brand,
      model: v.model,
      licensePlate: v.licensePlate || '',
      year: v.year ? String(v.year) : '',
      fuelType: v.fuelType,
      mileage: String(v.mileage),
      driverName: v.driverName || '',
      acquisitionDate: v.acquisitionDate ? v.acquisitionDate.slice(0, 10) : '',
      notes: v.notes || '',
    });
    setVehicleDialogOpen(true);
  };

  const fmtCurrency = (n: number) => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n);
  const fmtDate = (d: string | null) => {
    if (!d) return '-';
    return new Date(d).toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };
  const fmtKm = (n: number) => new Intl.NumberFormat('nl-NL').format(n) + ' km';

  // --- Vehicle Detail View ---
  if (selectedVehicleId && vehicleDetail) {
    return (
      <div className="space-y-[1rem]">
        <div className="flex items-center gap-[0.75rem]">
          <Button variant="ghost" size="icon" onClick={() => setSelectedVehicleId(null)}>
            <ArrowLeft className="h-[1.25rem] w-[1.25rem]" />
          </Button>
          <div>
            <h1 className="text-[1.25rem] font-bold tracking-tight">{vehicleDetail.name}</h1>
            <p className="text-[0.75rem] text-muted-foreground">
              {vehicleDetail.licensePlate || 'Geen kenteken'} &middot; {FUEL_TYPE_LABELS[vehicleDetail.fuelType]} &middot; {fmtKm(vehicleDetail.mileage)}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-[0.5rem]">
            <Button variant="outline" size="sm" onClick={() => openEditVehicle(vehicleDetail)}>Bewerken</Button>
            <Button variant="outline" size="sm" className="text-destructive" onClick={() => { deleteVehicle.mutate(vehicleDetail.id); }}>
              <Trash2 className="h-[0.875rem] w-[0.875rem]" />
            </Button>
          </div>
        </div>

        {/* Stat cards (Odoo button_box pattern) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-[0.75rem]">
          <Card>
            <CardContent className="p-[0.75rem] text-center">
              <Gauge className="h-[1.25rem] w-[1.25rem] mx-auto text-muted-foreground" />
              <p className="text-[1.125rem] font-bold mt-[0.25rem]">{fmtKm(vehicleDetail.mileage)}</p>
              <p className="text-[0.6875rem] text-muted-foreground">Kilometerstand</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-[0.75rem] text-center">
              <Fuel className="h-[1.25rem] w-[1.25rem] mx-auto text-muted-foreground" />
              <p className="text-[1.125rem] font-bold mt-[0.25rem]">{vehicleDetail.fuelLogs?.length || 0}</p>
              <p className="text-[0.6875rem] text-muted-foreground">Tankbeurten</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-[0.75rem] text-center">
              <Wrench className="h-[1.25rem] w-[1.25rem] mx-auto text-muted-foreground" />
              <p className="text-[1.125rem] font-bold mt-[0.25rem]">{vehicleDetail.serviceLogs?.length || 0}</p>
              <p className="text-[0.6875rem] text-muted-foreground">Onderhoud</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-[0.75rem] text-center">
              <User className="h-[1.25rem] w-[1.25rem] mx-auto text-muted-foreground" />
              <p className="text-[0.875rem] font-bold mt-[0.25rem] truncate">{vehicleDetail.driverName || '-'}</p>
              <p className="text-[0.6875rem] text-muted-foreground">Bestuurder</p>
            </CardContent>
          </Card>
        </div>

        <Tabs value={detailTab} onValueChange={setDetailTab}>
          <div className="flex items-center justify-between">
            <TabsList>
              <TabsTrigger value="info">Gegevens</TabsTrigger>
              <TabsTrigger value="fuel" className="gap-[0.25rem]">
                <Fuel className="h-[0.875rem] w-[0.875rem]" /> Brandstof
              </TabsTrigger>
              <TabsTrigger value="service" className="gap-[0.25rem]">
                <Wrench className="h-[0.875rem] w-[0.875rem]" /> Onderhoud
              </TabsTrigger>
            </TabsList>

            {detailTab === 'fuel' && (
              <Button size="sm" onClick={() => setFuelDialogOpen(true)} className="gap-[0.375rem]">
                <Plus className="h-[0.875rem] w-[0.875rem]" /> Tankbeurt
              </Button>
            )}
            {detailTab === 'service' && (
              <Button size="sm" onClick={() => setServiceDialogOpen(true)} className="gap-[0.375rem]">
                <Plus className="h-[0.875rem] w-[0.875rem]" /> Onderhoud
              </Button>
            )}
          </div>

          {/* Info tab (Odoo fleet form: Driver group + Vehicle group) */}
          <TabsContent value="info" className="mt-[1rem]">
            <Card>
              <CardContent className="p-[1rem]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[1.5rem]">
                  <div className="space-y-[0.75rem]">
                    <h3 className="text-[0.8125rem] font-semibold text-muted-foreground uppercase tracking-wider">Bestuurder</h3>
                    <div className="space-y-[0.5rem] text-[0.875rem]">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Bestuurder</span>
                        <span className="font-medium">{vehicleDetail.driverName || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Status</span>
                        <Badge variant={vehicleDetail.status === 'active' ? 'default' : 'secondary'}>
                          {vehicleDetail.status === 'active' ? 'Actief' : 'Inactief'}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-[0.75rem]">
                    <h3 className="text-[0.8125rem] font-semibold text-muted-foreground uppercase tracking-wider">Voertuig</h3>
                    <div className="space-y-[0.5rem] text-[0.875rem]">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Merk / Model</span>
                        <span className="font-medium">{vehicleDetail.brand} {vehicleDetail.model}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Kenteken</span>
                        <span className="font-medium">{vehicleDetail.licensePlate || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Bouwjaar</span>
                        <span className="font-medium">{vehicleDetail.year || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Brandstof</span>
                        <span className="font-medium">{FUEL_TYPE_LABELS[vehicleDetail.fuelType]}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Kilometerstand</span>
                        <span className="font-medium">{fmtKm(vehicleDetail.mileage)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Aankoopdatum</span>
                        <span className="font-medium">{fmtDate(vehicleDetail.acquisitionDate)}</span>
                      </div>
                    </div>
                  </div>
                </div>
                {vehicleDetail.notes && (
                  <>
                    <Separator className="my-[1rem]" />
                    <div>
                      <h3 className="text-[0.8125rem] font-semibold text-muted-foreground uppercase tracking-wider mb-[0.5rem]">Notities</h3>
                      <p className="text-[0.875rem]">{vehicleDetail.notes}</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Fuel log tab */}
          <TabsContent value="fuel" className="mt-[1rem]">
            {!vehicleDetail.fuelLogs?.length ? (
              <Card>
                <CardContent className="py-[3rem] text-center">
                  <Fuel className="h-[2rem] w-[2rem] mx-auto text-muted-foreground/50 mb-[0.75rem]" />
                  <p className="text-[0.875rem] text-muted-foreground">Nog geen tankbeurten geregistreerd</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-[0.375rem]">
                {/* Header */}
                <div className="grid grid-cols-[6rem_1fr_1fr_1fr_5rem] gap-[0.5rem] px-[0.75rem] text-[0.75rem] text-muted-foreground font-medium">
                  <span>Datum</span>
                  <span>Hoeveelheid</span>
                  <span>Prijs/L</span>
                  <span>Totaal</span>
                  <span>KM-stand</span>
                </div>
                {vehicleDetail.fuelLogs.map(log => (
                  <Card key={log.id}>
                    <CardContent className="grid grid-cols-[6rem_1fr_1fr_1fr_5rem] gap-[0.5rem] p-[0.75rem] text-[0.875rem] items-center">
                      <span className="text-muted-foreground">{fmtDate(log.date)}</span>
                      <span>{log.fuelQuantity} L</span>
                      <span>{fmtCurrency(log.pricePerUnit)}</span>
                      <span className="font-medium">{fmtCurrency(log.totalCost)}</span>
                      <span className="text-muted-foreground">{log.mileage ? fmtKm(log.mileage) : '-'}</span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Service log tab */}
          <TabsContent value="service" className="mt-[1rem]">
            {!vehicleDetail.serviceLogs?.length ? (
              <Card>
                <CardContent className="py-[3rem] text-center">
                  <Wrench className="h-[2rem] w-[2rem] mx-auto text-muted-foreground/50 mb-[0.75rem]" />
                  <p className="text-[0.875rem] text-muted-foreground">Nog geen onderhoud geregistreerd</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-[0.375rem]">
                {vehicleDetail.serviceLogs.map(log => (
                  <Card key={log.id}>
                    <CardContent className="flex items-center justify-between p-[0.75rem]">
                      <div className="min-w-0">
                        <div className="flex items-center gap-[0.5rem]">
                          <Badge variant="outline" className="text-[0.6875rem]">{log.serviceType}</Badge>
                          <span className="text-[0.75rem] text-muted-foreground">{fmtDate(log.date)}</span>
                        </div>
                        {log.description && (
                          <p className="text-[0.8125rem] text-muted-foreground mt-[0.25rem] truncate">{log.description}</p>
                        )}
                        {log.vendor && (
                          <p className="text-[0.75rem] text-muted-foreground/70">{log.vendor}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[0.875rem] font-medium">{fmtCurrency(log.cost)}</p>
                        {log.mileage && <p className="text-[0.6875rem] text-muted-foreground">{fmtKm(log.mileage)}</p>}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Fuel Log Dialog */}
        <Dialog open={fuelDialogOpen} onOpenChange={setFuelDialogOpen}>
          <DialogContent className="max-w-[24rem]">
            <DialogHeader>
              <DialogTitle>Tankbeurt registreren</DialogTitle>
            </DialogHeader>
            <div className="space-y-[0.75rem]">
              <div className="grid grid-cols-2 gap-[0.75rem]">
                <div className="space-y-[0.25rem]">
                  <label className="text-[0.8125rem] font-medium">Hoeveelheid (L)</label>
                  <Input type="number" min="0.01" step="0.01" value={fuelForm.fuelQuantity} onChange={e => setFuelForm(f => ({ ...f, fuelQuantity: e.target.value }))} />
                </div>
                <div className="space-y-[0.25rem]">
                  <label className="text-[0.8125rem] font-medium">Prijs per liter</label>
                  <Input type="number" min="0" step="0.001" value={fuelForm.pricePerUnit} onChange={e => setFuelForm(f => ({ ...f, pricePerUnit: e.target.value }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-[0.75rem]">
                <div className="space-y-[0.25rem]">
                  <label className="text-[0.8125rem] font-medium">KM-stand</label>
                  <Input type="number" min="0" value={fuelForm.mileage} onChange={e => setFuelForm(f => ({ ...f, mileage: e.target.value }))} />
                </div>
                <div className="space-y-[0.25rem]">
                  <label className="text-[0.8125rem] font-medium">Datum</label>
                  <Input type="date" value={fuelForm.date} onChange={e => setFuelForm(f => ({ ...f, date: e.target.value }))} />
                </div>
              </div>
              {fuelForm.fuelQuantity && fuelForm.pricePerUnit && (
                <p className="text-[0.875rem] font-medium text-right">
                  Totaal: {new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(
                    (parseFloat(fuelForm.fuelQuantity) || 0) * (parseFloat(fuelForm.pricePerUnit) || 0)
                  )}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setFuelDialogOpen(false)}>Annuleren</Button>
              <Button onClick={() => addFuelLog.mutate()} disabled={addFuelLog.isPending || !fuelForm.fuelQuantity}>
                {addFuelLog.isPending && <Loader2 className="h-[1rem] w-[1rem] animate-spin mr-[0.375rem]" />}
                Opslaan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Service Log Dialog */}
        <Dialog open={serviceDialogOpen} onOpenChange={setServiceDialogOpen}>
          <DialogContent className="max-w-[24rem]">
            <DialogHeader>
              <DialogTitle>Onderhoud registreren</DialogTitle>
            </DialogHeader>
            <div className="space-y-[0.75rem]">
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Type</label>
                <Select value={serviceForm.serviceType} onValueChange={v => setServiceForm(f => ({ ...f, serviceType: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SERVICE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Omschrijving</label>
                <Input value={serviceForm.description} onChange={e => setServiceForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-[0.75rem]">
                <div className="space-y-[0.25rem]">
                  <label className="text-[0.8125rem] font-medium">Kosten</label>
                  <Input type="number" min="0" step="0.01" value={serviceForm.cost} onChange={e => setServiceForm(f => ({ ...f, cost: e.target.value }))} />
                </div>
                <div className="space-y-[0.25rem]">
                  <label className="text-[0.8125rem] font-medium">Garage / leverancier</label>
                  <Input value={serviceForm.vendor} onChange={e => setServiceForm(f => ({ ...f, vendor: e.target.value }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-[0.75rem]">
                <div className="space-y-[0.25rem]">
                  <label className="text-[0.8125rem] font-medium">KM-stand</label>
                  <Input type="number" min="0" value={serviceForm.mileage} onChange={e => setServiceForm(f => ({ ...f, mileage: e.target.value }))} />
                </div>
                <div className="space-y-[0.25rem]">
                  <label className="text-[0.8125rem] font-medium">Datum</label>
                  <Input type="date" value={serviceForm.date} onChange={e => setServiceForm(f => ({ ...f, date: e.target.value }))} />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setServiceDialogOpen(false)}>Annuleren</Button>
              <Button onClick={() => addServiceLog.mutate()} disabled={addServiceLog.isPending || !serviceForm.serviceType}>
                {addServiceLog.isPending && <Loader2 className="h-[1rem] w-[1rem] animate-spin mr-[0.375rem]" />}
                Opslaan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // --- Vehicle List View ---
  return (
    <div className="space-y-[1.5rem]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-[0.75rem]">
          <Car className="h-[1.75rem] w-[1.75rem] text-primary" />
          <h1 className="text-[1.5rem] font-bold tracking-tight">Wagenpark</h1>
        </div>
        <Button onClick={() => { resetVehicleForm(); setVehicleDialogOpen(true); }} size="sm" className="gap-[0.375rem]">
          <Plus className="h-[1rem] w-[1rem]" /> Voertuig toevoegen
        </Button>
      </div>

      {/* Stats (Odoo fleet dashboard cards) */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-[0.75rem]">
          <Card>
            <CardContent className="p-[0.75rem]">
              <p className="text-[0.75rem] text-muted-foreground">Voertuigen</p>
              <p className="text-[1.25rem] font-bold">{stats.totalVehicles}</p>
              <p className="text-[0.6875rem] text-muted-foreground">{stats.activeVehicles} actief</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-[0.75rem]">
              <p className="text-[0.75rem] text-muted-foreground">Brandstofkosten</p>
              <p className="text-[1.25rem] font-bold">{fmtCurrency(stats.totalFuelCost)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-[0.75rem]">
              <p className="text-[0.75rem] text-muted-foreground">Onderhoudskosten</p>
              <p className="text-[1.25rem] font-bold">{fmtCurrency(stats.totalServiceCost)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-[0.75rem]">
              <p className="text-[0.75rem] text-muted-foreground">Totale kosten</p>
              <p className="text-[1.25rem] font-bold">{fmtCurrency(stats.totalCost)}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Vehicle cards (Odoo fleet kanban) */}
      {vehiclesLoading ? (
        <div className="flex items-center justify-center py-[4rem]">
          <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
        </div>
      ) : vehicles.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-[4rem] text-center">
            <Car className="h-[3rem] w-[3rem] text-muted-foreground/50 mb-[1rem]" />
            <p className="text-[1rem] font-medium text-muted-foreground">Nog geen voertuigen</p>
            <p className="text-[0.875rem] text-muted-foreground/70 mt-[0.25rem]">
              Voeg je eerste voertuig toe om het wagenpark te beheren.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[0.75rem]">
          {vehicles.map(v => (
            <Card
              key={v.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => { setSelectedVehicleId(v.id); setDetailTab('info'); }}
            >
              <CardContent className="p-[1rem] space-y-[0.5rem]">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[0.9375rem] font-semibold">{v.brand} {v.model}</p>
                    {v.licensePlate && (
                      <p className="text-[0.8125rem] font-mono text-muted-foreground">{v.licensePlate}</p>
                    )}
                  </div>
                  <Badge variant={v.status === 'active' ? 'default' : 'secondary'} className="text-[0.625rem]">
                    {v.status === 'active' ? 'Actief' : 'Inactief'}
                  </Badge>
                </div>
                <Separator />
                <div className="grid grid-cols-2 gap-[0.5rem] text-[0.8125rem]">
                  <div className="flex items-center gap-[0.375rem] text-muted-foreground">
                    <User className="h-[0.75rem] w-[0.75rem]" />
                    <span className="truncate">{v.driverName || '-'}</span>
                  </div>
                  <div className="flex items-center gap-[0.375rem] text-muted-foreground">
                    <Gauge className="h-[0.75rem] w-[0.75rem]" />
                    <span>{fmtKm(v.mileage)}</span>
                  </div>
                  <div className="flex items-center gap-[0.375rem] text-muted-foreground">
                    <Fuel className="h-[0.75rem] w-[0.75rem]" />
                    <span>{FUEL_TYPE_LABELS[v.fuelType]}</span>
                  </div>
                  {v.year && (
                    <div className="flex items-center gap-[0.375rem] text-muted-foreground">
                      <Calendar className="h-[0.75rem] w-[0.75rem]" />
                      <span>{v.year}</span>
                    </div>
                  )}
                </div>
                {(v._count?.fuelLogs || v._count?.serviceLogs) ? (
                  <div className="flex items-center gap-[0.5rem] text-[0.6875rem] text-muted-foreground/70 pt-[0.25rem]">
                    {v._count?.fuelLogs ? <span>{v._count.fuelLogs} tankbeurten</span> : null}
                    {v._count?.fuelLogs && v._count?.serviceLogs ? <span>&middot;</span> : null}
                    {v._count?.serviceLogs ? <span>{v._count.serviceLogs} onderhoud</span> : null}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Vehicle Dialog */}
      <Dialog open={vehicleDialogOpen} onOpenChange={(open) => { if (!open) { setVehicleDialogOpen(false); resetVehicleForm(); } else setVehicleDialogOpen(true); }}>
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle>{editingVehicleId ? 'Voertuig bewerken' : 'Voertuig toevoegen'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Merk</label>
                <Input placeholder="bijv. Volkswagen" value={vehicleForm.brand} onChange={e => setVehicleForm(f => ({ ...f, brand: e.target.value }))} />
              </div>
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Model</label>
                <Input placeholder="bijv. Transporter T6" value={vehicleForm.model} onChange={e => setVehicleForm(f => ({ ...f, model: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Kenteken</label>
                <Input placeholder="bijv. AB-123-CD" value={vehicleForm.licensePlate} onChange={e => setVehicleForm(f => ({ ...f, licensePlate: e.target.value }))} />
              </div>
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Bouwjaar</label>
                <Input type="number" min="1970" max="2030" value={vehicleForm.year} onChange={e => setVehicleForm(f => ({ ...f, year: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Brandstof</label>
                <Select value={vehicleForm.fuelType} onValueChange={v => setVehicleForm(f => ({ ...f, fuelType: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="diesel">Diesel</SelectItem>
                    <SelectItem value="gasoline">Benzine</SelectItem>
                    <SelectItem value="electric">Elektrisch</SelectItem>
                    <SelectItem value="hybrid">Hybride</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">KM-stand</label>
                <Input type="number" min="0" value={vehicleForm.mileage} onChange={e => setVehicleForm(f => ({ ...f, mileage: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Bestuurder</label>
                <Input placeholder="Naam" value={vehicleForm.driverName} onChange={e => setVehicleForm(f => ({ ...f, driverName: e.target.value }))} />
              </div>
              <div className="space-y-[0.25rem]">
                <label className="text-[0.8125rem] font-medium">Aankoopdatum</label>
                <Input type="date" value={vehicleForm.acquisitionDate} onChange={e => setVehicleForm(f => ({ ...f, acquisitionDate: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-[0.25rem]">
              <label className="text-[0.8125rem] font-medium">Notities</label>
              <Textarea rows={2} value={vehicleForm.notes} onChange={e => setVehicleForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setVehicleDialogOpen(false); resetVehicleForm(); }}>Annuleren</Button>
            <Button onClick={() => saveVehicle.mutate()} disabled={saveVehicle.isPending || !vehicleForm.brand || !vehicleForm.model}>
              {saveVehicle.isPending && <Loader2 className="h-[1rem] w-[1rem] animate-spin mr-[0.375rem]" />}
              {editingVehicleId ? 'Opslaan' : 'Toevoegen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
