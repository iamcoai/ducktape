'use client';

import { useEffect, useState } from 'react';
import { useBreadcrumbs } from '@/context/BreadcrumbContext';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Upload } from 'lucide-react';

export default function CompanyImportPage() {
  const { setBreadcrumbs } = useBreadcrumbs();
  const [json, setJson] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setBreadcrumbs([{ label: 'Company', href: '/company/settings' }, { label: 'Import' }]);
  }, [setBreadcrumbs]);

  const handleImport = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const parsed = JSON.parse(json);
      const res = await fetch('/api/company/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error ?? 'Import mislukt');
      }
      setMessage('Import voltooid.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Import mislukt');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="border border-border p-4 space-y-3">
        <div className="text-sm font-semibold">Company import</div>
        <Textarea
          value={json}
          onChange={(e) => setJson(e.target.value)}
          placeholder="Plak hier de export JSON"
          rows={12}
        />
        <Button onClick={handleImport} disabled={!json || loading}>
          <Upload className="h-4 w-4 mr-2" />
          {loading ? 'Importeren...' : 'Importeren'}
        </Button>
        {message && <div className="text-xs text-muted-foreground">{message}</div>}
      </div>
    </div>
  );
}
