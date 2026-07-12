'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import {
  getTask,
  updateTask,
  deleteTask,
  listChecklistItems,
  addChecklistItem,
  updateChecklistItem,
  removeChecklistItem,
  listTaskDependencies,
  addTaskDependency,
  removeTaskDependency,
  getTaskHistory,
  listTasksByProject,
  type TaskDto,
  type TaskStatus,
  type TaskPriority,
  type UpdateTaskInput,
  type ChecklistItemDto,
  type TaskDependencyDto,
  type TaskDependencyType,
  type TaskHistoryDto,
} from '@/lib/api-client/tasks';
import { listUsers, type UserSummaryDto } from '@/lib/api-client/users';
import { listComments, type CommentDto } from '@/lib/api-client/comments';
import { listAttachments, type AttachmentDto } from '@/lib/api-client/attachments';
import { ApiError } from '@/lib/api-client/http';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { CommentsPanel } from '@/components/comments-panel';
import { AttachmentsPanel } from '@/components/attachments-panel';

const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'Por hacer',
  IN_PROGRESS: 'En progreso',
  IN_REVIEW: 'En revisión',
  DONE: 'Hecho',
};
const PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};
const DEPENDENCY_TYPE_LABELS: Record<TaskDependencyType, string> = {
  FINISH_TO_START: 'Fin → Inicio',
  START_TO_START: 'Inicio → Inicio',
  FINISH_TO_FINISH: 'Fin → Fin',
  START_TO_FINISH: 'Inicio → Fin',
};
const HISTORY_LABELS: Record<string, string> = {
  CREATED: 'creó la tarea',
  UPDATED: 'actualizó la tarea',
  STATUS_CHANGED: 'cambió el estado',
  ASSIGNED: 'cambió el responsable',
};

export default function TaskDetailPage() {
  const { projectId, taskId } = useParams<{ projectId: string; taskId: string }>();
  const { accessToken, user } = useAuth();
  const [task, setTask] = useState<TaskDto | null>(null);
  const [projectTasks, setProjectTasks] = useState<TaskDto[]>([]);
  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItemDto[]>([]);
  const [dependencies, setDependencies] = useState<TaskDependencyDto[]>([]);
  const [history, setHistory] = useState<TaskHistoryDto[]>([]);
  const [comments, setComments] = useState<CommentDto[]>([]);
  const [attachments, setAttachments] = useState<AttachmentDto[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!accessToken || !taskId || !projectId) return;
    try {
      const [t, pt, u, c, d, h, cm, at] = await Promise.all([
        getTask(accessToken, taskId),
        listTasksByProject(accessToken, projectId),
        listUsers(accessToken),
        listChecklistItems(accessToken, taskId),
        listTaskDependencies(accessToken, taskId),
        getTaskHistory(accessToken, taskId),
        listComments(accessToken, 'TASK', taskId),
        listAttachments(accessToken, 'TASK', taskId),
      ]);
      setTask(t);
      setProjectTasks(pt);
      setUsers(u);
      setChecklist(c);
      setComments(cm);
      setAttachments(at);
      setDependencies(d);
      setHistory(h);
    } catch {
      setError('No se pudo cargar la tarea');
    }
  };

  useEffect(() => {
    void load();
  }, [accessToken, projectId, taskId]);

  const userName = (id: string | null) => {
    if (!id) return 'Sin asignar';
    const u = users.find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : 'Sin asignar';
  };

  const patchTask = async (data: UpdateTaskInput) => {
    if (!accessToken || !taskId) return;
    try {
      const updated = await updateTask(accessToken, taskId, data);
      setTask(updated);
      const h = await getTaskHistory(accessToken, taskId);
      setHistory(h);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar la tarea');
    }
  };

  const onDelete = async () => {
    if (!accessToken || !taskId || !projectId) return;
    if (!confirm('¿Eliminar esta tarea? Esta acción no se puede deshacer.')) return;
    await deleteTask(accessToken, taskId);
    window.location.href = `/projects/${projectId}/tasks`;
  };

  if (error) {
    return <p className="text-sm text-red-600">{error}</p>;
  }
  if (!task) {
    return <p className="text-sm text-muted-foreground">Cargando…</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href={`/projects/${projectId}/tasks`}
            className="text-sm text-muted-foreground hover:underline"
          >
            ← Volver a tareas
          </Link>
          <h1 className="text-xl font-semibold">{task.title}</h1>
        </div>
        <Button variant="outline" onClick={() => void onDelete()}>
          Eliminar tarea
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Detalles</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div>
              <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">
                Descripción
              </p>
              <TaskDescriptionEditor
                task={task}
                onSave={(description) => void patchTask({ description })}
              />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Estado</span>
              <Select
                className="w-40"
                value={task.status}
                onChange={(e) => void patchTask({ status: e.target.value as TaskStatus })}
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
              <Select
                className="w-40"
                value={task.priority}
                onChange={(e) => void patchTask({ priority: e.target.value as TaskPriority })}
              >
                {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Responsable</span>
              <Select
                className="w-40"
                value={task.assigneeId ?? ''}
                onChange={(e) => void patchTask({ assigneeId: e.target.value || null })}
              >
                <option value="">Sin asignar</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.firstName} {u.lastName}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Fecha de inicio</span>
              <Input
                className="w-40"
                type="date"
                value={task.startDate?.slice(0, 10) ?? ''}
                onChange={(e) => void patchTask({ startDate: e.target.value || null })}
              />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Fecha límite</span>
              <Input
                className="w-40"
                type="date"
                value={task.dueDate?.slice(0, 10) ?? ''}
                onChange={(e) => void patchTask({ dueDate: e.target.value || null })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Checklist</CardTitle>
          </CardHeader>
          <CardContent>
            <ChecklistPanel
              accessToken={accessToken}
              taskId={task.id}
              items={checklist}
              onChange={setChecklist}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dependencias</CardTitle>
          </CardHeader>
          <CardContent>
            <DependenciesPanel
              accessToken={accessToken}
              taskId={task.id}
              dependencies={dependencies}
              projectTasks={projectTasks}
              onChange={() => void load()}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Historial</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {history.length === 0 && (
              <p className="text-sm text-muted-foreground">Sin actividad todavía.</p>
            )}
            {history.map((h) => (
              <div key={h.id} className="text-sm">
                <span className="font-medium">{userName(h.userId)}</span>{' '}
                <span className="text-muted-foreground">
                  {HISTORY_LABELS[h.action] ?? h.action}
                </span>
                {h.fieldChanged && (
                  <span className="text-muted-foreground">
                    {' '}
                    ({h.oldValue ?? '—'} → {h.newValue ?? '—'})
                  </span>
                )}
                <p className="text-xs text-muted-foreground">
                  {new Date(h.createdAt).toLocaleString('es')}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Comentarios</CardTitle>
          </CardHeader>
          <CardContent>
            <CommentsPanel
              accessToken={accessToken}
              currentUser={user}
              entityType="TASK"
              entityId={task.id}
              comments={comments}
              userName={userName}
              onChange={setComments}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Adjuntos</CardTitle>
          </CardHeader>
          <CardContent>
            <AttachmentsPanel
              accessToken={accessToken}
              entityType="TASK"
              entityId={task.id}
              attachments={attachments}
              onChange={setAttachments}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function TaskDescriptionEditor({
  task,
  onSave,
}: {
  task: TaskDto;
  onSave: (value: string) => void;
}) {
  const [value, setValue] = useState(task.description ?? '');

  useEffect(() => {
    setValue(task.description ?? '');
  }, [task.id, task.description]);

  return (
    <Textarea
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => {
        if (value !== (task.description ?? '')) onSave(value);
      }}
      placeholder="Sin descripción"
    />
  );
}

function ChecklistPanel({
  accessToken,
  taskId,
  items,
  onChange,
}: {
  accessToken: string | null;
  taskId: string;
  items: ChecklistItemDto[];
  onChange: (items: ChecklistItemDto[]) => void;
}) {
  const [newTitle, setNewTitle] = useState('');

  const toggle = async (item: ChecklistItemDto) => {
    if (!accessToken) return;
    const updated = await updateChecklistItem(accessToken, taskId, item.id, {
      isDone: !item.isDone,
    });
    onChange(items.map((i) => (i.id === item.id ? updated : i)));
  };

  const remove = async (item: ChecklistItemDto) => {
    if (!accessToken) return;
    await removeChecklistItem(accessToken, taskId, item.id);
    onChange(items.filter((i) => i.id !== item.id));
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !newTitle.trim()) return;
    const item = await addChecklistItem(accessToken, taskId, newTitle.trim());
    onChange([...items, item]);
    setNewTitle('');
  };

  const doneCount = items.filter((i) => i.isDone).length;

  return (
    <div className="flex flex-col gap-2">
      {items.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {doneCount}/{items.length} completados
        </p>
      )}
      {items.map((item) => (
        <label key={item.id} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={item.isDone}
            onChange={() => void toggle(item)}
            className="h-4 w-4 rounded border-border"
          />
          <span className={cn('flex-1', item.isDone && 'text-muted-foreground line-through')}>
            {item.title}
          </span>
          <button
            type="button"
            onClick={() => void remove(item)}
            className="text-xs text-muted-foreground hover:text-red-600"
          >
            Quitar
          </button>
        </label>
      ))}
      <form onSubmit={add} className="flex gap-2 pt-2">
        <Input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Nuevo elemento…"
        />
        <Button type="submit" size="sm">
          Añadir
        </Button>
      </form>
    </div>
  );
}

function DependenciesPanel({
  accessToken,
  taskId,
  dependencies,
  projectTasks,
  onChange,
}: {
  accessToken: string | null;
  taskId: string;
  dependencies: TaskDependencyDto[];
  projectTasks: TaskDto[];
  onChange: () => void;
}) {
  const [dependsOnTaskId, setDependsOnTaskId] = useState('');
  const [type, setType] = useState<TaskDependencyType>('FINISH_TO_START');
  const [error, setError] = useState<string | null>(null);

  const taskTitle = (id: string) => projectTasks.find((t) => t.id === id)?.title ?? id;

  const dependsOn = dependencies.filter((d) => d.taskId === taskId);
  const dependedBy = dependencies.filter((d) => d.dependsOnTaskId === taskId);

  const availableTasks = projectTasks.filter(
    (t) => t.id !== taskId && !dependsOn.some((d) => d.dependsOnTaskId === t.id),
  );

  const add = async () => {
    if (!accessToken || !dependsOnTaskId) return;
    setError(null);
    try {
      await addTaskDependency(accessToken, taskId, { dependsOnTaskId, type });
      setDependsOnTaskId('');
      onChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear la dependencia');
    }
  };

  const remove = async (dependencyId: string) => {
    if (!accessToken) return;
    await removeTaskDependency(accessToken, taskId, dependencyId);
    onChange();
  };

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div>
        <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Depende de</p>
        {dependsOn.length === 0 && <p className="text-muted-foreground">Ninguna</p>}
        {dependsOn.map((d) => (
          <div key={d.id} className="flex items-center justify-between">
            <span>
              {taskTitle(d.dependsOnTaskId)}{' '}
              <span className="text-xs text-muted-foreground">
                ({DEPENDENCY_TYPE_LABELS[d.type]})
              </span>
            </span>
            <button
              type="button"
              onClick={() => void remove(d.id)}
              className="text-xs text-muted-foreground hover:text-red-600"
            >
              Quitar
            </button>
          </div>
        ))}
      </div>
      <div>
        <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Bloquea a</p>
        {dependedBy.length === 0 && <p className="text-muted-foreground">Ninguna</p>}
        {dependedBy.map((d) => (
          <div key={d.id} className="flex items-center justify-between">
            <span>{taskTitle(d.taskId)}</span>
          </div>
        ))}
      </div>

      {error && <p className="text-red-600">{error}</p>}

      {availableTasks.length > 0 && (
        <div className="flex items-center gap-2 border-t border-border pt-2">
          <Select value={dependsOnTaskId} onChange={(e) => setDependsOnTaskId(e.target.value)}>
            <option value="">Depende de…</option>
            {availableTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </Select>
          <Select value={type} onChange={(e) => setType(e.target.value as TaskDependencyType)}>
            {Object.entries(DEPENDENCY_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Button size="sm" disabled={!dependsOnTaskId} onClick={() => void add()}>
            Añadir
          </Button>
        </div>
      )}
    </div>
  );
}
