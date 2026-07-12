'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import {
  listTimesheetsByProject,
  createTimesheet,
  approveTimesheet,
  rejectTimesheet,
  deleteTimesheet,
  type TimesheetDto,
} from '@/lib/api-client/timesheets';
import { listTasksByProject, type TaskDto } from '@/lib/api-client/tasks';
import { listUsers, type UserSummaryDto } from '@/lib/api-client/users';
import { ApiError } from '@/lib/api-client/http';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  APPROVED: 'Aprobado',
  REJECTED: 'Rechazado',
};

export default function ProjectTimesheetsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { accessToken, user } = useAuth();
  const [timesheets, setTimesheets] = useState<TimesheetDto[]>([]);
  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');

  const canManage =
    user?.role === 'ADMIN' || user?.role === 'PROJECT_MANAGER' || user?.role === 'BIM_COORDINATOR';

  const load = async () => {
    if (!accessToken || !projectId) return;
    setLoading(true);
    try {
      const [t, tk, u] = await Promise.all([
        listTimesheetsByProject(accessToken, projectId),
        listTasksByProject(accessToken, projectId),
        listUsers(accessToken),
      ]);
      setTimesheets(t);
      setTasks(tk);
      setUsers(u);
    } catch {
      setError('No se pudieron cargar los partes de horas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [accessToken, projectId]);

  const userName = (id: string) => {
    const u = users.find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : '—';
  };

  const taskTitle = (id: string | null) => {
    if (!id) return '—';
    return tasks.find((t) => t.id === id)?.title ?? '—';
  };

  const onApprove = async (id: string) => {
    if (!accessToken) return;
    setError(null);
    try {
      const updated = await approveTimesheet(accessToken, id);
      setTimesheets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo aprobar el parte');
    }
  };

  const onReject = async (id: string) => {
    if (!accessToken) return;
    setError(null);
    try {
      const updated = await rejectTimesheet(accessToken, id, rejectNotes.trim() || undefined);
      setTimesheets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setRejectingId(null);
      setRejectNotes('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo rechazar el parte');
    }
  };

  const onDelete = async (id: string) => {
    if (!accessToken) return;
    if (!confirm('¿Eliminar este parte de horas?')) return;
    try {
      await deleteTimesheet(accessToken, id);
      setTimesheets((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el parte');
    }
  };

  const totalHours = timesheets
    .filter((t) => t.status === 'APPROVED')
    .reduce((sum, t) => sum + Number(t.hours), 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Partes de horas</h1>
          <p className="text-sm text-muted-foreground">
            {totalHours.toFixed(2)} h aprobadas en este proyecto
          </p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancelar' : 'Registrar horas'}
        </Button>
      </div>

      {showForm && accessToken && projectId && (
        <NewTimesheetForm
          accessToken={accessToken}
          projectId={projectId}
          tasks={tasks}
          onCreated={() => {
            setShowForm(false);
            void load();
          }}
        />
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : timesheets.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Todavía no hay partes de horas registrados en este proyecto.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {timesheets.map((ts) => {
            const isOwn = ts.userId === user?.id;
            return (
              <Card key={ts.id}>
                <CardContent className="flex flex-col gap-2 pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">
                        {userName(ts.userId)} ·{' '}
                        {new Date(ts.date).toLocaleDateString('es', { timeZone: 'UTC' })} ·{' '}
                        {Number(ts.hours)} h
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Tarea: {taskTitle(ts.taskId)}
                        {ts.activityDescription ? ` · ${ts.activityDescription}` : ''}
                      </p>
                      {ts.reviewNotes && (
                        <p className="text-xs text-muted-foreground">Nota: {ts.reviewNotes}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          ts.status === 'APPROVED'
                            ? 'success'
                            : ts.status === 'REJECTED'
                              ? 'danger'
                              : 'default'
                        }
                      >
                        {STATUS_LABELS[ts.status]}
                      </Badge>
                      {canManage && ts.status === 'PENDING' && !isOwn && (
                        <>
                          <Button size="sm" onClick={() => void onApprove(ts.id)}>
                            Aprobar
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setRejectingId(ts.id);
                              setRejectNotes('');
                            }}
                          >
                            Rechazar
                          </Button>
                        </>
                      )}
                      {(isOwn && ts.status === 'PENDING') || (canManage && !isOwn) ? (
                        <Button variant="ghost" size="sm" onClick={() => void onDelete(ts.id)}>
                          Eliminar
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  {rejectingId === ts.id && (
                    <div className="flex flex-col gap-2 border-t border-border pt-3">
                      <Label htmlFor={`reject-notes-${ts.id}`}>Motivo del rechazo (opcional)</Label>
                      <Textarea
                        id={`reject-notes-${ts.id}`}
                        value={rejectNotes}
                        onChange={(e) => setRejectNotes(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => void onReject(ts.id)}>
                          Confirmar rechazo
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setRejectingId(null)}>
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function NewTimesheetForm({
  accessToken,
  projectId,
  tasks,
  onCreated,
}: {
  accessToken: string;
  projectId: string;
  tasks: TaskDto[];
  onCreated: () => void;
}) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [hours, setHours] = useState('');
  const [taskId, setTaskId] = useState('');
  const [activityDescription, setActivityDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await createTimesheet(accessToken, projectId, {
        date,
        hours: Number(hours),
        activityDescription: activityDescription || undefined,
        taskId: taskId || undefined,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar el parte de horas');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Registrar horas</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="date">Fecha</Label>
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="hours">Horas</Label>
            <Input
              id="hours"
              type="number"
              step="0.25"
              min="0.25"
              max="24"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="taskId">Tarea (opcional)</Label>
            <Select id="taskId" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
              <option value="">Sin tarea asociada</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <Label htmlFor="activityDescription">Descripción</Label>
            <Textarea
              id="activityDescription"
              value={activityDescription}
              onChange={(e) => setActivityDescription(e.target.value)}
            />
          </div>

          {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
          <div className="sm:col-span-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Guardando…' : 'Registrar horas'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
