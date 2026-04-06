'use client';

import { useEffect, useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Users,
  Briefcase,
  Building2,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Star,
  Search,
  Loader2,
  ChevronRight,
  AlertTriangle,
  UserCircle,
  Shield,
} from 'lucide-react';

/* ---------- Types ---------- */

interface Department {
  id: string;
  name: string;
  slug: string;
  color: string;
  icon: string;
}

interface EmployeeSkill {
  id: string;
  name: string;
  level: 'beginner' | 'intermediate' | 'expert';
}

interface Employee {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  departmentId: string | null;
  department: Department | null;
  managerId: string | null;
  manager: { id: string; name: string; avatar: string | null } | null;
  jobPositionId: string | null;
  jobPosition: { id: string; title: string } | null;
  userId: string | null;
  startDate: string | null;
  address: string | null;
  emergencyContact: string | null;
  emergencyPhone: string | null;
  notes: string | null;
  status: 'active' | 'archived';
  avatar: string | null;
  skills: EmployeeSkill[];
  _count: { directReports: number };
  createdAt: string;
}

interface JobPosition {
  id: string;
  title: string;
  departmentId: string | null;
  department: { id: string; name: string; color: string } | null;
  description: string | null;
  requirements: string | null;
  status: 'open' | 'filled' | 'closed';
  employeeCount: number;
  _count: { employees: number };
  createdAt: string;
}

interface EmployeeStats {
  totalActive: number;
  totalArchived: number;
  total: number;
  perDepartment: { id: string; name: string; color: string; count: number }[];
  recentHires: { id: string; name: string; jobTitle: string | null; startDate: string | null; department: { name: string } | null }[];
}

interface EmployeeForm {
  name: string;
  email: string;
  phone: string;
  jobTitle: string;
  departmentId: string;
  managerId: string;
  jobPositionId: string;
  startDate: string;
  address: string;
  emergencyContact: string;
  emergencyPhone: string;
  notes: string;
  status: 'active' | 'archived';
}

interface JobForm {
  title: string;
  departmentId: string;
  description: string;
  requirements: string;
  status: 'open' | 'filled' | 'closed';
}

const emptyEmployeeForm: EmployeeForm = {
  name: '', email: '', phone: '', jobTitle: '', departmentId: '',
  managerId: '', jobPositionId: '', startDate: '', address: '',
  emergencyContact: '', emergencyPhone: '', notes: '', status: 'active',
};

const emptyJobForm: JobForm = {
  title: '', departmentId: '', description: '', requirements: '', status: 'open',
};

const SKILL_LEVELS = [
  { value: 'beginner', label: 'Beginner', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' },
  { value: 'intermediate', label: 'Gevorderd', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200' },
  { value: 'expert', label: 'Expert', color: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' },
];

const STATUS_BADGES: Record<string, string> = {
  active: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  archived: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
  open: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  filled: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  closed: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
};

const STATUS_LABELS: Record<string, string> = {
  active: 'Actief', archived: 'Gearchiveerd',
  open: 'Open', filled: 'Bezet', closed: 'Gesloten',
};

export default function EmployeesPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('employees');
  const [search, setSearch] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterStatus, setFilterStatus] = useState('active');

  // Detail panel
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Employee form dialog
  const [empDialogOpen, setEmpDialogOpen] = useState(false);
  const [empForm, setEmpForm] = useState<EmployeeForm>(emptyEmployeeForm);
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);

  // Skills editing
  const [editSkills, setEditSkills] = useState<{ name: string; level: string }[]>([]);
  const [newSkillName, setNewSkillName] = useState('');

  // Job form dialog
  const [jobDialogOpen, setJobDialogOpen] = useState(false);
  const [jobForm, setJobForm] = useState<JobForm>(emptyJobForm);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);

  /* ---------- Queries ---------- */

  const { data: employees = [], isLoading: loadingEmp } = useQuery<Employee[]>({
    queryKey: ['employees', filterDept, filterStatus, search],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filterDept && filterDept !== 'all') params.set('departmentId', filterDept);
      if (filterStatus && filterStatus !== 'all') params.set('status', filterStatus);
      if (search) params.set('search', search);
      const res = await fetch(`/api/employees?${params}`);
      if (!res.ok) throw new Error('Fout bij ophalen');
      return res.json();
    },
  });

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: async () => {
      const res = await fetch('/api/departments');
      if (!res.ok) throw new Error('Fout');
      return res.json();
    },
  });

  const { data: jobs = [], isLoading: loadingJobs } = useQuery<JobPosition[]>({
    queryKey: ['jobs'],
    queryFn: async () => {
      const res = await fetch('/api/jobs');
      if (!res.ok) throw new Error('Fout');
      return res.json();
    },
  });

  const { data: stats } = useQuery<EmployeeStats>({
    queryKey: ['employee-stats'],
    queryFn: async () => {
      const res = await fetch('/api/employees/stats');
      if (!res.ok) throw new Error('Fout');
      return res.json();
    },
  });

  /* ---------- Mutations ---------- */

  const createEmployee = useMutation({
    mutationFn: async (data: EmployeeForm) => {
      const res = await fetch('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          departmentId: data.departmentId || null,
          managerId: data.managerId || null,
          jobPositionId: data.jobPositionId || null,
          startDate: data.startDate || null,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employee-stats'] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      setEmpDialogOpen(false);
      setEmpForm(emptyEmployeeForm);
    },
  });

  const updateEmployee = useMutation({
    mutationFn: async ({ id, data, skills }: { id: string; data: Partial<EmployeeForm>; skills?: { name: string; level: string }[] }) => {
      const body: Record<string, unknown> = { ...data };
      if (skills) body.skills = skills;
      const res = await fetch(`/api/employees/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employee-stats'] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      setEmpDialogOpen(false);
      setEditingEmpId(null);
      setEmpForm(emptyEmployeeForm);
    },
  });

  const deleteEmployee = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/employees/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error((await res.json()).error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employee-stats'] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      setDetailOpen(false);
      setSelectedEmployee(null);
    },
  });

  const createJob = useMutation({
    mutationFn: async (data: JobForm) => {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          departmentId: data.departmentId || null,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      setJobDialogOpen(false);
      setJobForm(emptyJobForm);
    },
  });

  const updateJob = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<JobForm> }) => {
      const res = await fetch(`/api/jobs/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      setJobDialogOpen(false);
      setEditingJobId(null);
      setJobForm(emptyJobForm);
    },
  });

  const deleteJob = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/jobs/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error((await res.json()).error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });

  /* ---------- Handlers ---------- */

  const openNewEmployee = useCallback(() => {
    setEmpForm(emptyEmployeeForm);
    setEditingEmpId(null);
    setEmpDialogOpen(true);
  }, []);

  const openEditEmployee = useCallback((emp: Employee) => {
    setEmpForm({
      name: emp.name,
      email: emp.email || '',
      phone: emp.phone || '',
      jobTitle: emp.jobTitle || '',
      departmentId: emp.departmentId || '',
      managerId: emp.managerId || '',
      jobPositionId: emp.jobPositionId || '',
      startDate: emp.startDate ? emp.startDate.split('T')[0] : '',
      address: emp.address || '',
      emergencyContact: emp.emergencyContact || '',
      emergencyPhone: emp.emergencyPhone || '',
      notes: emp.notes || '',
      status: emp.status,
    });
    setEditSkills(emp.skills.map((s) => ({ name: s.name, level: s.level })));
    setEditingEmpId(emp.id);
    setEmpDialogOpen(true);
  }, []);

  const openNewJob = useCallback(() => {
    setJobForm(emptyJobForm);
    setEditingJobId(null);
    setJobDialogOpen(true);
  }, []);

  const openEditJob = useCallback((job: JobPosition) => {
    setJobForm({
      title: job.title,
      departmentId: job.departmentId || '',
      description: job.description || '',
      requirements: job.requirements || '',
      status: job.status,
    });
    setEditingJobId(job.id);
    setJobDialogOpen(true);
  }, []);

  const handleEmpSubmit = () => {
    if (editingEmpId) {
      updateEmployee.mutate({ id: editingEmpId, data: empForm, skills: editSkills });
    } else {
      createEmployee.mutate(empForm);
    }
  };

  const handleJobSubmit = () => {
    if (editingJobId) {
      updateJob.mutate({ id: editingJobId, data: jobForm });
    } else {
      createJob.mutate(jobForm);
    }
  };

  const addSkill = () => {
    if (newSkillName.trim() && !editSkills.find((s) => s.name === newSkillName.trim())) {
      setEditSkills([...editSkills, { name: newSkillName.trim(), level: 'beginner' }]);
      setNewSkillName('');
    }
  };

  const removeSkill = (name: string) => {
    setEditSkills(editSkills.filter((s) => s.name !== name));
  };

  const updateSkillLevel = (name: string, level: string) => {
    setEditSkills(editSkills.map((s) => s.name === name ? { ...s, level } : s));
  };

  const openDetail = (emp: Employee) => {
    setSelectedEmployee(emp);
    setDetailOpen(true);
  };

  /* ---------- Render ---------- */

  return (
    <div className="flex h-full flex-col gap-[1.5rem] p-[1.5rem]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-tight">Medewerkers</h1>
          <p className="text-[0.875rem] text-muted-foreground">
            Beheer je team, functies en vaardigheden
          </p>
        </div>
        <div className="flex gap-[0.5rem]">
          {stats && (
            <div className="hidden sm:flex items-center gap-[1rem] mr-[1rem]">
              <div className="text-center">
                <div className="text-[1.25rem] font-bold">{stats.totalActive}</div>
                <div className="text-[0.75rem] text-muted-foreground">Actief</div>
              </div>
              <div className="text-center">
                <div className="text-[1.25rem] font-bold">{departments.length}</div>
                <div className="text-[0.75rem] text-muted-foreground">Afdelingen</div>
              </div>
              <div className="text-center">
                <div className="text-[1.25rem] font-bold">{jobs.filter((j) => j.status === 'open').length}</div>
                <div className="text-[0.75rem] text-muted-foreground">Open functies</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab} className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between gap-[1rem] flex-wrap">
          <TabsList>
            <TabsTrigger value="employees" className="gap-[0.375rem]">
              <Users className="h-[0.875rem] w-[0.875rem]" />
              Medewerkers
            </TabsTrigger>
            <TabsTrigger value="jobs" className="gap-[0.375rem]">
              <Briefcase className="h-[0.875rem] w-[0.875rem]" />
              Functies
            </TabsTrigger>
          </TabsList>

          {tab === 'employees' && (
            <div className="flex items-center gap-[0.5rem] flex-wrap">
              <div className="relative">
                <Search className="absolute left-[0.625rem] top-1/2 -translate-y-1/2 h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                <Input
                  placeholder="Zoeken..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-[2rem] w-[12rem]"
                />
              </div>
              <Select value={filterDept} onValueChange={setFilterDept}>
                <SelectTrigger className="w-[10rem]">
                  <SelectValue placeholder="Alle afdelingen" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Alle afdelingen</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[8rem]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Alle</SelectItem>
                  <SelectItem value="active">Actief</SelectItem>
                  <SelectItem value="archived">Gearchiveerd</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={openNewEmployee} size="sm">
                <Plus className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />
                Nieuwe Medewerker
              </Button>
            </div>
          )}

          {tab === 'jobs' && (
            <Button onClick={openNewJob} size="sm">
              <Plus className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />
              Nieuwe Functie
            </Button>
          )}
        </div>

        {/* Employees Tab */}
        <TabsContent value="employees" className="flex-1 min-h-0 mt-[1rem]">
          {loadingEmp ? (
            <div className="flex items-center justify-center py-[3rem]">
              <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
            </div>
          ) : employees.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-[3rem] text-muted-foreground">
              <Users className="h-[3rem] w-[3rem] mb-[1rem] opacity-30" />
              <p className="text-[1rem]">Nog geen medewerkers</p>
              <p className="text-[0.875rem]">Voeg je eerste medewerker toe om te beginnen</p>
              <Button onClick={openNewEmployee} variant="outline" className="mt-[1rem]">
                <Plus className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />
                Medewerker toevoegen
              </Button>
            </div>
          ) : (
            <ScrollArea className="h-full">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-[1rem]">
                {employees.map((emp) => (
                  <Card
                    key={emp.id}
                    className="cursor-pointer hover:shadow-md transition-shadow"
                    onClick={() => openDetail(emp)}
                  >
                    <CardHeader className="pb-[0.5rem]">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-[0.75rem]">
                          <div className="h-[2.5rem] w-[2.5rem] rounded-full bg-primary/10 flex items-center justify-center text-[1rem] font-semibold text-primary shrink-0">
                            {emp.avatar ? (
                              <img src={emp.avatar} alt="" className="h-full w-full rounded-full object-cover" />
                            ) : (
                              emp.name.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <CardTitle className="text-[0.9375rem] truncate">{emp.name}</CardTitle>
                            {emp.jobTitle && (
                              <p className="text-[0.8125rem] text-muted-foreground truncate">{emp.jobTitle}</p>
                            )}
                          </div>
                        </div>
                        <Badge variant="outline" className={`text-[0.6875rem] shrink-0 ${STATUS_BADGES[emp.status]}`}>
                          {STATUS_LABELS[emp.status]}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex flex-col gap-[0.25rem] text-[0.8125rem] text-muted-foreground">
                        {emp.department && (
                          <div className="flex items-center gap-[0.375rem]">
                            <Building2 className="h-[0.75rem] w-[0.75rem]" />
                            <span className="truncate">{emp.department.name}</span>
                          </div>
                        )}
                        {emp.email && (
                          <div className="flex items-center gap-[0.375rem]">
                            <Mail className="h-[0.75rem] w-[0.75rem]" />
                            <span className="truncate">{emp.email}</span>
                          </div>
                        )}
                      </div>
                      {emp.skills.length > 0 && (
                        <div className="flex flex-wrap gap-[0.25rem] mt-[0.5rem]">
                          {emp.skills.slice(0, 3).map((s) => (
                            <Badge key={s.id} variant="secondary" className="text-[0.6875rem]">
                              {s.name}
                            </Badge>
                          ))}
                          {emp.skills.length > 3 && (
                            <Badge variant="secondary" className="text-[0.6875rem]">
                              +{emp.skills.length - 3}
                            </Badge>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          )}
        </TabsContent>

        {/* Jobs Tab */}
        <TabsContent value="jobs" className="flex-1 min-h-0 mt-[1rem]">
          {loadingJobs ? (
            <div className="flex items-center justify-center py-[3rem]">
              <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
            </div>
          ) : jobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-[3rem] text-muted-foreground">
              <Briefcase className="h-[3rem] w-[3rem] mb-[1rem] opacity-30" />
              <p className="text-[1rem]">Nog geen functies</p>
              <Button onClick={openNewJob} variant="outline" className="mt-[1rem]">
                <Plus className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />
                Functie toevoegen
              </Button>
            </div>
          ) : (
            <ScrollArea className="h-full">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[1rem]">
                {jobs.map((job) => (
                  <Card key={job.id} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-[0.5rem]">
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-[0.9375rem]">{job.title}</CardTitle>
                          {job.department && (
                            <p className="text-[0.8125rem] text-muted-foreground mt-[0.125rem]">
                              {job.department.name}
                            </p>
                          )}
                        </div>
                        <Badge variant="outline" className={`text-[0.6875rem] ${STATUS_BADGES[job.status]}`}>
                          {STATUS_LABELS[job.status]}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      {job.description && (
                        <p className="text-[0.8125rem] text-muted-foreground line-clamp-2 mb-[0.5rem]">
                          {job.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-[0.8125rem] text-muted-foreground">
                          {job._count.employees} medewerker{job._count.employees !== 1 ? 's' : ''}
                        </span>
                        <div className="flex gap-[0.25rem]">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-[1.75rem] w-[1.75rem]"
                            onClick={() => openEditJob(job)}
                          >
                            <Pencil className="h-[0.75rem] w-[0.75rem]" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-[1.75rem] w-[1.75rem] text-destructive"
                            onClick={() => { if (confirm('Functie verwijderen?')) deleteJob.mutate(job.id); }}
                          >
                            <Trash2 className="h-[0.75rem] w-[0.75rem]" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          )}
        </TabsContent>
      </Tabs>

      {/* Employee Detail Panel */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-[36rem] max-h-[90vh] overflow-y-auto">
          {selectedEmployee && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-[0.75rem]">
                  <div className="h-[3rem] w-[3rem] rounded-full bg-primary/10 flex items-center justify-center text-[1.25rem] font-semibold text-primary shrink-0">
                    {selectedEmployee.avatar ? (
                      <img src={selectedEmployee.avatar} alt="" className="h-full w-full rounded-full object-cover" />
                    ) : (
                      selectedEmployee.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div>
                    <DialogTitle className="text-[1.125rem]">{selectedEmployee.name}</DialogTitle>
                    <DialogDescription>
                      {selectedEmployee.jobTitle || 'Geen functietitel'}
                      {selectedEmployee.department && ` - ${selectedEmployee.department.name}`}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-[1rem] mt-[0.5rem]">
                {/* Contact */}
                <div className="space-y-[0.5rem]">
                  <h3 className="text-[0.8125rem] font-semibold uppercase tracking-wide text-muted-foreground">Contact</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[0.5rem] text-[0.875rem]">
                    {selectedEmployee.email && (
                      <div className="flex items-center gap-[0.5rem]">
                        <Mail className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                        <a href={`mailto:${selectedEmployee.email}`} className="text-primary hover:underline truncate">
                          {selectedEmployee.email}
                        </a>
                      </div>
                    )}
                    {selectedEmployee.phone && (
                      <div className="flex items-center gap-[0.5rem]">
                        <Phone className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                        <span>{selectedEmployee.phone}</span>
                      </div>
                    )}
                    {selectedEmployee.address && (
                      <div className="flex items-center gap-[0.5rem] sm:col-span-2">
                        <MapPin className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0" />
                        <span>{selectedEmployee.address}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Work Info */}
                <div className="space-y-[0.5rem]">
                  <h3 className="text-[0.8125rem] font-semibold uppercase tracking-wide text-muted-foreground">Werk</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[0.5rem] text-[0.875rem]">
                    {selectedEmployee.department && (
                      <div className="flex items-center gap-[0.5rem]">
                        <Building2 className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                        <span>{selectedEmployee.department.name}</span>
                      </div>
                    )}
                    {selectedEmployee.manager && (
                      <div className="flex items-center gap-[0.5rem]">
                        <UserCircle className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                        <span>Manager: {selectedEmployee.manager.name}</span>
                      </div>
                    )}
                    {selectedEmployee.startDate && (
                      <div className="flex items-center gap-[0.5rem]">
                        <Calendar className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                        <span>Startdatum: {new Date(selectedEmployee.startDate).toLocaleDateString('nl-NL')}</span>
                      </div>
                    )}
                    {selectedEmployee._count.directReports > 0 && (
                      <div className="flex items-center gap-[0.5rem]">
                        <Users className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                        <span>{selectedEmployee._count.directReports} directe medewerker{selectedEmployee._count.directReports !== 1 ? 's' : ''}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Skills */}
                {selectedEmployee.skills.length > 0 && (
                  <div className="space-y-[0.5rem]">
                    <h3 className="text-[0.8125rem] font-semibold uppercase tracking-wide text-muted-foreground">Vaardigheden</h3>
                    <div className="flex flex-wrap gap-[0.375rem]">
                      {selectedEmployee.skills.map((s) => {
                        const levelStyle = SKILL_LEVELS.find((l) => l.value === s.level);
                        return (
                          <Badge key={s.id} variant="outline" className={`text-[0.75rem] ${levelStyle?.color || ''}`}>
                            {s.name}
                            <span className="ml-[0.25rem] opacity-70">({levelStyle?.label || s.level})</span>
                          </Badge>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Emergency Contact */}
                {(selectedEmployee.emergencyContact || selectedEmployee.emergencyPhone) && (
                  <div className="space-y-[0.5rem]">
                    <h3 className="text-[0.8125rem] font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-[0.375rem]">
                      <Shield className="h-[0.75rem] w-[0.75rem]" />
                      Noodcontact
                    </h3>
                    <div className="text-[0.875rem]">
                      {selectedEmployee.emergencyContact && <p>{selectedEmployee.emergencyContact}</p>}
                      {selectedEmployee.emergencyPhone && <p className="text-muted-foreground">{selectedEmployee.emergencyPhone}</p>}
                    </div>
                  </div>
                )}

                {/* Notes */}
                {selectedEmployee.notes && (
                  <div className="space-y-[0.5rem]">
                    <h3 className="text-[0.8125rem] font-semibold uppercase tracking-wide text-muted-foreground">Notities</h3>
                    <p className="text-[0.875rem] whitespace-pre-wrap">{selectedEmployee.notes}</p>
                  </div>
                )}
              </div>

              <DialogFooter className="mt-[1rem]">
                <Button variant="destructive" size="sm" onClick={() => {
                  if (confirm('Medewerker verwijderen?')) deleteEmployee.mutate(selectedEmployee.id);
                }}>
                  <Trash2 className="h-[0.75rem] w-[0.75rem] mr-[0.375rem]" />
                  Verwijderen
                </Button>
                <Button size="sm" onClick={() => { setDetailOpen(false); openEditEmployee(selectedEmployee); }}>
                  <Pencil className="h-[0.75rem] w-[0.75rem] mr-[0.375rem]" />
                  Bewerken
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Employee Form Dialog */}
      <Dialog open={empDialogOpen} onOpenChange={setEmpDialogOpen}>
        <DialogContent className="max-w-[32rem] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingEmpId ? 'Medewerker bewerken' : 'Nieuwe Medewerker'}</DialogTitle>
            <DialogDescription>
              {editingEmpId ? 'Pas de gegevens van deze medewerker aan.' : 'Vul de gegevens in voor de nieuwe medewerker.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-[0.75rem]">
            <div>
              <label className="text-[0.8125rem] font-medium">Naam *</label>
              <Input
                value={empForm.name}
                onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                placeholder="Volledige naam"
              />
            </div>

            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.8125rem] font-medium">E-mail</label>
                <Input
                  type="email"
                  value={empForm.email}
                  onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                  placeholder="naam@bedrijf.nl"
                />
              </div>
              <div>
                <label className="text-[0.8125rem] font-medium">Telefoon</label>
                <Input
                  value={empForm.phone}
                  onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                  placeholder="06-12345678"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.8125rem] font-medium">Functietitel</label>
                <Input
                  value={empForm.jobTitle}
                  onChange={(e) => setEmpForm({ ...empForm, jobTitle: e.target.value })}
                  placeholder="Bijv. Software Engineer"
                />
              </div>
              <div>
                <label className="text-[0.8125rem] font-medium">Afdeling</label>
                <Select value={empForm.departmentId} onValueChange={(v) => setEmpForm({ ...empForm, departmentId: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Kies afdeling" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Geen afdeling</SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.8125rem] font-medium">Manager</label>
                <Select value={empForm.managerId} onValueChange={(v) => setEmpForm({ ...empForm, managerId: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Kies manager" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Geen manager</SelectItem>
                    {employees.filter((e) => e.id !== editingEmpId).map((e) => (
                      <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[0.8125rem] font-medium">Functie (positie)</label>
                <Select value={empForm.jobPositionId} onValueChange={(v) => setEmpForm({ ...empForm, jobPositionId: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Kies functie" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Geen functie</SelectItem>
                    {jobs.map((j) => (
                      <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.8125rem] font-medium">Startdatum</label>
                <Input
                  type="date"
                  value={empForm.startDate}
                  onChange={(e) => setEmpForm({ ...empForm, startDate: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[0.8125rem] font-medium">Status</label>
                <Select value={empForm.status} onValueChange={(v) => setEmpForm({ ...empForm, status: v as 'active' | 'archived' })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Actief</SelectItem>
                    <SelectItem value="archived">Gearchiveerd</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label className="text-[0.8125rem] font-medium">Adres</label>
              <Input
                value={empForm.address}
                onChange={(e) => setEmpForm({ ...empForm, address: e.target.value })}
                placeholder="Straat, plaats"
              />
            </div>

            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.8125rem] font-medium">Noodcontact</label>
                <Input
                  value={empForm.emergencyContact}
                  onChange={(e) => setEmpForm({ ...empForm, emergencyContact: e.target.value })}
                  placeholder="Naam noodcontact"
                />
              </div>
              <div>
                <label className="text-[0.8125rem] font-medium">Noodtelefoonnummer</label>
                <Input
                  value={empForm.emergencyPhone}
                  onChange={(e) => setEmpForm({ ...empForm, emergencyPhone: e.target.value })}
                  placeholder="06-12345678"
                />
              </div>
            </div>

            <div>
              <label className="text-[0.8125rem] font-medium">Notities</label>
              <Textarea
                value={empForm.notes}
                onChange={(e) => setEmpForm({ ...empForm, notes: e.target.value })}
                placeholder="Eventuele opmerkingen..."
                rows={3}
              />
            </div>

            {/* Skills (only when editing) */}
            {editingEmpId && (
              <div>
                <label className="text-[0.8125rem] font-medium">Vaardigheden</label>
                <div className="space-y-[0.375rem] mt-[0.25rem]">
                  {editSkills.map((s) => (
                    <div key={s.name} className="flex items-center gap-[0.5rem]">
                      <span className="text-[0.8125rem] flex-1">{s.name}</span>
                      <Select value={s.level} onValueChange={(v) => updateSkillLevel(s.name, v)}>
                        <SelectTrigger className="w-[8rem] h-[1.75rem] text-[0.75rem]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {SKILL_LEVELS.map((l) => (
                            <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button variant="ghost" size="icon" className="h-[1.5rem] w-[1.5rem]" onClick={() => removeSkill(s.name)}>
                        <X className="h-[0.75rem] w-[0.75rem]" />
                      </Button>
                    </div>
                  ))}
                  <div className="flex items-center gap-[0.5rem]">
                    <Input
                      value={newSkillName}
                      onChange={(e) => setNewSkillName(e.target.value)}
                      placeholder="Nieuwe vaardigheid..."
                      className="h-[1.75rem] text-[0.8125rem]"
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }}
                    />
                    <Button variant="outline" size="sm" className="h-[1.75rem] text-[0.75rem]" onClick={addSkill}>
                      <Plus className="h-[0.75rem] w-[0.75rem]" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEmpDialogOpen(false)}>Annuleren</Button>
            <Button
              onClick={handleEmpSubmit}
              disabled={!empForm.name || createEmployee.isPending || updateEmployee.isPending}
            >
              {(createEmployee.isPending || updateEmployee.isPending) && (
                <Loader2 className="h-[0.875rem] w-[0.875rem] mr-[0.375rem] animate-spin" />
              )}
              {editingEmpId ? 'Opslaan' : 'Toevoegen'}
            </Button>
          </DialogFooter>

          {(createEmployee.isError || updateEmployee.isError) && (
            <p className="text-[0.8125rem] text-destructive flex items-center gap-[0.375rem] mt-[0.5rem]">
              <AlertTriangle className="h-[0.75rem] w-[0.75rem]" />
              {(createEmployee.error || updateEmployee.error)?.message}
            </p>
          )}
        </DialogContent>
      </Dialog>

      {/* Job Form Dialog */}
      <Dialog open={jobDialogOpen} onOpenChange={setJobDialogOpen}>
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle>{editingJobId ? 'Functie bewerken' : 'Nieuwe Functie'}</DialogTitle>
            <DialogDescription>
              {editingJobId ? 'Pas de functie aan.' : 'Maak een nieuwe functiepositie aan.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-[0.75rem]">
            <div>
              <label className="text-[0.8125rem] font-medium">Titel *</label>
              <Input
                value={jobForm.title}
                onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                placeholder="Bijv. Software Engineer"
              />
            </div>

            <div className="grid grid-cols-2 gap-[0.75rem]">
              <div>
                <label className="text-[0.8125rem] font-medium">Afdeling</label>
                <Select value={jobForm.departmentId} onValueChange={(v) => setJobForm({ ...jobForm, departmentId: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Kies afdeling" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Geen afdeling</SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[0.8125rem] font-medium">Status</label>
                <Select value={jobForm.status} onValueChange={(v) => setJobForm({ ...jobForm, status: v as 'open' | 'filled' | 'closed' })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="filled">Bezet</SelectItem>
                    <SelectItem value="closed">Gesloten</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label className="text-[0.8125rem] font-medium">Beschrijving</label>
              <Textarea
                value={jobForm.description}
                onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
                placeholder="Wat houdt de functie in..."
                rows={3}
              />
            </div>

            <div>
              <label className="text-[0.8125rem] font-medium">Vereisten</label>
              <Textarea
                value={jobForm.requirements}
                onChange={(e) => setJobForm({ ...jobForm, requirements: e.target.value })}
                placeholder="Welke vaardigheden/ervaring is vereist..."
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setJobDialogOpen(false)}>Annuleren</Button>
            <Button
              onClick={handleJobSubmit}
              disabled={!jobForm.title || createJob.isPending || updateJob.isPending}
            >
              {(createJob.isPending || updateJob.isPending) && (
                <Loader2 className="h-[0.875rem] w-[0.875rem] mr-[0.375rem] animate-spin" />
              )}
              {editingJobId ? 'Opslaan' : 'Toevoegen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
