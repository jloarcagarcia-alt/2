'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import {
  listTasksByProject,
  createTask,
  updateTask,
  type TaskDto,
  type TaskStatus,
  type TaskPriority,
} from '@/lib/api-client/tasks';
import { listUsers, type UserSummaryDto } from '@/lib/api-client/users';
import { ApiError } from '@/lib/api-client/http';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'Por hacer',
  IN_PROGRESS: 'En progreso',
  IN_REVIEW: 'En revisión',
  DONE: 'Hecho',
};
const STATUS_ORDER: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};

const VIEWS = ['list', 'kanban', 'calendar', 'gantt'] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = {
  list: 'Lista',
  kanban: 'Kanban',
  calendar: 'Calendario',
  gantt: 'Gantt',
};

export default function ProjectTasksPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { accessToken } = useAuth();
  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>('list');
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    if (!accessToken || !projectId) return;
    setLoading(true);
    try {
      const [t, u] = await Promise.all([
        listTasksByProject(accessToken, projectId),
        listUsers(accessToken),
      ]);
      setTasks(t);
      setUsers(u);
    } catch {
      setError('No se pudieron cargar las tareas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [accessToken, projectId]);

  const userName = (id: string | null) => {
    if (!id) return 'Sin asignar';
    const u = users.find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : 'Sin asignar';
  };

  const onMoveTask = async (taskId: string, status: TaskStatus) => {
    if (!accessToken) return;
    const previous = tasks;
    // Actualización optimista: el drag&drop se siente inmediato, se revierte si falla.
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    try {
      await updateTask(accessToken, taskId, { status });
    } catch {
      setTasks(previous);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Tareas</h1>
          <p className="text-sm text-muted-foreground">
            Lista, kanban, calendario y gantt sobre el mismo conjunto de tareas
          </p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancelar' : 'Nueva tarea'}
        </Button>
      </div>

      {showForm && accessToken && projectId && (
        <NewTaskForm
          accessToken={accessToken}
          projectId={projectId}
          users={users}
          onCreated={() => {
            setShowForm(false);
            void load();
          }}
        />
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-1 border-b border-border">
        {VIEWS.map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={cn(
              'rounded-t-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground',
              view === v && 'border-b-2 border-primary text-foreground',
            )}
          >
            {VIEW_LABELS[v]}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : tasks.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay tareas en este proyecto.</p>
      ) : (
        <>
          {view === 'list' && <ListView tasks={tasks} userName={userName} />}
          {view === 'kanban' && (
            <KanbanView tasks={tasks} userName={userName} onMove={onMoveTask} />
          )}
          {view === 'calendar' && <CalendarView tasks={tasks} />}
          {view === 'gantt' && <GanttView tasks={tasks} />}
        </>
      )}
    </div>
  );
}

function ListView({
  tasks,
  userName,
}: {
  tasks: TaskDto[];
  userName: (id: string | null) => string;
}) {
  return (
    <Card>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="px-4 py-2 font-medium">Título</th>
              <th className="px-4 py-2 font-medium">Responsable</th>
              <th className="px-4 py-2 font-medium">Estado</th>
              <th className="px-4 py-2 font-medium">Prioridad</th>
              <th className="px-4 py-2 font-medium">Fecha límite</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t.id} className="border-b border-border last:border-0 hover:bg-muted">
                <td className="px-4 py-2">
                  <Link
                    href={`/projects/${t.projectId}/tasks/${t.id}`}
                    className="hover:underline"
                  >
                    {t.title}
                  </Link>
                </td>
                <td className="px-4 py-2 text-muted-foreground">{userName(t.assigneeId)}</td>
                <td className="px-4 py-2">
                  <Badge>{STATUS_LABELS[t.status]}</Badge>
                </td>
                <td className="px-4 py-2 text-muted-foreground">
                  {PRIORITY_LABELS[t.priority]}
                </td>
                <td className="px-4 py-2 text-muted-foreground">
                  {t.dueDate ? new Date(t.dueDate).toLocaleDateString('es') : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function KanbanView({
  tasks,
  userName,
  onMove,
}: {
  tasks: TaskDto[];
  userName: (id: string | null) => string;
  onMove: (taskId: string, status: TaskStatus) => void;
}) {
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);

  const grouped = STATUS_ORDER.map((status) => ({
    status,
    items: tasks.filter((t) => t.status === status),
  }));

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {grouped.map(({ status, items }) => (
        <div
          key={status}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverStatus(status);
          }}
          onDragLeave={() => setDragOverStatus((s) => (s === status ? null : s))}
          onDrop={(e) => {
            e.preventDefault();
            const taskId = e.dataTransfer.getData('text/plain');
            if (taskId) onMove(taskId, status);
            setDragOverStatus(null);
          }}
          className={cn(
            'flex min-h-[200px] flex-col gap-2 rounded-md border border-border p-2',
            dragOverStatus === status && 'border-primary bg-muted',
          )}
        >
          <p className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {STATUS_LABELS[status]} · {items.length}
          </p>
          {items.map((t) => (
            <Link
              key={t.id}
              href={`/projects/${t.projectId}/tasks/${t.id}`}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
              className="cursor-grab rounded-md border border-border bg-card p-2 text-sm shadow-sm hover:border-primary active:cursor-grabbing"
            >
              <p className="font-medium">{t.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{userName(t.assigneeId)}</p>
            </Link>
          ))}
        </div>
      ))}
    </div>
  );
}

function CalendarView({ tasks }: { tasks: TaskDto[] }) {
  const [monthOffset, setMonthOffset] = useState(0);

  const base = new Date();
  const viewDate = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const firstDay = new Date(year, month, 1);
  const startWeekday = (firstDay.getDay() + 6) % 7; // lunes = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: Array<{ day: number | null }> = [];
  for (let i = 0; i < startWeekday; i++) cells.push({ day: null });
  for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d });

  const tasksByDay = new Map<number, TaskDto[]>();
  for (const t of tasks) {
    if (!t.dueDate) continue;
    const due = new Date(t.dueDate);
    if (due.getFullYear() === year && due.getMonth() === month) {
      const list = tasksByDay.get(due.getDate()) ?? [];
      list.push(t);
      tasksByDay.set(due.getDate(), list);
    }
  }

  const monthLabel = viewDate.toLocaleDateString('es', { month: 'long', year: 'numeric' });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base capitalize">{monthLabel}</CardTitle>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" onClick={() => setMonthOffset((o) => o - 1)}>
            ←
          </Button>
          <Button variant="outline" size="sm" onClick={() => setMonthOffset((o) => o + 1)}>
            →
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
          {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((c, i) => (
            <div
              key={i}
              className={cn(
                'min-h-[70px] rounded-md border border-border p-1 text-xs',
                !c.day && 'border-transparent',
              )}
            >
              {c.day && (
                <>
                  <p className="text-muted-foreground">{c.day}</p>
                  <div className="mt-1 flex flex-col gap-0.5">
                    {(tasksByDay.get(c.day) ?? []).slice(0, 3).map((t) => (
                      <Link
                        key={t.id}
                        href={`/projects/${t.projectId}/tasks/${t.id}`}
                        className="truncate rounded bg-muted px-1 py-0.5 hover:underline"
                      >
                        {t.title}
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

function GanttView({ tasks }: { tasks: TaskDto[] }) {
  const tasksWithDates = tasks.map((t) => {
    const start = t.startDate ? new Date(t.startDate) : new Date(t.createdAt);
    const rawEnd = t.dueDate ? new Date(t.dueDate) : start;
    return { task: t, start, end: rawEnd < start ? start : rawEnd };
  });

  if (tasksWithDates.length === 0) {
    return <p className="text-sm text-muted-foreground">No hay tareas para mostrar.</p>;
  }

  const rangeStart = new Date(Math.min(...tasksWithDates.map((t) => t.start.getTime())));
  rangeStart.setDate(rangeStart.getDate() - 1);
  const rangeEnd = new Date(Math.max(...tasksWithDates.map((t) => t.end.getTime())));
  rangeEnd.setDate(rangeEnd.getDate() + 1);

  const totalDays = Math.max(1, Math.round((rangeEnd.getTime() - rangeStart.getTime()) / DAY_MS));
  const dayWidth = totalDays > 60 ? 16 : totalDays > 30 ? 24 : 32;
  const dayOffset = (date: Date) => Math.round((date.getTime() - rangeStart.getTime()) / DAY_MS);

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex gap-3">
          <div className="flex flex-shrink-0 flex-col gap-1.5" style={{ width: 160 }}>
            {tasksWithDates.map(({ task }) => (
              <Link
                key={task.id}
                href={`/projects/${task.projectId}/tasks/${task.id}`}
                className="flex h-5 items-center truncate text-sm hover:underline"
              >
                {task.title}
              </Link>
            ))}
          </div>
          <div className="overflow-x-auto">
            <div
              className="relative flex flex-col gap-1.5"
              style={{ width: totalDays * dayWidth }}
            >
              {tasksWithDates.map(({ task, start, end }) => {
                const left = dayOffset(start) * dayWidth;
                const width = Math.max(1, dayOffset(end) - dayOffset(start) + 1) * dayWidth;
                return (
                  <div key={task.id} className="relative h-5">
                    <div
                      className={cn(
                        'absolute h-5 rounded',
                        task.status === 'DONE' ? 'bg-emerald-500' : 'bg-primary',
                      )}
                      style={{ left, width }}
                      title={`${start.toLocaleDateString('es')} → ${end.toLocaleDateString('es')}`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function NewTaskForm({
  accessToken,
  projectId,
  users,
  onCreated,
}: {
  accessToken: string;
  projectId: string;
  users: UserSummaryDto[];
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await createTask(accessToken, projectId, {
        title,
        description: description || undefined,
        assigneeId: assigneeId || undefined,
        priority,
        dueDate: dueDate || undefined,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear la tarea');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Nueva tarea</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="title">Título</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="dueDate">Fecha límite</Label>
            <Input
              id="dueDate"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <Label htmlFor="description">Descripción</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="assigneeId">Responsable</Label>
            <Select
              id="assigneeId"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
            >
              <option value="">Sin asignar</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="priority">Prioridad</Label>
            <Select
              id="priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
            >
              {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>

          {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
          <div className="sm:col-span-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Guardando…' : 'Guardar tarea'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
