'use client';

export const instanceSettingsApi = {
  getExperimental: async () => {
    return { enableIsolatedWorkspaces: false };
  },
  getGeneral: async () => {
    return { censorUsernameInLogs: false };
  },
};
