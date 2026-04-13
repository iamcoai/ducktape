'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, Plus, Target, Users, FolderKanban, ArrowLeft, Clock3, LayoutPanelTop, Settings2, CircleDashed } from 'lucide-react';

interface WorkspaceUser {
  id: string;
  name: string | null;
  email: string;
  employee?: {
    id: string;
    name: string;
    jobTitle: string | null;
    status: string;
  } | null;
}

interface ProjectMember {
  id: string;
  role: string;
  user: WorkspaceUser;
}

interface EmployeeListItem {
  id: string;
  name: string;
  jobTitle: string | null;
  userId: string | null;
  user: WorkspaceUser | null;
}

interface Task {
  id: string;
  title: string;
  dueDate: string | null;
  allocatedHours: number | null;
  estimatedHours: number | null;
  milestoneId: string | null;
}

interface Milestone {
  id: string;
  name: string;
  description: string | null;
  deadline: string | null;
  isReached: boolean;
  reachedAt: string | null;
}

interface ProjectData {
  id: string;
  name: string;
  description: string | null;
  prefix: string;
  status: string;
  privacyVisibility: string;
  labelTasks: string;
  allowTaskDependencies: boolean;
  allowMilestones: boolean;
  allowTimesheets: boolean;
  allowRecurringTasks: boolean;
  allocatedHours: number;
  startDate: string | null;
  endDate: string | null;
  color: string;
  department: { name: string };
  owner: WorkspaceUser;
  manager: WorkspaceUser | null;
  contact: { id: string; name: string; email: string | null; phone: string | null } | null;
  crmLead: { id: string; name: string; partnerName: string | null; contactName: string | null } | null;
  members: ProjectMember[];
  milestones: Milestone[];
  progress: number;
  totalTasks: number;
  doneTasks: number;
  openTasks: number;
  overdueTasks: number;
  plannedHours: number;
  reachedMilestones: number;
  lateMilestones: number;
  boards: Array<{
    id: string;
    name: string;
    columns: Array<{
      id: string;
      name: string;
      tasks: Task[];
    }>;
  }>;
}

function personLabel(user?: WorkspaceUser | null) {
  if (!user) return 'Niet toegewezen';
  return user.employee?.name || user.name || user.email;
}

export default function ProjectHomePage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [milestoneName, setMilestoneName] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');
  const [employees, setEmployees] = useState<EmployeeListItem[]>([]);
  const [memberUserId, setMemberUserId] = useState('');
  const [memberRole, setMemberRole] = useState('MEMBER');

  const fetchProject = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.ok) setProject(await res.json());
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  useEffect(() => {
    fetch('/api/employees?status=active')
      .then((res) => res.json())
      .then((data) => setEmployees(Array.isArray(data) ? data : []))
      .catch(() => setEmployees([]));
  }, []);

  const recentTasks = useMemo(() => {
    if (!project) return [];
    return project.boards.flatMap((board) => board.columns.flatMap((column) => column.tasks.map((task) => ({
      ...task,
      columnName: column.name,
    })))).slice(0, 8);
  }, [project]);

  const milestoneProgress = project && project.milestones.length > 0
    ? Math.round((project.reachedMilestones / project.milestones.length) * 100)
    : 0;

  async function updateProject(fields: Record<string, unknown>) {
    setSaving(true);
    try {
      await fetch(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      });
      await fetchProject();
    } finally {
      setSaving(false);
    }
  }

  async function addMilestone() {
    if (!milestoneName.trim()) return;
    await fetch(`/api/projects/${projectId}/milestones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: milestoneName, deadline: milestoneDate || null }),
    });
    setMilestoneName('');
    setMilestoneDate('');
    await fetchProject();
  }

  async function toggleMilestone(milestone: Milestone) {
    await fetch(`/api/projects/${projectId}/milestones`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ milestoneId: milestone.id, isReached: !milestone.isReached }),
    });
    await fetchProject();
  }

  async function addMember() {
    if (!memberUserId) return;
    await fetch(`/api/projects/${projectId}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: memberUserId, role: memberRole }),
    });
    setMemberUserId('');
    setMemberRole('MEMBER');
    await fetchProject();
  }

  async function removeMember(userId: string) {
    await fetch(`/api/projects/${projectId}/members?userId=${userId}`, {
      method: 'DELETE',
    });
    await fetchProject();
  }

  if (loading || !project) {
    return (
      <div className="flex h-[20rem] items-center justify-center">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  const availableMembers = employees.filter((employee) => {
    if (!employee.userId || !employee.user) return false;
    return !project.members.some((member) => member.user.id === employee.userId);
  });

  return (
    <div className="flex flex-col gap-[1.25rem] p-[1.5rem] md:p-[2rem]">
      <div className="flex flex-wrap items-center gap-[0.75rem]">
        <Button variant="ghost" asChild className="px-0">
          <Link href="/projects">
            <ArrowLeft className="mr-[0.25rem] h-[1rem] w-[1rem]" />
            Projecten
          </Link>
        </Button>
        <Badge variant="outline">{project.prefix}</Badge>
        <Badge variant="secondary">{project.status}</Badge>
        <Badge variant="outline">{project.department.name}</Badge>
      </div>

      <div className="flex flex-col gap-[0.75rem] lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[1.9rem] font-bold tracking-tight">{project.name}</h1>
          <p className="text-[0.875rem] text-muted-foreground">
            {project.description || 'Geen projectbeschrijving opgegeven.'}
          </p>
        </div>
        <div className="flex gap-[0.5rem]">
          <Button asChild variant="outline">
            <Link href={`/projects/${project.id}/board`}>
              <FolderKanban className="mr-[0.25rem] h-[1rem] w-[1rem]" />
              Board
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/projects/${project.id}/list`}>Lijst</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-[0.75rem] md:grid-cols-4">
        <Card><CardHeader className="pb-[0.4rem]"><CardDescription>Task Progress</CardDescription><CardTitle>{project.doneTasks}/{project.totalTasks}</CardTitle></CardHeader><CardContent className="text-[0.8125rem] text-muted-foreground">{project.progress}% afgerond</CardContent></Card>
        <Card><CardHeader className="pb-[0.4rem]"><CardDescription>Open Tasks</CardDescription><CardTitle>{project.openTasks}</CardTitle></CardHeader><CardContent className="text-[0.8125rem] text-muted-foreground">{project.overdueTasks} overdue</CardContent></Card>
        <Card><CardHeader className="pb-[0.4rem]"><CardDescription>Milestones</CardDescription><CardTitle>{project.reachedMilestones}/{project.milestones.length}</CardTitle></CardHeader><CardContent className="text-[0.8125rem] text-muted-foreground">{milestoneProgress}% bereikt</CardContent></Card>
        <Card><CardHeader className="pb-[0.4rem]"><CardDescription>Allocated Hours</CardDescription><CardTitle>{project.allocatedHours || project.plannedHours}</CardTitle></CardHeader><CardContent className="text-[0.8125rem] text-muted-foreground">Gepland op taken: {project.plannedHours}</CardContent></Card>
      </div>

      <div className="grid gap-[1rem] xl:grid-cols-[1.4fr_0.8fr]">
        <div className="space-y-[1rem]">
          <Card>
            <CardHeader>
              <CardTitle>Project Cockpit</CardTitle>
              <CardDescription>Kerncontext, planning en actieroutes vanuit 1 projectpagina.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-[0.75rem]">
              <div className="grid gap-[0.75rem] md:grid-cols-4">
                <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.85rem]">
                  <div className="flex items-center gap-[0.35rem] text-[0.75rem] text-muted-foreground"><LayoutPanelTop className="h-[0.8rem] w-[0.8rem]" />Dashboard</div>
                  <div className="mt-[0.25rem] font-medium">{project.progress}% voortgang</div>
                </div>
                <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.85rem]">
                  <div className="flex items-center gap-[0.35rem] text-[0.75rem] text-muted-foreground"><FolderKanban className="h-[0.8rem] w-[0.8rem]" />Board</div>
                  <div className="mt-[0.25rem] font-medium">{project.boards[0]?.columns.length || 0} kolommen</div>
                </div>
                <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.85rem]">
                  <div className="flex items-center gap-[0.35rem] text-[0.75rem] text-muted-foreground"><Target className="h-[0.8rem] w-[0.8rem]" />Milestones</div>
                  <div className="mt-[0.25rem] font-medium">{project.reachedMilestones}/{project.milestones.length} bereikt</div>
                </div>
                <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.85rem]">
                  <div className="flex items-center gap-[0.35rem] text-[0.75rem] text-muted-foreground"><Clock3 className="h-[0.8rem] w-[0.8rem]" />Capaciteit</div>
                  <div className="mt-[0.25rem] font-medium">{project.allocatedHours || project.plannedHours} uur</div>
                </div>
              </div>

              <div className="grid gap-[0.75rem] md:grid-cols-2">
              <div className="rounded-[var(--radius)] border p-[0.85rem]">
                <div className="text-[0.75rem] text-muted-foreground">Projectmanager</div>
                <div className="mt-[0.2rem] font-medium">{personLabel(project.manager || project.owner)}</div>
              </div>
              <div className="rounded-[var(--radius)] border p-[0.85rem]">
                <div className="text-[0.75rem] text-muted-foreground">Klant</div>
                <div className="mt-[0.2rem] font-medium">{project.contact?.name || 'Nog niet gekoppeld'}</div>
              </div>
              <div className="rounded-[var(--radius)] border p-[0.85rem]">
                <div className="text-[0.75rem] text-muted-foreground">Planning</div>
                <div className="mt-[0.2rem] font-medium">
                  {project.startDate ? new Date(project.startDate).toLocaleDateString('nl-NL') : 'Geen start'} - {project.endDate ? new Date(project.endDate).toLocaleDateString('nl-NL') : 'Geen einde'}
                </div>
              </div>
              <div className="rounded-[var(--radius)] border p-[0.85rem]">
                <div className="text-[0.75rem] text-muted-foreground">Visibility</div>
                <div className="mt-[0.2rem] font-medium">{project.privacyVisibility}</div>
              </div>
              </div>
              <div className="flex flex-wrap gap-[0.5rem]">
                <Button asChild variant="default" size="sm">
                  <Link href={`/projects/${project.id}/board`}>
                    <FolderKanban className="mr-[0.25rem] h-[1rem] w-[1rem]" />
                    Open Board
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/projects/${project.id}/list`}>
                    <LayoutPanelTop className="mr-[0.25rem] h-[1rem] w-[1rem]" />
                    Open Lijst
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Commerciële Context</CardTitle>
              <CardDescription>De klant- en CRM-kant van dit project.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-[0.75rem] md:grid-cols-2">
              <div className="rounded-[var(--radius)] border p-[0.85rem]">
                <div className="text-[0.75rem] text-muted-foreground">Gekoppelde klant</div>
                <div className="mt-[0.2rem] font-medium">{project.contact?.name || 'Nog niet gekoppeld'}</div>
                <div className="mt-[0.2rem] text-[0.75rem] text-muted-foreground">
                  {project.contact?.email || project.contact?.phone || 'Geen extra klantgegevens'}
                </div>
              </div>
              <div className="rounded-[var(--radius)] border p-[0.85rem]">
                <div className="text-[0.75rem] text-muted-foreground">Commerciële flow</div>
                <div className="mt-[0.2rem] font-medium">
                  {project.crmLead ? `Aangemaakt vanuit ${project.crmLead.name}` : project.contact ? 'Project is gekoppeld aan klantcontext' : 'Project draait nog zonder commerciële koppeling'}
                </div>
                <div className="mt-[0.4rem] flex gap-[0.5rem]">
                  <Button asChild variant="outline" size="sm">
                    <Link href={project.crmLead ? '/crm' : project.contact ? `/crm?search=${encodeURIComponent(project.contact.name)}` : '/crm'}>
                      Open CRM
                    </Link>
                  </Button>
                  {project.crmLead && (
                    <Badge variant="secondary">{project.crmLead.partnerName || project.crmLead.contactName || 'Lead gekoppeld'}</Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{project.labelTasks}</CardTitle>
              <CardDescription>Recente items uit het actieve projectboard.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-[0.5rem]">
              {recentTasks.map((task) => (
                <div key={task.id} className="flex items-center justify-between rounded-[var(--radius)] border p-[0.75rem]">
                  <div>
                    <div className="font-medium">{task.title}</div>
                    <div className="text-[0.75rem] text-muted-foreground">
                      {task.columnName}
                      {task.allocatedHours ? ` · ${task.allocatedHours}u` : ''}
                      {task.milestoneId ? ' · gekoppeld aan milestone' : ''}
                    </div>
                  </div>
                  <div className="text-right text-[0.75rem] text-muted-foreground">
                    {task.dueDate ? new Date(task.dueDate).toLocaleDateString('nl-NL') : 'Geen deadline'}
                  </div>
                </div>
              ))}
              {recentTasks.length === 0 && (
                <div className="text-[0.8125rem] text-muted-foreground">Nog geen taken in dit project.</div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-[1rem]">
          <Card>
            <CardHeader>
              <CardTitle>Project Settings</CardTitle>
              <CardDescription>Instellingen voor planning, afhankelijkheden, milestones en terugkerend werk.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-[0.75rem]">
              {([
                ['allowMilestones', 'Milestones', project.allowMilestones],
                ['allowTaskDependencies', 'Task Dependencies', project.allowTaskDependencies],
                ['allowTimesheets', 'Timesheets', project.allowTimesheets],
                ['allowRecurringTasks', 'Recurring Tasks', project.allowRecurringTasks],
              ] as const).map(([key, label, value]) => (
                <div key={key} className="flex items-center justify-between rounded-[var(--radius)] border p-[0.75rem]">
                  <span className="text-[0.875rem]">{label}</span>
                  <Switch
                    checked={Boolean(value)}
                    disabled={saving}
                    onCheckedChange={(checked) => updateProject({ [key]: checked })}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Statusoverzicht</CardTitle>
              <CardDescription>Snelle health-check van planning en uitvoering.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-[0.6rem]">
              <div className="flex items-center justify-between rounded-[var(--radius)] border p-[0.75rem]">
                <div className="flex items-center gap-[0.45rem]">
                  <CircleDashed className="h-[0.95rem] w-[0.95rem] text-muted-foreground" />
                  <span className="text-[0.875rem]">Overdue taken</span>
                </div>
                <Badge variant={project.overdueTasks > 0 ? 'destructive' : 'secondary'}>{project.overdueTasks}</Badge>
              </div>
              <div className="flex items-center justify-between rounded-[var(--radius)] border p-[0.75rem]">
                <div className="flex items-center gap-[0.45rem]">
                  <Target className="h-[0.95rem] w-[0.95rem] text-muted-foreground" />
                  <span className="text-[0.875rem]">Late milestones</span>
                </div>
                <Badge variant={project.lateMilestones > 0 ? 'destructive' : 'secondary'}>{project.lateMilestones}</Badge>
              </div>
              <div className="flex items-center justify-between rounded-[var(--radius)] border p-[0.75rem]">
                <div className="flex items-center gap-[0.45rem]">
                  <Settings2 className="h-[0.95rem] w-[0.95rem] text-muted-foreground" />
                  <span className="text-[0.875rem]">Dependencies actief</span>
                </div>
                <Badge variant="outline">{project.allowTaskDependencies ? 'Ja' : 'Nee'}</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Mijlpalen</CardTitle>
              <CardDescription>Milestone tracking op projectniveau.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-[0.75rem]">
              <div className="flex gap-[0.5rem]">
                <Input value={milestoneName} onChange={(e) => setMilestoneName(e.target.value)} placeholder="Nieuwe milestone" />
                <Input type="date" value={milestoneDate} onChange={(e) => setMilestoneDate(e.target.value)} className="w-[11rem]" />
                <Button onClick={addMilestone} size="icon">
                  <Plus className="h-[1rem] w-[1rem]" />
                </Button>
              </div>
              {project.milestones.map((milestone) => (
                <div key={milestone.id} className="rounded-[var(--radius)] border p-[0.75rem]">
                  <div className="flex items-center justify-between gap-[0.75rem]">
                    <div>
                      <div className="font-medium">{milestone.name}</div>
                      <div className="text-[0.75rem] text-muted-foreground">
                        {milestone.deadline ? new Date(milestone.deadline).toLocaleDateString('nl-NL') : 'Geen deadline'}
                      </div>
                    </div>
                    <Button variant={milestone.isReached ? 'secondary' : 'outline'} size="sm" onClick={() => toggleMilestone(milestone)}>
                      <Target className="mr-[0.25rem] h-[0.9rem] w-[0.9rem]" />
                      {milestone.isReached ? 'Bereikt' : 'Markeer bereikt'}
                    </Button>
                  </div>
                </div>
              ))}
              {project.milestones.length === 0 && (
                <div className="text-[0.8125rem] text-muted-foreground">Nog geen milestones voor dit project.</div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Leden</CardTitle>
              <CardDescription>Interne workspace-actoren die op dit project werken.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-[0.75rem]">
              <div className="grid gap-[0.5rem] md:grid-cols-[1.2fr_0.7fr_auto]">
                <Select value={memberUserId} onValueChange={setMemberUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Voeg medewerker toe" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableMembers.map((employee) => (
                      <SelectItem key={employee.userId!} value={employee.userId!}>
                        {employee.name}{employee.jobTitle ? ` · ${employee.jobTitle}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={memberRole} onValueChange={setMemberRole}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MEMBER">Member</SelectItem>
                    <SelectItem value="MANAGER">Manager</SelectItem>
                    <SelectItem value="VIEWER">Viewer</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={addMember} disabled={!memberUserId}>
                  <Plus className="mr-[0.25rem] h-[0.9rem] w-[0.9rem]" />
                  Toevoegen
                </Button>
              </div>
              {project.members.map((member) => (
                <div key={member.id} className="flex items-center justify-between rounded-[var(--radius)] border p-[0.75rem]">
                  <div className="flex items-center gap-[0.5rem]">
                    <Users className="h-[0.9rem] w-[0.9rem] text-muted-foreground" />
                    <div>
                      <div className="font-medium">{personLabel(member.user)}</div>
                      {member.user.employee?.jobTitle && (
                        <div className="text-[0.75rem] text-muted-foreground">{member.user.employee.jobTitle}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-[0.5rem]">
                    <Badge variant="outline">{member.role}</Badge>
                    <Button variant="ghost" size="sm" onClick={() => removeMember(member.user.id)}>
                      Verwijder
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
