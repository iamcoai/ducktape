'use client';

import { useState, useEffect } from 'react';
import {
  Card, CardHeader, CardTitle, CardContent, CardDescription,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  User, Key, Palette, AlertTriangle, Save, Eye, EyeOff,
  Sun, Moon, Monitor, Trash2, Loader2, CheckCircle2, XCircle,
} from 'lucide-react';

type SaveStatus = 'idle' | 'saving' | 'success' | 'error';

function SaveButton({ status, onClick, label }: { status: SaveStatus; onClick: () => void; label: string }) {
  return (
    <Button
      className="self-start gap-[0.375rem]"
      onClick={onClick}
      disabled={status === 'saving'}
    >
      {status === 'saving' && <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin" />}
      {status === 'success' && <CheckCircle2 className="h-[0.875rem] w-[0.875rem] text-green-400" />}
      {status === 'error' && <XCircle className="h-[0.875rem] w-[0.875rem] text-red-400" />}
      {status === 'idle' && <Save className="h-[0.875rem] w-[0.875rem]" />}
      {status === 'saving' ? 'Opslaan...' : status === 'success' ? 'Opgeslagen!' : status === 'error' ? 'Mislukt' : label}
    </Button>
  );
}

export default function SettingsPage() {
  // Profile
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [profileStatus, setProfileStatus] = useState<SaveStatus>('idle');

  // API Keys
  const [apiKey, setApiKey] = useState('');
  const [apiKeyMasked, setApiKeyMasked] = useState('');
  const [apiKeySet, setApiKeySet] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyStatus, setApiKeyStatus] = useState<SaveStatus>('idle');

  // Appearance
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('dark');

  // Danger zone
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  // Load profile on mount
  useEffect(() => {
    fetch('/api/settings/profile')
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data) {
          setName(data.name || '');
          setEmail(data.email || '');
        }
      })
      .catch(() => {});

    // Load settings (masked API key)
    fetch('/api/settings')
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data) {
          if (data.openrouter_api_key) {
            setApiKeyMasked(data.openrouter_api_key);
            setApiKeySet(!!data.openrouter_api_key_set);
          }
        }
      })
      .catch(() => {});

    // Detect current theme
    if (document.documentElement.classList.contains('dark')) {
      setTheme('dark');
    } else {
      setTheme('light');
    }
  }, []);

  // Reset status after success/error
  function autoReset(setter: (s: SaveStatus) => void) {
    setTimeout(() => setter('idle'), 2500);
  }

  async function handleSaveProfile() {
    setProfileStatus('saving');
    try {
      const res = await fetch('/api/settings/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email }),
      });
      if (!res.ok) throw new Error('Failed');
      setProfileStatus('success');
    } catch {
      setProfileStatus('error');
    }
    autoReset(setProfileStatus);
  }

  async function handleSaveApiKey() {
    if (!apiKey.trim()) return;
    setApiKeyStatus('saving');
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'openrouter_api_key', value: apiKey }),
      });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      setApiKeyMasked(data.masked || '••••••••');
      setApiKeySet(true);
      setApiKey(''); // Clear the plaintext input
      setShowApiKey(false);
      setApiKeyStatus('success');
    } catch {
      setApiKeyStatus('error');
    }
    autoReset(setApiKeyStatus);
  }

  function handleThemeChange(newTheme: 'light' | 'dark' | 'system') {
    setTheme(newTheme);
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (newTheme === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.classList.toggle('dark', prefersDark);
    }
    // Persist theme preference
    try { window.localStorage.setItem('cocreators-theme', newTheme); } catch { /* noop */ }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmation !== 'DELETE') return;
    // TODO: Implement account deletion endpoint
    setDeleteDialogOpen(false);
    setDeleteConfirmation('');
  }

  return (
    <div className="flex flex-col gap-[1.5rem]">
      <div>
        <h1 className="text-[1.75rem] font-bold tracking-tight">Instellingen</h1>
        <p className="text-[0.875rem] text-muted-foreground">
          Beheer je profiel, API sleutels en voorkeuren.
        </p>
      </div>

      <div className="mx-auto flex w-full max-w-[48rem] flex-col gap-[1.5rem]">
        {/* Profile */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-[0.75rem]">
              <User className="h-[1.25rem] w-[1.25rem] text-muted-foreground" />
              <div>
                <CardTitle className="text-[1.125rem]">Profiel</CardTitle>
                <CardDescription>Pas je persoonlijke gegevens aan.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-[1rem]">
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">Naam</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Je naam" />
            </div>
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">E-mailadres</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            <SaveButton status={profileStatus} onClick={handleSaveProfile} label="Profiel Opslaan" />
          </CardContent>
        </Card>

        {/* API Keys */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-[0.75rem]">
              <Key className="h-[1.25rem] w-[1.25rem] text-muted-foreground" />
              <div>
                <CardTitle className="text-[1.125rem]">API Sleutels</CardTitle>
                <CardDescription>API sleutels worden versleuteld opgeslagen.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-[1rem]">
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                OpenRouter API Key
                {apiKeySet && (
                  <span className="ml-[0.5rem] text-[0.75rem] text-green-500 font-normal">
                    (ingesteld)
                  </span>
                )}
              </label>

              {apiKeySet && !apiKey && (
                <div className="mb-[0.5rem] flex items-center gap-[0.5rem] text-[0.8125rem] text-muted-foreground font-mono bg-muted/50 rounded-[var(--radius)] px-[0.75rem] py-[0.5rem]">
                  <Key className="h-[0.75rem] w-[0.75rem]" />
                  {apiKeyMasked}
                </div>
              )}

              <div className="flex gap-[0.5rem]">
                <div className="relative flex-1">
                  <Input
                    type={showApiKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={apiKeySet ? 'Voer nieuwe sleutel in om te vervangen...' : 'sk-or-v1-...'}
                    className="pr-[2.5rem] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-[0.75rem] top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    {showApiKey ? <EyeOff className="h-[1rem] w-[1rem]" /> : <Eye className="h-[1rem] w-[1rem]" />}
                  </button>
                </div>
              </div>
              <p className="mt-[0.375rem] text-[0.75rem] text-muted-foreground">
                Haal je API sleutel op via{' '}
                <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  openrouter.ai/keys
                </a>
                . Sleutels worden opgeslagen met AES-256-GCM versleuteling.
              </p>
            </div>
            <SaveButton status={apiKeyStatus} onClick={handleSaveApiKey} label="API Sleutel Opslaan" />
          </CardContent>
        </Card>

        {/* Appearance */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-[0.75rem]">
              <Palette className="h-[1.25rem] w-[1.25rem] text-muted-foreground" />
              <div>
                <CardTitle className="text-[1.125rem]">Uiterlijk</CardTitle>
                <CardDescription>Pas het uiterlijk van de app aan.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <label className="mb-[0.5rem] block text-[0.875rem] font-medium">Thema</label>
            <div className="flex gap-[0.5rem]">
              {([
                { key: 'light', icon: Sun, label: 'Licht' },
                { key: 'dark', icon: Moon, label: 'Donker' },
                { key: 'system', icon: Monitor, label: 'Systeem' },
              ] as const).map(({ key, icon: Icon, label }) => (
                <Button
                  key={key}
                  variant={theme === key ? 'default' : 'outline'}
                  onClick={() => handleThemeChange(key)}
                  className="flex-1"
                >
                  <Icon className="mr-[0.5rem] h-[1rem] w-[1rem]" />
                  {label}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Danger Zone */}
        <Card className="border-destructive/50">
          <CardHeader>
            <div className="flex items-center gap-[0.75rem]">
              <AlertTriangle className="h-[1.25rem] w-[1.25rem] text-destructive" />
              <div>
                <CardTitle className="text-[1.125rem] text-destructive">Gevarenzone</CardTitle>
                <CardDescription>Onomkeerbare acties die je account beinvloeden.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between rounded-[var(--radius)] border border-destructive/30 p-[1rem]">
              <div>
                <p className="text-[0.875rem] font-medium">Account Verwijderen</p>
                <p className="text-[0.75rem] text-muted-foreground">Verwijder je account en alle gegevens permanent.</p>
              </div>
              <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)}>
                <Trash2 className="mr-[0.5rem] h-[1rem] w-[1rem]" /> Verwijderen
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Delete Confirmation */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">Account Verwijderen</DialogTitle>
            <DialogDescription>
              Deze actie is permanent. Alle gegevens worden definitief verwijderd.
            </DialogDescription>
          </DialogHeader>
          <div>
            <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
              Typ <span className="font-mono font-bold">DELETE</span> om te bevestigen
            </label>
            <Input
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              placeholder="DELETE"
              className="font-mono"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDeleteDialogOpen(false); setDeleteConfirmation(''); }}>Annuleren</Button>
            <Button variant="destructive" disabled={deleteConfirmation !== 'DELETE'} onClick={handleDeleteAccount}>
              Definitief Verwijderen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
