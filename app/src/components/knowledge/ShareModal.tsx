'use client';

/**
 * ShareModal — adopted from myDrive's SharePopup component
 *   mydrive-reference/src/components/SharePopup/SharePopup.tsx
 *
 * Differences:
 *   - ShadCN Dialog instead of custom popup
 *   - Three share types (link / one-time / user) backed by COCREATORS's
 *     /api/knowledge/files/[id]/share endpoint
 *   - Uses fetch + native state instead of Redux + react-toastify
 */

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Globe, Link as LinkIcon, Check, Trash2, User as UserIcon } from 'lucide-react';

export interface ShareModalFile {
  id: string;
  name: string;
}

interface ShareRecord {
  id: string;
  fileId: string;
  type: 'link' | 'one-time' | 'user';
  token: string;
  expiresAt: string | null;
  oneTime: boolean;
  usedAt: string | null;
  sharedWithUser?: { id: string; email: string; name: string | null } | null;
  createdAt: string;
}

interface ShareModalProps {
  file: ShareModalFile | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ShareKind = 'link' | 'one-time' | 'user';

export function ShareModal({ file, open, onOpenChange }: ShareModalProps) {
  const [shares, setShares] = useState<ShareRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [shareKind, setShareKind] = useState<ShareKind>('link');
  const [targetUserEmail, setTargetUserEmail] = useState('');
  const [expiryMinutes, setExpiryMinutes] = useState('');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !file) return;
    fetchShares(file.id);
  }, [open, file]);

  async function fetchShares(fileId: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/knowledge/files/${fileId}/share`);
      if (res.ok) {
        const data = (await res.json()) as ShareRecord[];
        setShares(data);
      }
    } catch (err) {
      console.error('Failed to load shares:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    if (!file) return;
    setCreating(true);
    try {
      const body: Record<string, unknown> = { type: shareKind };
      if (shareKind === 'user') {
        // Resolve user by email
        const res = await fetch(
          `/api/admin/users?search=${encodeURIComponent(targetUserEmail)}`
        );
        if (res.ok) {
          const list = (await res.json()) as Array<{ id: string; email: string }>;
          const user = Array.isArray(list)
            ? list.find((u) => u.email === targetUserEmail)
            : null;
          if (!user) {
            alert(`Geen gebruiker met email ${targetUserEmail}`);
            return;
          }
          body.sharedWithUserId = user.id;
        }
      }
      if (expiryMinutes) {
        body.expiresInMinutes = Number(expiryMinutes);
      }
      const created = await fetch(`/api/knowledge/files/${file.id}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (created.ok) {
        await fetchShares(file.id);
      } else {
        const payload = await created.json().catch(() => ({}));
        alert(`Aanmaken mislukt: ${payload.error ?? created.status}`);
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(shareId: string) {
    if (!file) return;
    await fetch(`/api/knowledge/files/${file.id}/share?shareId=${shareId}`, {
      method: 'DELETE',
    });
    fetchShares(file.id);
  }

  function shareUrl(token: string): string {
    if (typeof window === 'undefined') return `/api/knowledge/share/${token}`;
    return `${window.location.origin}/api/knowledge/share/${token}`;
  }

  async function copyToClipboard(token: string) {
    try {
      await navigator.clipboard.writeText(shareUrl(token));
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(null), 1500);
    } catch (err) {
      console.error('clipboard write failed', err);
    }
  }

  if (!file) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[32rem]">
        <DialogHeader>
          <DialogTitle>Delen — {file.name}</DialogTitle>
          <DialogDescription>
            Maak een openbare link, een eenmalige link of deel met een specifieke
            collega.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-[1rem]">
          <div className="space-y-[0.5rem]">
            <div className="text-[0.8125rem] font-medium">Type link</div>
            <div className="flex gap-[0.5rem]">
              <ShareTypeButton
                active={shareKind === 'link'}
                onClick={() => setShareKind('link')}
                icon={<Globe className="h-[0.875rem] w-[0.875rem]" />}
                label="Iedereen met link"
              />
              <ShareTypeButton
                active={shareKind === 'one-time'}
                onClick={() => setShareKind('one-time')}
                icon={<LinkIcon className="h-[0.875rem] w-[0.875rem]" />}
                label="Eenmalig"
              />
              <ShareTypeButton
                active={shareKind === 'user'}
                onClick={() => setShareKind('user')}
                icon={<UserIcon className="h-[0.875rem] w-[0.875rem]" />}
                label="Specifieke gebruiker"
              />
            </div>
          </div>

          {shareKind === 'user' && (
            <div className="space-y-[0.25rem]">
              <div className="text-[0.8125rem] font-medium">Email collega</div>
              <Input
                type="email"
                placeholder="naam@example.com"
                value={targetUserEmail}
                onChange={(e) => setTargetUserEmail(e.target.value)}
              />
            </div>
          )}

          <div className="space-y-[0.25rem]">
            <div className="text-[0.8125rem] font-medium">
              Vervalt over (minuten, leeg = nooit)
            </div>
            <Input
              type="number"
              placeholder="bv. 60"
              value={expiryMinutes}
              onChange={(e) => setExpiryMinutes(e.target.value)}
            />
          </div>

          <Button
            onClick={handleCreate}
            disabled={creating || (shareKind === 'user' && !targetUserEmail)}
            className="w-full"
          >
            {creating ? 'Aanmaken…' : 'Link genereren'}
          </Button>

          <div className="border-t pt-[0.75rem]">
            <div className="text-[0.8125rem] font-medium mb-[0.5rem]">
              Bestaande shares
            </div>
            {loading ? (
              <p className="text-[0.75rem] text-muted-foreground">Laden…</p>
            ) : shares.length === 0 ? (
              <p className="text-[0.75rem] text-muted-foreground">
                Nog geen shares.
              </p>
            ) : (
              <ul className="space-y-[0.5rem] max-h-[12rem] overflow-y-auto pr-[0.25rem]">
                {shares.map((share) => (
                  <li
                    key={share.id}
                    className="flex items-center justify-between gap-[0.5rem] rounded-[var(--radius)] border p-[0.5rem] text-[0.75rem]"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="truncate font-medium">
                        {labelForShare(share)}
                      </p>
                      <p className="text-muted-foreground truncate">
                        {shareUrl(share.token)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-[1.75rem]"
                      onClick={() => copyToClipboard(share.token)}
                    >
                      {copiedToken === share.token ? (
                        <Check className="h-[0.75rem] w-[0.75rem]" />
                      ) : (
                        'Kopieer'
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-[1.75rem] text-destructive"
                      onClick={() => handleRevoke(share.id)}
                    >
                      <Trash2 className="h-[0.75rem] w-[0.75rem]" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Sluiten
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ShareTypeButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-[0.375rem] rounded-[var(--radius)] border px-[0.5rem] py-[0.5rem] text-[0.75rem] transition-colors ${
        active
          ? 'border-primary bg-primary/10 text-primary'
          : 'border-border hover:bg-accent/40 text-muted-foreground'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function labelForShare(s: ShareRecord): string {
  if (s.type === 'user') {
    return `${s.sharedWithUser?.name ?? s.sharedWithUser?.email ?? 'Gebruiker'} (${s.sharedWithUser?.email ?? ''})`;
  }
  if (s.type === 'one-time') {
    return s.usedAt ? 'Eenmalig (gebruikt)' : 'Eenmalig';
  }
  return s.expiresAt
    ? `Openbaar (vervalt ${new Date(s.expiresAt).toLocaleString()})`
    : 'Openbaar';
}
