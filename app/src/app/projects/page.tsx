'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, FolderOpen, Users, Loader2 } from 'lucide-react';

interface Department {
  id: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  _count: { projects: number };
}

interface Project {
  id: string;
  name: string;
  description: string | null;
  prefix: string;
  status: string;
  color: string;
  department: { name: string; color: string };
  owner: { name: string | null; email: string };
  _count: { members: number; boards: number };
}

/** Generate a 2-3 char uppercase prefix from a department name. */
function generatePrefix(departmentName: string): string {
  const known: Record<string, string> = {
    sales: 'SAL', marketing: 'MKT', administratie: 'ADM', finance: 'FIN',
    growth: 'GRO', pr: 'PR', hr: 'HR', operations: 'OPS', engineering: 'ENG',
    klantenservice: 'KLA', legal: 'LEG', product: 'PRD',
  };
  const slug = departmentName.toLowerCase().replace(/\s+/g, '');
  return known[slug] ?? departmentName.slice(0, 3).toUpperCase();
}

export default function ProjectsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: '',
    prefix: '',
    description: '',
    departmentId: '',
  });

  const fetchData = useCallback(async () => {
    try {
      const [deptRes, projRes] = await Promise.all([
        fetch('/api/departments').then(r => r.json()),
        fetch('/api/projects').then(r => r.json()),
      ]);
      setDepartments(deptRes);
      setProjects(projRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreate = async () => {
    if (!form.name || !form.prefix || !form.departmentId) return;
    setCreating(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setDialogOpen(false);
        setForm({ name: '', prefix: '', description: '', departmentId: '' });
        await fetchData();
      }
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[20rem]">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[1.5rem] p-[1.5rem]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-tight">Projects</h1>
          <p className="text-[0.875rem] text-muted-foreground">
            {departments.length} afdelingen, {projects.length} projecten
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)} size="sm">
          <Plus className="h-[1rem] w-[1rem] mr-[0.25rem]" /> Nieuw Project
        </Button>
      </div>

      {/* Departments with their projects */}
      {departments.map((dept) => {
        const deptProjects = projects.filter(
          (p) => p.department.name === dept.name && p.status !== 'ARCHIVED'
        );
        return (
          <div key={dept.id}>
            <div className="flex items-center gap-[0.5rem] mb-[0.75rem]">
              <div
                className="h-[0.75rem] w-[0.75rem] rounded-full"
                style={{ backgroundColor: dept.color }}
              />
              <h2 className="text-[1.125rem] font-semibold">{dept.name}</h2>
              <Badge variant="secondary" className="text-[0.6875rem]">
                {deptProjects.length}
              </Badge>
            </div>

            {deptProjects.length === 0 ? (
              <p className="text-[0.8125rem] text-muted-foreground ml-[1.25rem] mb-[1rem]">
                Geen projecten
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[0.75rem] mb-[1rem]">
                {deptProjects.map((project) => (
                  <Link
                    key={project.id}
                    href={`/projects/${project.id}/board`}
                  >
                    <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
                      <CardHeader className="pb-[0.5rem]">
                        <div className="flex items-center gap-[0.5rem]">
                          <div
                            className="h-[0.5rem] w-[0.5rem] rounded-full"
                            style={{ backgroundColor: project.color }}
                          />
                          <Badge
                            variant="outline"
                            className="text-[0.625rem] font-mono"
                          >
                            {project.prefix}
                          </Badge>
                        </div>
                        <CardTitle className="text-[0.9375rem]">
                          {project.name}
                        </CardTitle>
                        {project.description && (
                          <CardDescription className="text-[0.75rem] line-clamp-2">
                            {project.description}
                          </CardDescription>
                        )}
                      </CardHeader>
                      <CardContent className="pt-0">
                        <div className="flex items-center gap-[0.75rem] text-[0.75rem] text-muted-foreground">
                          <span className="flex items-center gap-[0.25rem]">
                            <Users className="h-[0.75rem] w-[0.75rem]" />
                            {project._count.members}
                          </span>
                          <span className="flex items-center gap-[0.25rem]">
                            <FolderOpen className="h-[0.75rem] w-[0.75rem]" />
                            {project._count.boards} boards
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Create Project Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nieuw Project</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-[0.75rem]">
            <Input
              placeholder="Projectnaam"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Input
              placeholder="Prefix (bijv. MKT, ENG)"
              value={form.prefix}
              onChange={(e) =>
                setForm({ ...form, prefix: e.target.value.toUpperCase() })
              }
              maxLength={5}
            />
            <Input
              placeholder="Beschrijving (optioneel)"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
            <Select
              value={form.departmentId}
              onValueChange={(v) => {
                const dept = departments.find(d => d.id === v);
                setForm({
                  ...form,
                  departmentId: v,
                  // Auto-fill prefix from department name if user hasn't typed one yet
                  prefix: form.prefix || (dept ? generatePrefix(dept.name) : form.prefix),
                });
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Kies afdeling" />
              </SelectTrigger>
              <SelectContent>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Annuleren
            </Button>
            <Button
              onClick={handleCreate}
              disabled={creating || !form.name || !form.prefix || !form.departmentId}
            >
              {creating ? (
                <Loader2 className="h-[1rem] w-[1rem] animate-spin" />
              ) : (
                'Aanmaken'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
