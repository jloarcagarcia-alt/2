'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import {
  listIssues,
  createIssue,
  updateIssue,
  deleteIssue,
  type IssueDto,
  type IssueStatus,
  type IssuePriority,
} from '@/lib/api-client/issues';
import { listUsers, type UserSummaryDto } from '@/lib/api-client/users';
import { listComments, type CommentDto } from '@/lib/api-client/comments';
import { listAttachments, type AttachmentDto } from '@/lib/api-client/attachments';
import { ApiError } from '@/lib/api-client/http';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CommentsPanel } from '@/components/comments-panel';
import { AttachmentsPanel } from '@/components/attachments-panel';

const STATUS_LABELS: Record<IssueStatus, string> = {
  OPEN: 'Abierta',
  IN_PROGRESS: 'En progreso',
  RESOLVED: 'Resuelta',
  CLOSED: 'Cerrada',
};

const PRIORITY_LABELS: Record<IssuePriority, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};

export default function ProjectIssuesPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { accessToken, user } = useAuth();
  const [issues, setIssues] = useState<IssueDto[]>([]);
  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const canManage =
    user?.role === 'ADMIN' || user?.role === 'PROJECT_MANAGER' || user?.role === 'BIM_COORDINATOR';

  const load = async () => {
    if (!accessToken || !projectId) return;
    setLoading(true);
    try {
      const [i, u] = await Promise.all([
        listIssues(accessToken, projectId),
        listUsers(accessToken),
      ]);
      setIssues(i);
      setUsers(u);
    } catch {
      setError('No se pudieron cargar las incidencias');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [accessToken, projectId]);

  const userName = (id: string | null) => {
    if (!id) return '—';
    const u = users.find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : '—';
  };

  const onDelete = async (id: string) => {
    if (!accessToken) return;
    if (!confirm('¿Eliminar esta incidencia?')) return;
    try {
      await deleteIssue(accessToken, id);
      setIssues((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar la incidencia');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Incidencias</h1>
          <p className="text-sm text-muted-foreground">Problemas registrados en el proyecto</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancelar' : 'Nueva incidencia'}
        </Button>
      </div>

      {showForm && accessToken && projectId && (
        <NewIssueForm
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

      {loading ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : issues.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay incidencias en este proyecto.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {issues.map((issue) => (
            <Card key={issue.id}>
              <CardContent className="flex flex-col gap-2 pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{issue.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {issue.category ?? 'Sin categoría'} · {PRIORITY_LABELS[issue.priority]} ·
                      asignada a {userName(issue.assignedToId)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{STATUS_LABELS[issue.status]}</Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setExpandedId((id) => (id === issue.id ? null : issue.id))}
                    >
                      {expandedId === issue.id ? 'Ocultar' : 'Ver detalle'}
                    </Button>
                    {canManage && (
                      <Button variant="ghost" size="sm" onClick={() => void onDelete(issue.id)}>
                        Eliminar
                      </Button>
                    )}
                  </div>
                </div>
                {expandedId === issue.id && accessToken && (
                  <IssueDetailPanel
                    accessToken={accessToken}
                    issue={issue}
                    users={users}
                    userName={userName}
                    onUpdated={(updated) =>
                      setIssues((prev) => prev.map((i) => (i.id === updated.id ? updated : i)))
                    }
                  />
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function NewIssueForm({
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
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState<IssuePriority>('MEDIUM');
  const [assignedToId, setAssignedToId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await createIssue(accessToken, projectId, {
        title,
        description: description || undefined,
        category: category || undefined,
        priority,
        assignedToId: assignedToId || undefined,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear la incidencia');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Nueva incidencia</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <Label htmlFor="title">Título</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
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
            <Label htmlFor="category">Categoría</Label>
            <Input
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Seguridad, calidad…"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="priority">Prioridad</Label>
            <Select
              id="priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as IssuePriority)}
            >
              {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="assignedToId">Asignar a</Label>
            <Select
              id="assignedToId"
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
            >
              <option value="">Sin asignar</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName}
                </option>
              ))}
            </Select>
          </div>

          {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
          <div className="sm:col-span-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Creando…' : 'Crear incidencia'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function IssueDetailPanel({
  accessToken,
  issue,
  users,
  userName,
  onUpdated,
}: {
  accessToken: string;
  issue: IssueDto;
  users: UserSummaryDto[];
  userName: (id: string | null) => string;
  onUpdated: (issue: IssueDto) => void;
}) {
  const { user } = useAuth();
  const [comments, setComments] = useState<CommentDto[]>([]);
  const [attachments, setAttachments] = useState<AttachmentDto[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      listComments(accessToken, 'ISSUE', issue.id),
      listAttachments(accessToken, 'ISSUE', issue.id),
    ]).then(([c, a]) => {
      setComments(c);
      setAttachments(a);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issue.id]);

  const onStatusChange = async (status: IssueStatus) => {
    setError(null);
    try {
      onUpdated(await updateIssue(accessToken, issue.id, { status }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el estado');
    }
  };

  const onAssigneeChange = async (assignedToId: string) => {
    setError(null);
    try {
      onUpdated(await updateIssue(accessToken, issue.id, { assignedToId: assignedToId || null }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el responsable');
    }
  };

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-3">
      {issue.description && (
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Descripción</p>
          <p className="text-sm">{issue.description}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Estado</span>
          <Select
            className="w-40"
            value={issue.status}
            onChange={(e) => void onStatusChange(e.target.value as IssueStatus)}
          >
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Responsable</span>
          <Select
            className="w-40"
            value={issue.assignedToId ?? ''}
            onChange={(e) => void onAssigneeChange(e.target.value)}
          >
            <option value="">Sin asignar</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.firstName} {u.lastName}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Comentarios</p>
          <CommentsPanel
            accessToken={accessToken}
            currentUser={user}
            entityType="ISSUE"
            entityId={issue.id}
            comments={comments}
            userName={userName}
            onChange={setComments}
          />
        </div>
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Adjuntos</p>
          <AttachmentsPanel
            accessToken={accessToken}
            entityType="ISSUE"
            entityId={issue.id}
            attachments={attachments}
            onChange={setAttachments}
          />
        </div>
      </div>
    </div>
  );
}
