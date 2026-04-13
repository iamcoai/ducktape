'use client';

import { useEffect, useState } from 'react';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageSkeleton } from '@/components/PageSkeleton';

type BrandConfig = {
  companyName: string;
  logo?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
  toneOfVoice?: string | null;
};

export default function CompanySettingsPage() {
  const { setBreadcrumbs } = useBreadcrumbs();
  const [data, setData] = useState<BrandConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setBreadcrumbs([{ label: 'Company Settings' }]);
  }, [setBreadcrumbs]);

  useEffect(() => {
    fetch('/api/admin/branding')
      .then((res) => res.ok ? res.json() : null)
      .then((payload) => setData(payload))
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    if (!data) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/branding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Opslaan mislukt');
      setMessage('Opgeslagen.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Opslaan mislukt');
    } finally {
      setSaving(false);
    }
  };

  if (!data) {
    return <PageSkeleton variant="detail" />;
  }

  return (
    <div className="max-w-xl space-y-4">
      <div className="border border-border p-4 space-y-2">
        <div className="text-sm font-semibold">Branding</div>
        <Input value={data.companyName ?? ''} onChange={(e) => setData((d) => d ? { ...d, companyName: e.target.value } : d)} placeholder="Company name" />
        <Input value={data.logo ?? ''} onChange={(e) => setData((d) => d ? { ...d, logo: e.target.value } : d)} placeholder="Logo URL" />
        <Input value={data.primaryColor ?? ''} onChange={(e) => setData((d) => d ? { ...d, primaryColor: e.target.value } : d)} placeholder="Primary color" />
        <Input value={data.secondaryColor ?? ''} onChange={(e) => setData((d) => d ? { ...d, secondaryColor: e.target.value } : d)} placeholder="Secondary color" />
        <Input value={data.toneOfVoice ?? ''} onChange={(e) => setData((d) => d ? { ...d, toneOfVoice: e.target.value } : d)} placeholder="Tone of voice" />
        <Button onClick={handleSave} disabled={saving}>
          {saving ? 'Opslaan...' : 'Opslaan'}
        </Button>
        {message && <div className="text-xs text-muted-foreground">{message}</div>}
      </div>
      <div className="border border-border p-4 space-y-2">
        <div className="text-sm font-semibold">Portability</div>
        <div className="text-sm text-muted-foreground">
          Gebruik export/import om deze workspace te verplaatsen.
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => (window.location.href = '/company/export')}>Export</Button>
          <Button variant="outline" onClick={() => (window.location.href = '/company/import')}>Import</Button>
        </div>
      </div>
    </div>
  );
}
