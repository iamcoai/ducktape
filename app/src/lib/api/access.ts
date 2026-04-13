import type { JoinRequest } from '@/lib/paperclip-shared';
import { api } from './client';

export const accessApi = {
  listJoinRequests: async (_companyId: string, _status: 'pending_approval' | 'approved' | 'rejected' = 'pending_approval') => {
    try {
      return await api.get<JoinRequest[]>(`/paperclip/join-requests`);
    } catch {
      return [];
    }
  },
  approveJoinRequest: async (_companyId: string, requestId: string) => ({
    id: requestId,
    createdAt: new Date().toISOString(),
    requestType: 'human',
  } as JoinRequest),
  rejectJoinRequest: async (_companyId: string, requestId: string) => ({
    id: requestId,
    createdAt: new Date().toISOString(),
    requestType: 'human',
  } as JoinRequest),
};
