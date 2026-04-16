# Knowledge V2 — myDrive + PageIndex Integration

**Status**: in progress (cycle 1)
**Author**: Bob (CTO)
**Date**: 2026-04-07

## Beslissing

Drie reference repos geanalyseerd voor de Kennisbank uitbreiding:

| Repo | Adoptiegraad | Reden |
|---|---|---|
| `mydrive-reference/` | **HEAVY** | Storage abstraction, chunked upload, sharing, viewer, encryption — alles wat een Google Drive nodig heeft. Bewezen patronen, makkelijk te porten naar Next.js + Prisma. |
| `pageindex-reference/` | **MEDIUM** | Pure logic, geen embeddings, geen heavy ML deps. Hierarchical Markdown tree builder + LLM query routing → significant betere RAG voor agents en chat. TypeScript port is haalbaar. |
| `mempalace-reference/` | **SKIP (cycle 1)** | Python + ChromaDB, agent-only, geen UI. TS port = significant werk voor marginale winst zolang we PageIndex hebben. Deferred naar future cycle als Python sidecar voor agent memory. |

## Wat we overnemen uit myDrive

Bron paden zijn relatief vanaf `mydrive-reference/`.

| myDrive bron | COCREATORS doel | Vorm |
|---|---|---|
| `backend/services/chunk-service/actions/file-system-actions.ts` | `app/src/lib/storage/local-actions.ts` | TS port (interface-based storage) |
| `backend/services/chunk-service/actions/S3-actions.ts` | `app/src/lib/storage/s3-actions.ts` (later) | TS port, deferred |
| `backend/services/chunk-service/chunk-service.ts` | `app/src/lib/storage/upload-orchestrator.ts` | TS port + Next.js Request API |
| `backend/models/file-model.ts` | `KnowledgeFile` Prisma model uitbreiden + nieuwe `KnowledgeUploadSession` | Schema additions |
| `backend/controllers/file-controller.ts` | `app/src/app/api/knowledge/upload/route.ts`, `download/[id]/route.ts`, `share/route.ts` | Next.js API routes |
| `src/components/SharePopup/SharePopup.tsx` | `app/src/components/knowledge/ShareModal.tsx` | React port + ShadCN Dialog |
| `src/components/Uploader/Uploader.tsx` + `UploadItem.tsx` | `app/src/components/knowledge/Uploader.tsx` | React port + Zustand store |
| `src/components/PhotoViewerPopup/PhotoViewerPopup.tsx` | `app/src/components/knowledge/MediaViewer.tsx` | React port |
| `src/components/Files/FileItem.tsx` | `app/src/components/knowledge/FileGridItem.tsx` | React port |
| `src/components/ContextMenu/ContextMenu.tsx` | Bestaande Radix DropdownMenu hergebruiken | Pattern only |
| `backend/db/mongoDB/fileDB.ts` (trash logic) | Soft-delete via `deletedAt` op KnowledgeFile | Pattern: nullable timestamp |

## Wat we overnemen uit PageIndex

Bron paden relatief vanaf `pageindex-reference/`.

| PageIndex bron | COCREATORS doel | Vorm |
|---|---|---|
| `pageindex/page_index_md.py` (markdown tree builder) | `app/src/lib/page-index/build-md.ts` | Algoritme port |
| `pageindex/page_index.py` (PDF tree builder, deferred) | `app/src/lib/page-index/build-pdf.ts` | Cycle 2, gebruikt `pdf-parse` |
| `pageindex/retrieve.py` (get_document_structure, get_page_content) | `app/src/lib/page-index/retrieve.ts` | Pure functies, Prisma backed |
| `examples/agentic_vectorless_rag_demo.py` (LLM query routing) | `app/src/lib/page-index/query.ts` | Tool calling pattern via Vercel AI SDK |
| `pageindex/utils.py` (token counting) | `js-tiktoken` library | Externe dep |

## Schema additions (Prisma)

```prisma
model KnowledgeFile {
  // bestaande velden ...
  mimeType        String?
  sizeBytes       BigInt?
  storageBackend  String  @default("local")    // "local" | "s3"
  storageKey      String?                       // path of S3 key
  thumbnailKey    String?
  uploadStatus    String  @default("complete") // "pending" | "complete" | "failed"
  deletedAt       DateTime?                     // soft-delete (trash)
  // bestaande relaties ...
  shares          KnowledgeShare[]
  nodes           KnowledgeNode[]
}

model KnowledgeShare {
  id              String   @id @default(cuid())
  fileId          String
  file            KnowledgeFile @relation(fields: [fileId], references: [id], onDelete: Cascade)
  type            String   // "link" | "user" | "one-time"
  token           String   @unique
  passwordHash    String?
  expiresAt       DateTime?
  oneTime         Boolean  @default(false)
  usedAt          DateTime?
  sharedWithUserId String?
  sharedWithUser  User?    @relation("KnowledgeShareTarget", fields: [sharedWithUserId], references: [id])
  createdById     String
  createdBy       User     @relation("KnowledgeShareCreator", fields: [createdById], references: [id])
  createdAt       DateTime @default(now())
}

model KnowledgeNode {
  // PageIndex hierarchical tree node
  id           String  @id @default(cuid())
  fileId       String
  file         KnowledgeFile @relation(fields: [fileId], references: [id], onDelete: Cascade)
  parentNodeId String?
  parent       KnowledgeNode?  @relation("NodeTree", fields: [parentNodeId], references: [id])
  children     KnowledgeNode[] @relation("NodeTree")
  depth        Int
  nodeKey      String   // "1.2.3" hierarchical key
  title        String
  summary      String?
  text         String?  // leaf nodes have full text
  startLine    Int?
  endLine      Int?
  tokenCount   Int     @default(0)
  createdAt    DateTime @default(now())
  @@index([fileId])
  @@index([parentNodeId])
}

model KnowledgeUploadSession {
  id            String   @id @default(cuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id])
  name          String
  parentId      String?
  totalSize     BigInt
  receivedBytes BigInt   @default(0)
  chunkSize     Int      @default(1048576)  // 1MB
  receivedChunks String  @default("[]")     // JSON array of chunk indices
  status        String   @default("pending") // "pending" | "complete" | "failed"
  expiresAt     DateTime
  createdAt     DateTime @default(now())
}
```

## Storage layout

Local backend (cycle 1):
```
app/storage/knowledge/
  ├── files/
  │   └── <file-id>/
  │       └── <storage-key>          # raw bytes
  ├── thumbnails/
  │   └── <file-id>.webp
  └── uploads/
      └── <session-id>/
          └── chunks/
              └── <index>.bin
```

`storageKey` op `KnowledgeFile` is een random nonce, niet de filename, zodat path traversal onmogelijk is en filename rename geen file-move vereist.

## Cycle 1 scope (deze sessie)

1. Schema A toepassen + db push
2. Storage abstraction (local backend)
3. API routes: upload, download, thumbnail, trash, restore, share-link, share-token-download
4. UI components: Uploader (drag-drop + progress), FileGridItem (icon + thumbnail + context menu), MediaViewer (image + video native HTML5), ShareModal
5. PageIndex Markdown builder + retrieve
6. Wire to existing /knowledge page
7. Update knowledge-query.ts om PageIndex tree te gebruiken voor agent search
8. Verify chat @-mention nog werkt met nieuwe file types
9. End-to-end gstack-browse test

## Cycle 1 deferred (later)

- S3 storage backend (interface is er, alleen implementatie ontbreekt)
- PDF tree builder (PageIndex Python heeft het, gebruikt pdfjs-dist port)
- Encryption-at-rest per user (myDrive's per-user keys)
- Video transcoding (HLS) — voor cycle 1 gebruiken we native HTML5 `<video>` met range requests
- MemPalace integration als Python sidecar
- Bulk multi-select operations
- Drag-drop move tussen folders

## Voor agents en employees

- Agent search via `queryKnowledgeForAgent` checkt:
  1. Eerst `KnowledgeNode` tree (PageIndex) als die bestaat voor de file
  2. Anders fallback naar bestaande field-weighted SQL search
- Employee permissions via bestaand `AccessGrant` model — geen nieuwe ACL nodig
- Sharing via `KnowledgeShare` is publiek (link/one-time) of gericht op een specifieke `User` (employee)

## Test plan (gstack-browse driven)

1. Login als admin
2. Open `/knowledge`
3. Drag-drop een PDF + image + video bestand
4. Verifieer upload progress → 3 files in tree
5. Klik op image → MediaViewer opent → preview zichtbaar
6. Klik op video → speelt af native
7. Open share modal voor een file → public link genereren → kopieer URL → open in nieuwe tab anoniem → download moet werken
8. Trash een file → verdwijnt uit tree → check trash view → restore → verschijnt weer
9. PageIndex: open een markdown file → POST /api/knowledge/[id]/index → check `KnowledgeNode` rows in DB
10. AI Chat: type `@TestDoc` → mention popover toont nieuwe upload → send message → check `MessageDocumentTag` en agent response gebruikt PageIndex retrieval
