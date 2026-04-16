# AUTHORISATION PRD — COCREATORS AI Native Workspace

## 1. Overview
Role-based access control (RBAC) determining what authenticated users can see and do within the workspace.

## 2. Roles

### 2.1 Role Definitions
| Role | Description |
|------|------------|
| **ADMIN** | Full system access including branding, scraping, user management, agent creation |
| **USER** | Standard workspace access: chat, kanban, knowledge base, view agents and analytics |

### 2.2 Permission Matrix
| Feature | USER | ADMIN |
|---------|------|-------|
| Dashboard (view) | Yes | Yes |
| Chat (create/use) | Yes | Yes |
| Chat (delete others') | No | Yes |
| Kanban (CRUD tasks) | Yes | Yes |
| Kanban (manage boards) | No | Yes |
| Knowledge (read) | Yes | Yes |
| Knowledge (write) | Yes | Yes |
| Knowledge (delete) | Own | All |
| Agents (view) | Yes | Yes |
| Agents (create/edit) | No | Yes |
| Agents (execute) | Yes | Yes |
| Analytics (view own) | Yes | Yes |
| Analytics (view all) | No | Yes |
| Settings (own profile) | Yes | Yes |
| Settings (system) | No | Yes |
| Admin panel | No | Yes |
| User management | No | Yes |
| API key management | No | Yes |
| Branding config | No | Yes |
| Website scraping | No | Yes |

## 3. Implementation

### 3.1 Server-side Guard
```typescript
// src/lib/auth-guard.ts
import { auth } from './auth';
import { Role } from '@prisma/client';

export async function requireRole(role: Role) {
  const session = await auth();
  if (!session?.user) throw new Error('Unauthorized');
  if (session.user.role !== role && role === 'ADMIN') {
    throw new Error('Forbidden');
  }
  return session;
}

export async function requireAuth() {
  const session = await auth();
  if (!session?.user) throw new Error('Unauthorized');
  return session;
}
```

### 3.2 API Route Usage
```typescript
// Example: Admin-only endpoint
export async function POST(req: Request) {
  const session = await requireRole('ADMIN');
  // ... admin operation
}

// Example: Any authenticated user
export async function GET(req: Request) {
  const session = await requireAuth();
  // ... user operation
}
```

### 3.3 Client-side Guards
```typescript
// src/components/admin-guard.tsx
'use client';
import { useSession } from 'next-auth/react';
import { redirect } from 'next/navigation';

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  if (session?.user?.role !== 'ADMIN') {
    redirect('/');
  }
  return <>{children}</>;
}
```

### 3.4 Navigation Filtering
```typescript
// Sidebar items filtered by role
const navItems = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Chat', href: '/chat', icon: MessageSquare },
  { label: 'Kanban', href: '/kanban', icon: Kanban },
  { label: 'Knowledge', href: '/knowledge', icon: BookOpen },
  { label: 'Agents', href: '/agents', icon: Bot },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'Settings', href: '/settings', icon: Settings },
  { label: 'Admin', href: '/admin', icon: Shield, adminOnly: true },
];
```

## 4. Resource-level Authorization
- Users can only access their own chat sessions (unless admin)
- Users can only edit their own profile
- Task assignment: any user can be assigned
- Knowledge base: shared read, own-resource delete
- Agent output: visible to all authenticated users

## 5. API Security
- All API routes check authentication first
- Admin routes check role
- Resource ownership verified before mutation
- 401 for unauthenticated, 403 for unauthorized
