'use client';

import { api } from './client';

export type AuthSession = {
  user?: {
    id?: string;
    name?: string | null;
    email?: string | null;
  } | null;
  session?: {
    userId?: string;
  } | null;
};

export const authApi = {
  getSession: () => api.get<AuthSession>(`/auth/session`),
};
