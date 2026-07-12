'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import {
  getProject,
  updateProject,
  listProjectMembers,
  addProjectMember,
  removeProjectMember,
  type ProjectDto,
  type ProjectMemberDto,
  type ProjectStatus,
  type ProjectPriority,
} from '@/lib/api-client/projects';
import { listUsers, type UserSummaryDto } from '@/lib/api-client/users';
import { listClients, type ClientDto } from '@/lib/api-client/clients';
import { ApiError } from '@/lib/api-client/http';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const STATUS_LABELS: Record<ProjectStatus, string> = {
  PLANNING: 'Planificación',
  ACTIVE: 'Activo',
  ON_HOLD: 'En pausa',
  COMPLETED: 'Finalizado',
  CANCELLED: 'Cancelado',
};

const PRIORITY_LABELS: Record<ProjectPriority, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administrador',
  PROJECT_MANAGER: 'Project Manager',
  BIM_COORDINATOR: 'Coordinador BIM',
  BIM_MODELER: 'Modelador BIM',
  CLIENT: 'Cliente',
};

const currency = new Intl.NumberFormat('es', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export default function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { accessToken } = useAuth();
  const [project, setProject] = useState<ProjectDto | null>(null);
  const [members, setMembers] = useState<ProjectMemberDto[]>([]);
  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [clients, setClients] = useState<ClientDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [newMemberId, setNewMemberId] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('BIM_MODELER');

  const load = async () => {
    if (!accessToken || !projectId) return;
    try {
      const [p, m, u, c] = await Promise.all([
        getProject(accessToken, projectId),
        listProjectMembers(accessToken, projectId),
        listUsers(accessToken),
        listClients(accessToken),
      ]);
      setProject(p);
      setMembers(m);
      setUsers(u);
      setClients(c);
    } catch {
      setError('No se pudo cargar el proyecto');
    }
  };

  useEffect(() => {
    void load();
  }, [accessToken, projectId]);

  const onStatusChange = async (status: ProjectStatus) => {
    if (!accessToken || !projectId) return;
    try {
      setProject(await updateProject(accessToken, projectId, { status }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el estado');
    }
  };

  const onAddMember = async () => {
    if (!accessToken || !projectId || !newMemberId) return;
    try {
      await addProjectMember(accessToken, projectId, {
        userId: newMemberId,
        role: newMemberRole,
      });
      setNewMemberId('');
      void load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo añadir al miembro');
    }
  };

  const onRemoveMember = async (userId: string) => {
    if (!accessToken || !projectId) return;
    try {
      await removeProjectMember(accessToken, projectId, userId);
      void load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo quitar al miembro');
    }
  };

  if (error) {
    return <p className="text-sm text-red-600">{error}</p>;
  }
  if (!project) {
    return <p className="text-sm text-muted-foreground">Cargando…</p>;
  }

  const clientName = clients.find((c) => c.id === project.clientId)?.name ?? '—';
  const memberIds = new Set(members.map((m) => m.userId));
  const availableUsers = users.filter((u) => !memberIds.has(u.id));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">{project.name}</h1>
          <p className="text-sm text-muted-foreground">Cliente: {clientName}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href={`/projects/${project.id}/tasks`}>Ver tareas</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/projects/${project.id}/documents`}>Documentos</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/projects/${project.id}/bim`}>Modelos BIM</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/projects/${project.id}/rfis`}>RFIs</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/projects/${project.id}/submittals`}>Submittals</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/projects/${project.id}/issues`}>Incidencias</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/projects/${project.id}/clashes`}>Clash Detection</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/projects/${project.id}/timesheets`}>Partes de horas</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Resumen</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Estado</span>
              <Select
                className="w-44"
                value={project.status}
                onChange={(e) => void onStatusChange(e.target.value as ProjectStatus)}
              >
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Prioridad</span>
              <Badge>{PRIORITY_LABELS[project.priority]}</Badge>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Presupuesto</span>
              <span>{project.budget ? currency.format(Number(project.budget)) : '—'}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Presupuesto utilizado</span>
              <span>{currency.format(Number(project.budgetUsed))}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Fecha final</span>
              <span>
                {project.endDate ? new Date(project.endDate).toLocaleDateString('es') : '—'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Equipo</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {members.length === 0 && (
              <p className="text-sm text-muted-foreground">Sin miembros asignados.</p>
            )}
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between text-sm">
                <div>
                  <p>
                    {m.user.firstName} {m.user.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ROLE_LABELS[m.role] ?? m.role}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => void onRemoveMember(m.userId)}>
                  Quitar
                </Button>
              </div>
            ))}

            {availableUsers.length > 0 && (
              <div className="mt-2 flex items-center gap-2 border-t border-border pt-3">
                <Select value={newMemberId} onChange={(e) => setNewMemberId(e.target.value)}>
                  <option value="">Añadir miembro…</option>
                  {availableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.firstName} {u.lastName}
                    </option>
                  ))}
                </Select>
                <Select value={newMemberRole} onChange={(e) => setNewMemberRole(e.target.value)}>
                  {Object.entries(ROLE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
                <Button size="sm" disabled={!newMemberId} onClick={() => void onAddMember()}>
                  Añadir
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
