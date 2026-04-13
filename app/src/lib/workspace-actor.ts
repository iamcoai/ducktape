export const employeeProjectionSelect = {
  id: true,
  name: true,
  status: true,
  departmentId: true,
  jobTitle: true,
  avatar: true,
} as const;

export const workspaceUserSelect = {
  id: true,
  name: true,
  email: true,
  avatar: true,
  role: true,
  aiEnabled: true,
  employee: {
    select: employeeProjectionSelect,
  },
} as const;
