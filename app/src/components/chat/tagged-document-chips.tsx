'use client';

import { FileText, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface TaggedDoc {
  id: string;
  name: string;
}

interface Props {
  documents: TaggedDoc[];
  onRemove: (id: string) => void;
}

export function TaggedDocumentChips({ documents, onRemove }: Props) {
  if (documents.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-[0.375rem] px-[0.25rem] pb-[0.5rem]">
      {documents.map((doc) => (
        <Badge
          key={doc.id}
          variant="secondary"
          className="gap-[0.25rem] pl-[0.375rem] pr-[0.25rem] py-[0.125rem] text-[0.75rem]"
        >
          <FileText className="h-[0.625rem] w-[0.625rem]" />
          {doc.name}
          <button
            onClick={() => onRemove(doc.id)}
            className="ml-[0.125rem] rounded-full hover:bg-muted-foreground/20 p-[0.0625rem]"
          >
            <X className="h-[0.5rem] w-[0.5rem]" />
          </button>
        </Badge>
      ))}
    </div>
  );
}
