'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DocumentRevision, Issue, IssueDocument } from '@/lib/paperclip-shared';
import { useLocation } from '@/lib/router';
import { ApiError } from '@/lib/api/client';
import { issuesApi } from '@/lib/api/issues';
import { useAutosaveIndicator } from '@/hooks/useAutosaveIndicator';
import { queryKeys } from '@/lib/queryKeys';
import { cn, relativeTime } from '@/lib/utils';
import { MarkdownBody } from '@/components/MarkdownBody';
import { MarkdownEditor, type MentionOption } from '@/components/MarkdownEditor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Check, ChevronDown, ChevronRight, Copy, Download, FileText, MoreHorizontal, Plus, Trash2, X } from 'lucide-react';

type DraftState = {
  key: string;
  title: string;
  body: string;
  baseRevisionId: string | null;
  isNew: boolean;
};

type DocumentConflictState = {
  key: string;
  serverDocument: IssueDocument;
  localDraft: DraftState;
  showRemote: boolean;
};

const DOCUMENT_AUTOSAVE_DEBOUNCE_MS = 900;
const DOCUMENT_KEY_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;
const getFoldedDocumentsStorageKey = (issueId: string) => `cocreators:issue-document-folds:${issueId}`;

function loadFoldedDocumentKeys(issueId: string) {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getFoldedDocumentsStorageKey(issueId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : [];
  } catch {
    return [];
  }
}

function saveFoldedDocumentKeys(issueId: string, keys: string[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(getFoldedDocumentsStorageKey(issueId), JSON.stringify(keys));
}

function renderBody(body: string, className?: string) {
  return <MarkdownBody className={className}>{body}</MarkdownBody>;
}

function isPlanKey(key: string) {
  return key.trim().toLowerCase() === 'plan';
}

function titlesMatchKey(title: string | null | undefined, key: string) {
  return (title ?? '').trim().toLowerCase() === key.trim().toLowerCase();
}

function isDocumentConflictError(error: unknown) {
  return error instanceof ApiError && error.status === 409;
}

function downloadDocumentFile(key: string, body: string) {
  const blob = new Blob([body], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${key}.md`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function getRevisionActorLabel(revision: DocumentRevision) {
  if (revision.createdByUserId) return 'board';
  if (revision.createdByAgentId) return 'agent';
  return 'system';
}

function documentHasUnsavedChanges(doc: IssueDocument, draft: DraftState | null) {
  if (!draft || draft.isNew || draft.key !== doc.key) return false;
  return draft.body !== doc.body || (doc.title ?? '') !== draft.title;
}

export function IssueDocumentsSection({
  issue,
  canDeleteDocuments,
  mentions,
  imageUploadHandler,
  extraActions,
}: {
  issue: Issue;
  canDeleteDocuments: boolean;
  mentions?: MentionOption[];
  imageUploadHandler?: (file: File) => Promise<string>;
  extraActions?: ReactNode;
}) {
  const queryClient = useQueryClient();
  const location = useLocation();
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [documentConflict, setDocumentConflict] = useState<DocumentConflictState | null>(null);
  const [foldedDocumentKeys, setFoldedDocumentKeys] = useState<string[]>(() => loadFoldedDocumentKeys(issue.id));
  const [autosaveDocumentKey, setAutosaveDocumentKey] = useState<string | null>(null);
  const [copiedDocumentKey, setCopiedDocumentKey] = useState<string | null>(null);
  const [highlightDocumentKey, setHighlightDocumentKey] = useState<string | null>(null);
  const [revisionMenuOpenKey, setRevisionMenuOpenKey] = useState<string | null>(null);
  const [selectedRevisionIds, setSelectedRevisionIds] = useState<Record<string, string | null>>({});
  const autosaveDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedDocumentTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasScrolledToHashRef = useRef(false);
  const {
    state: autosaveState,
    markDirty,
    reset,
    runSave,
  } = useAutosaveIndicator();

  const { data: documents } = useQuery({
    queryKey: queryKeys.issues.documents(issue.id),
    queryFn: () => issuesApi.listDocuments(issue.id),
  });

  const { data: activeDocumentRevisions, isFetching: isFetchingDocumentRevisions } = useQuery({
    queryKey: revisionMenuOpenKey
      ? queryKeys.issues.documentRevisions(issue.id, revisionMenuOpenKey)
      : ['issues', 'document-revisions', issue.id, '__idle__'],
    queryFn: async () => {
      if (!revisionMenuOpenKey) return [];
      return issuesApi.listDocumentRevisions(issue.id, revisionMenuOpenKey);
    },
    enabled: Boolean(revisionMenuOpenKey),
  });

  const invalidateIssueDocuments = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.issues.detail(issue.id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.issues.documents(issue.id) });
    queryClient.invalidateQueries({
      predicate: (query) =>
        Array.isArray(query.queryKey)
        && query.queryKey[0] === 'issues'
        && query.queryKey[1] === 'document-revisions'
        && query.queryKey[2] === issue.id,
    });
  }, [issue.id, queryClient]);

  const upsertDocument = useMutation({
    mutationFn: async (nextDraft: DraftState) =>
      issuesApi.upsertDocument(issue.id, nextDraft.key, {
        title: isPlanKey(nextDraft.key) ? null : nextDraft.title.trim() || null,
        format: 'markdown',
        body: nextDraft.body,
        baseRevisionId: nextDraft.baseRevisionId,
      }),
  });

  const deleteDocument = useMutation({
    mutationFn: (key: string) => issuesApi.deleteDocument(issue.id, key),
    onSuccess: () => {
      setError(null);
      setConfirmDeleteKey(null);
      invalidateIssueDocuments();
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Failed to delete document');
    },
  });

  const restoreDocumentRevision = useMutation({
    mutationFn: ({ key, revisionId }: { key: string; revisionId: string }) =>
      issuesApi.restoreDocumentRevision(issue.id, key, revisionId),
    onSuccess: (_document, variables) => {
      setSelectedRevisionIds((current) => ({ ...current, [variables.key]: null }));
      setDraft((current) => current?.key === variables.key ? null : current);
      setDocumentConflict((current) => current?.key === variables.key ? null : current);
      resetAutosaveState();
      setError(null);
      invalidateIssueDocuments();
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Failed to restore document revision');
    },
  });

  const sortedDocuments = useMemo(() => {
    return [...(documents ?? [])].sort((a, b) => {
      if (a.key === 'plan' && b.key !== 'plan') return -1;
      if (a.key !== 'plan' && b.key === 'plan') return 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [documents]);

  const hasRealPlan = sortedDocuments.some((doc) => doc.key === 'plan');
  const isEmpty = sortedDocuments.length === 0 && !issue.legacyPlanDocument;
  const newDocumentKeyError =
    draft?.isNew && draft.key.trim().length > 0 && !DOCUMENT_KEY_PATTERN.test(draft.key.trim())
      ? 'Use lowercase letters, numbers, -, or _, and start with a letter or number.'
      : null;

  const resetAutosaveState = useCallback(() => {
    setAutosaveDocumentKey(null);
    reset();
  }, [reset]);

  const markDocumentDirty = useCallback((key: string) => {
    setAutosaveDocumentKey(key);
    markDirty();
  }, [markDirty]);

  const beginNewDocument = () => {
    resetAutosaveState();
    setDocumentConflict(null);
    setDraft({
      key: '',
      title: '',
      body: '',
      baseRevisionId: null,
      isNew: true,
    });
    setError(null);
  };

  const beginEdit = (key: string) => {
    const doc = sortedDocuments.find((item) => item.key === key);
    if (!doc) return;
    resetAutosaveState();
    setDocumentConflict(null);
    setDraft({
      key: doc.key,
      title: doc.title ?? '',
      body: doc.body ?? '',
      baseRevisionId: doc.latestRevisionId ?? null,
      isNew: false,
    });
    setError(null);
  };

  const discardDraft = () => {
    setDraft(null);
    setDocumentConflict(null);
    resetAutosaveState();
    setError(null);
  };

  const updateDraft = (patch: Partial<DraftState>) => {
    setDraft((current) => {
      if (!current) return current;
      return { ...current, ...patch };
    });
  };

  const handleSave = useCallback(async () => {
    if (!draft) return;
    const key = draft.key.trim();
    if (!key || !DOCUMENT_KEY_PATTERN.test(key)) {
      setError('Please provide a valid document key.');
      return;
    }
    if (!draft.body.trim()) {
      setError('Document body cannot be empty.');
      return;
    }

    try {
      setError(null);
      setDocumentConflict(null);
      const saved = await upsertDocument.mutateAsync({ ...draft, key });
      if (draft.isNew || draft.key !== saved.key) {
        setDraft(null);
      } else {
        setDraft({
          key: saved.key,
          title: saved.title ?? '',
          body: saved.body ?? '',
          baseRevisionId: saved.latestRevisionId ?? null,
          isNew: false,
        });
      }
      resetAutosaveState();
      invalidateIssueDocuments();
    } catch (err) {
      if (isDocumentConflictError(err)) {
        const server = await issuesApi.getDocument(issue.id, key);
        setDocumentConflict({
          key,
          serverDocument: server,
          localDraft: { ...draft, key },
          showRemote: true,
        });
        setError('This document was updated elsewhere. Review the conflict below.');
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to save document');
    }
  }, [draft, invalidateIssueDocuments, issue.id, resetAutosaveState, upsertDocument]);

  const toggleFold = (key: string) => {
    setFoldedDocumentKeys((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      saveFoldedDocumentKeys(issue.id, next);
      return next;
    });
  };

  useEffect(() => {
    if (!location.hash.startsWith('#doc-') || sortedDocuments.length === 0) return;
    if (hasScrolledToHashRef.current) return;
    const key = decodeURIComponent(location.hash.replace('#doc-', ''));
    const target = document.getElementById(`doc-${key}`);
    if (target) {
      hasScrolledToHashRef.current = true;
      setHighlightDocumentKey(key);
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const timer = setTimeout(() => setHighlightDocumentKey(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [location.hash, sortedDocuments]);

  useEffect(() => {
    if (!draft) return;
    if (!draft.body.trim() && !draft.title.trim()) {
      resetAutosaveState();
      return;
    }
    if (autosaveDebounceRef.current) clearTimeout(autosaveDebounceRef.current);
    autosaveDebounceRef.current = setTimeout(() => {
      void runSave(async () => {
        await handleSave();
      });
    }, DOCUMENT_AUTOSAVE_DEBOUNCE_MS);
    return () => {
      if (autosaveDebounceRef.current) clearTimeout(autosaveDebounceRef.current);
    };
  }, [autosaveState, draft, handleSave, resetAutosaveState, runSave]);

  useEffect(() => {
    if (!copiedDocumentKey) return;
    if (copiedDocumentTimerRef.current) clearTimeout(copiedDocumentTimerRef.current);
    copiedDocumentTimerRef.current = setTimeout(() => setCopiedDocumentKey(null), 2000);
    return () => {
      if (copiedDocumentTimerRef.current) clearTimeout(copiedDocumentTimerRef.current);
    };
  }, [copiedDocumentKey]);

  const renderDocumentMeta = (doc: IssueDocument) => (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span>{relativeTime(doc.updatedAt)}</span>
      <span>rev {doc.latestRevisionNumber}</span>
      {doc.updatedByAgentId && <span>by agent</span>}
      {doc.updatedByUserId && <span>by board</span>}
    </div>
  );

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-medium text-muted-foreground">Documents</h3>
        </div>
        <div className="flex items-center gap-2">
          {extraActions}
          <Button size="sm" variant="outline" onClick={beginNewDocument}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            New
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      {isEmpty && (
        <div className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
          Add markdown documents to keep plans, notes, or checklists with this issue.
        </div>
      )}

      {issue.legacyPlanDocument && !hasRealPlan && (
        <div className="rounded-md border border-border bg-muted/30 p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Plan</div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                if (!issue.legacyPlanDocument) return;
                setDraft({
                  key: 'plan',
                  title: 'Plan',
                  body: issue.legacyPlanDocument.body,
                  baseRevisionId: null,
                  isNew: true,
                });
              }}
            >
              Convert to document
            </Button>
          </div>
          {renderBody(issue.legacyPlanDocument.body, 'text-sm')}
        </div>
      )}

      {draft && (
        <div className="rounded-md border border-border bg-card p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {draft.isNew ? 'New Document' : `Editing ${draft.key}`}
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon-xs" onClick={discardDraft}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Input
              value={draft.key}
              onChange={(e) => updateDraft({ key: e.target.value })}
              placeholder="Key"
              className="text-sm"
              disabled={!draft.isNew}
            />
            {!isPlanKey(draft.key) && (
              <Input
                value={draft.title}
                onChange={(e) => updateDraft({ title: e.target.value })}
                placeholder="Title"
                className="text-sm"
              />
            )}
            <MarkdownEditor
              value={draft.body}
              onChange={(body) => {
                updateDraft({ body });
                markDocumentDirty(draft.key);
              }}
              placeholder="Write markdown..."
              mentions={mentions}
              imageUploadHandler={imageUploadHandler}
            />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {autosaveDocumentKey === draft.key
                  ? autosaveState === 'saving'
                    ? 'Autosaving...'
                    : autosaveState === 'saved'
                      ? 'Saved'
                      : autosaveState === 'error'
                        ? 'Autosave failed'
                        : ''
                  : ''}
              </span>
              <Button size="sm" onClick={() => void handleSave()}>
                Save
              </Button>
            </div>
          </div>
          {newDocumentKeyError && (
            <div className="text-xs text-destructive">{newDocumentKeyError}</div>
          )}
        </div>
      )}

      {documentConflict && (
        <div className="rounded-md border border-border bg-card p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Conflict on {documentConflict.key}
            </div>
            <Button variant="ghost" size="icon-xs" onClick={() => setDocumentConflict(null)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Button
              size="sm"
              variant={documentConflict.showRemote ? 'default' : 'outline'}
              onClick={() => setDocumentConflict((current) => current ? { ...current, showRemote: true } : current)}
            >
              Server version
            </Button>
            <Button
              size="sm"
              variant={!documentConflict.showRemote ? 'default' : 'outline'}
              onClick={() => setDocumentConflict((current) => current ? { ...current, showRemote: false } : current)}
            >
              Your draft
            </Button>
          </div>
          {documentConflict.showRemote ? (
            <div className="rounded-md border border-border p-3 text-sm">
              {renderBody(documentConflict.serverDocument.body, 'text-sm')}
            </div>
          ) : (
            <div className="rounded-md border border-border p-3 text-sm">
              {renderBody(documentConflict.localDraft.body, 'text-sm')}
            </div>
          )}
        </div>
      )}

      <div className="space-y-2">
        {sortedDocuments.map((doc) => {
          const isFolded = foldedDocumentKeys.includes(doc.key);
          const isHighlighted = highlightDocumentKey === doc.key;
          const hasUnsavedChanges = documentHasUnsavedChanges(doc, draft);
          const latestRevisionLabel = selectedRevisionIds[doc.key]
            ? `Revision ${doc.latestRevisionNumber}`
            : `Revision ${doc.latestRevisionNumber}`;

          return (
            <div
              key={doc.id}
              id={`doc-${doc.key}`}
              className={cn(
                'rounded-md border border-border p-3 space-y-2',
                isHighlighted && 'border-primary/60 bg-primary/5',
              )}
            >
              <div className="flex items-center gap-2">
                <button
                  className="text-muted-foreground hover:text-foreground"
                  onClick={() => toggleFold(doc.key)}
                  aria-label={isFolded ? 'Expand document' : 'Collapse document'}
                >
                  {isFolded ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">{doc.title ?? doc.key}</span>
                    {hasUnsavedChanges && (
                      <span className="text-[10px] uppercase tracking-[0.12em] text-amber-600">Unsaved</span>
                    )}
                  </div>
                  {renderDocumentMeta(doc)}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    onClick={() => {
                      navigator.clipboard.writeText(doc.body ?? '');
                      setCopiedDocumentKey(doc.key);
                    }}
                    title="Copy document"
                  >
                    {copiedDocumentKey === doc.key ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    onClick={() => downloadDocumentFile(doc.key, doc.body ?? '')}
                    title="Download markdown"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    onClick={() => beginEdit(doc.key)}
                    title="Edit"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  {canDeleteDocuments && (
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      onClick={() => setConfirmDeleteKey(confirmDeleteKey === doc.key ? null : doc.key)}
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                  <DropdownMenu open={revisionMenuOpenKey === doc.key} onOpenChange={(open) => setRevisionMenuOpenKey(open ? doc.key : null)}>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon-xs" variant="ghost" title="Revisions">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuLabel>Revisions</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuRadioGroup
                        value={selectedRevisionIds[doc.key] ?? ''}
                        onValueChange={(value) => setSelectedRevisionIds((current) => ({ ...current, [doc.key]: value }))}
                      >
                        {(activeDocumentRevisions ?? []).map((revision) => (
                          <DropdownMenuRadioItem key={revision.id} value={revision.id}>
                            Revision {revision.revisionNumber} ({getRevisionActorLabel(revision)})
                          </DropdownMenuRadioItem>
                        ))}
                      </DropdownMenuRadioGroup>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        disabled={!selectedRevisionIds[doc.key] || isFetchingDocumentRevisions}
                        onClick={() => {
                          const revisionId = selectedRevisionIds[doc.key];
                          if (!revisionId) return;
                          restoreDocumentRevision.mutate({ key: doc.key, revisionId });
                        }}
                      >
                        Restore {latestRevisionLabel}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {confirmDeleteKey === doc.key && (
                <div className="rounded-md border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive flex items-center justify-between gap-2">
                  <span>Delete this document?</span>
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="destructive" onClick={() => deleteDocument.mutate(doc.key)}>
                      Delete
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteKey(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {!isFolded && (
                <div className="prose prose-sm max-w-none">
                  {renderBody(doc.body ?? '', 'text-sm')}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
