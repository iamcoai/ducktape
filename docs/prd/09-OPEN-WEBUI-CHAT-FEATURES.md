# PRD 09 — Open-WebUI Chat Features Integration

## Gap Analysis: What Open-WebUI has that COCREATORS is missing

### CATEGORY 1: Chat Session Management
| Feature | Open-WebUI | COCREATORS Current | Priority |
|---------|-----------|-----------------|----------|
| Rename chat (inline edit) | Yes | No (title auto-generated only) | P0 |
| Delete chat with confirmation | Yes | Basic (no confirm dialog) | P0 |
| Archive chat | Yes | No | P0 |
| Unarchive chat | Yes | No | P0 |
| Archive all chats | Yes | No | P1 |
| Pin/Unpin chat | Yes | No | P0 |
| Pinned chats section (top of sidebar) | Yes | No | P0 |
| Clone/Duplicate chat | Yes | No | P1 |
| Share chat (generate share link) | Yes | No | P1 |
| Share chat modal with options | Yes | No | P1 |
| Search chats by text | Yes | No (search bar exists but no API) | P0 |
| Pagination (infinite scroll) | Yes | No (loads all at once) | P1 |
| Time-range grouping (Today, Yesterday, Last 7 days, etc.) | Yes | No | P0 |
| Export chat as JSON | Yes | No | P1 |
| Export chat as TXT | Yes | No | P1 |
| Export chat as PDF | Yes | No | P2 |
| Import chats from JSON | Yes | No | P1 |
| Delete all chats | Yes | No | P1 |

### CATEGORY 2: Chat Folders/Organization
| Feature | Open-WebUI | COCREATORS Current | Priority |
|---------|-----------|-----------------|----------|
| Chat folders (create, rename, delete) | Yes | No | P0 |
| Move chat to folder | Yes | No | P0 |
| Nested/recursive folders | Yes | No | P1 |
| Drag-and-drop chat to folder | Yes | No | P1 |
| Folder expand/collapse state persistence | Yes | No | P1 |

### CATEGORY 3: Chat Tags
| Feature | Open-WebUI | COCREATORS Current | Priority |
|---------|-----------|-----------------|----------|
| Add tags to chats | Yes | No | P0 |
| Remove tags from chats | Yes | No | P0 |
| Filter chats by tag | Yes | No | P0 |
| View all tags | Yes | No | P1 |
| Tag modal with autocomplete | Yes | No | P1 |

### CATEGORY 4: Message Features
| Feature | Open-WebUI | COCREATORS Current | Priority |
|---------|-----------|-----------------|----------|
| Edit sent message (re-submit) | Yes | No | P0 |
| Delete individual message | Yes | No | P0 |
| Copy message to clipboard | Yes | No | P0 |
| Message timestamps | Yes | No | P0 |
| Regenerate response | Yes | No | P0 |
| Regenerate with different model | Yes | No | P1 |
| Message siblings (branching) | Yes | No | P2 |
| Navigate between sibling messages | Yes | No | P2 |
| Rate response (thumbs up/down) | Yes | No | P1 |
| Rate comment with feedback | Yes | No | P2 |
| Message status history (thinking, searching, etc.) | Yes | No | P1 |
| Follow-up suggestions | Yes | No | P1 |

### CATEGORY 5: Message Content Rendering
| Feature | Open-WebUI | COCREATORS Current | Priority |
|---------|-----------|-----------------|----------|
| Markdown rendering | Yes | Basic (plain text) | P0 |
| Code syntax highlighting | Yes | No | P0 |
| Code block copy button | Yes | No | P0 |
| LaTeX/Math rendering | Yes | No | P1 |
| Image display in messages | Yes | No | P1 |
| File attachments in messages | Yes | No | P1 |
| Web search result citations | Yes | No | P2 |
| Artifacts/iframe rendering | Yes | No | P2 |

### CATEGORY 6: Chat Input Features
| Feature | Open-WebUI | COCREATORS Current | Priority |
|---------|-----------|-----------------|----------|
| Auto-resize textarea | Yes | Yes | Done |
| File upload/attach | Yes | No | P1 |
| Web page attach (URL) | Yes | No | P2 |
| Slash commands (/, #, @) | Yes | No | P1 |
| Prompt templates | Yes | No | P2 |
| Stop generation button | Yes | No | P0 |
| Voice recording (STT) | Yes | No | P2 |
| Keyboard shortcuts | Yes | No | P1 |
| Paste image from clipboard | Yes | No | P2 |

### CATEGORY 7: Model Management
| Feature | Open-WebUI | COCREATORS Current | Priority |
|---------|-----------|-----------------|----------|
| Model selector with search | Yes | Basic (hardcoded list) | P0 |
| Fetch available models from API | Yes | No (static list) | P0 |
| Model info display (name, provider) | Yes | Partial | P1 |
| Model parameters per chat (temp, top-p) | Yes | No | P1 |
| Pinned/favorite models | Yes | No | P1 |
| Multi-model simultaneous chat | Yes | No | P2 |

### CATEGORY 8: Sidebar UX
| Feature | Open-WebUI | COCREATORS Current | Priority |
|---------|-----------|-----------------|----------|
| Chat context menu (right-click / "...") | Yes | No | P0 |
| Inline rename (double-click) | Yes | No | P0 |
| Archived chats modal | Yes | No | P0 |
| Shared chats modal | Yes | No | P1 |
| User status indicator | Yes | No | P2 |

## Implementation Plan — P0 Features (Must Have)

### Phase 1: Database Schema Updates
Add to Prisma schema:
- `ChatSession.pinned` (Boolean)
- `ChatSession.archived` (Boolean)
- `ChatSession.shared` (Boolean)
- `ChatSession.shareId` (String, unique, nullable)
- `ChatSession.tags` (String, comma-separated)
- `ChatSession.folderId` (String, nullable) → relation to ChatFolder
- New model: `ChatFolder` (id, name, parentId, userId, order, isExpanded)

### Phase 2: New API Routes
- `POST /api/chat/[id]/pin` — toggle pin
- `POST /api/chat/[id]/archive` — toggle archive
- `POST /api/chat/[id]/share` — generate share link
- `POST /api/chat/[id]/clone` — duplicate chat
- `POST /api/chat/[id]/tags` — add tag
- `DELETE /api/chat/[id]/tags` — remove tag
- `GET /api/chat/search` — full-text search
- `GET /api/chat/archived` — list archived chats
- `GET /api/chat/pinned` — list pinned chats
- `GET /api/chat/tags` — list all tags
- `CRUD /api/chat/folders` — folder management
- `POST /api/chat/[id]/folder` — move chat to folder
- `POST /api/chat/import` — import chats from JSON
- `GET /api/chat/export` — export all chats

### Phase 3: UI Components to Build
1. `ChatContextMenu` — right-click menu (rename, pin, archive, clone, share, move, download, delete)
2. `InlineRenameInput` — double-click to rename in sidebar
3. `ChatFolderTree` — folder sidebar with drag-and-drop
4. `PinnedChatsSection` — pinned chats at top of sidebar
5. `TimeGroupedChatList` — grouped by Today/Yesterday/Last 7 days/Last 30 days/Older
6. `ChatTagsModal` — add/remove tags with autocomplete
7. `ArchivedChatsModal` — view and unarchive chats
8. `ShareChatModal` — generate and copy share link
9. `ConfirmDeleteDialog` — confirmation before delete
10. `ChatSearchInput` — search with debounce and results
11. `MarkdownRenderer` — full markdown with code highlighting
12. `CodeBlock` — syntax highlighted code with copy button
13. `MessageActions` — copy, edit, delete, regenerate buttons
14. `StopGenerationButton` — abort streaming
15. `ModelSelectorSearch` — searchable model picker fetching from OpenRouter
16. `MessageTimestamp` — relative time display

### Phase 4: Enhanced Chat Session Page
- Edit message → re-submit (creates new branch)
- Delete message from conversation
- Copy message content
- Regenerate last response
- Stop generation mid-stream
- Message timestamps on hover
- Markdown rendering with syntax highlighting
- Code blocks with copy button and language label
