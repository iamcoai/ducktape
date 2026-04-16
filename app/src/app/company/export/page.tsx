'use client';

import { useEffect, useState } from 'react';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';

export default function CompanyExportPage() {
  const { setBreadcrumbs } = useBreadcrumbs();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBreadcrumbs([{ label: 'Company', href: '/company/settings' }, { label: 'Export' }]);
  }, [setBreadcrumbs]);

  const handleExport = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/company/export');
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error ?? 'Export mislukt');
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cocreators-company-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export mislukt');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="border border-border p-4">
        <div className="text-sm font-semibold">Company export</div>
        <p className="text-sm text-muted-foreground mt-1">
          Exporteer branding, agents, doelen, routines, skills, afdelingen en projecten.
        </p>
        <Button className="mt-3" onClick={handleExport} disabled={loading}>
          <Download className="h-4 w-4 mr-2" />
          {loading ? 'Bezig...' : 'Export download'}
        </Button>
        {error && <div className="mt-2 text-xs text-destructive">{error}</div>}
      </div>
    </div>
  );
}
