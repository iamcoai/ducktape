# AUTHENTICATION PRD — COCREATORS AI Native Workspace

## 1. Overview
Authentication is handled by NextAuth.js v5 (Auth.js) with credentials-based login. Designed for self-hosted Docker deployments where the admin creates user accounts.

## 2. Auth Strategy

### 2.1 Primary: Credentials Provider
- Email + password authentication
- Passwords hashed with bcrypt (12 rounds)
- Admin creates accounts (no self-registration by default)
- First user automatically becomes admin (setup wizard)

### 2.2 Session Management
- JWT-based sessions (stateless, Docker-friendly)
- HTTP-only secure cookies
- 30-day session expiry (configurable)
- Automatic token refresh

### 2.3 Future Providers (configurable)
- OAuth (Google, GitHub, Microsoft)
- SAML/SSO for enterprise
- LDAP/Active Directory
- Magic link (email)

## 3. Implementation

### 3.1 Auth Configuration
```typescript
// src/lib/auth.ts
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@auth/prisma-adapter';
import bcrypt from 'bcryptjs';

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      authorize: async (credentials) => {
        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });
        if (!user || !await bcrypt.compare(credentials.password, user.passwordHash)) {
          return null;
        }
        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) { token.role = user.role; }
      return token;
    },
    session({ session, token }) {
      session.user.role = token.role;
      return session;
    },
  },
});
```

### 3.2 Route Protection
```typescript
// src/middleware.ts
import { auth } from './lib/auth';

export default auth((req) => {
  const isLoggedIn = !!req.auth;
  const isAuthPage = req.nextUrl.pathname.startsWith('/login');
  const isSetup = req.nextUrl.pathname.startsWith('/setup');
  const isApi = req.nextUrl.pathname.startsWith('/api');

  if (isSetup) return; // Always accessible
  if (!isLoggedIn && !isAuthPage) {
    return Response.redirect(new URL('/login', req.url));
  }
  if (isLoggedIn && isAuthPage) {
    return Response.redirect(new URL('/', req.url));
  }
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

## 4. Security Measures
- CSRF protection (built into NextAuth)
- Brute-force protection (rate limiting on /api/auth)
- Password requirements: min 8 chars, complexity validation via Zod
- Session invalidation on password change
- Secure cookie flags (httpOnly, sameSite, secure in production)

## 5. User Management (Admin)
- Admin can create/edit/delete user accounts
- Admin can reset passwords
- Admin can change user roles
- User list with status and last login
