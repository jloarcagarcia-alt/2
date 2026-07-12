'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import {
  listRfis,
  createRfi,
  answerRfi,
  closeRfi,
  deleteRfi,
  type RfiDto,
  type RfiPriority,
} from '@/lib/api-client/rfis';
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

const PRIORITY_LABELS: Record<RfiPriority, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};

const STATUS_LABELS: Record<string, string> = {
  OPEN: 'Abierta',
  ANSWERED: 'Respondida',
  CLOSED: 'Cerrada',
};

export default function ProjectRfisPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { accessToken, user } = useAuth();
  const [rfis, setRfis] = useState<RfiDto[]>([]);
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
      const [r, u] = await Promise.all([listRfis(accessToken, projectId), listUsers(accessToken)]);
      setRfis(r);
      setUsers(u);
    } catch {
      setError('No se pudieron cargar las RFIs');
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
    if (!confirm('¿Eliminar esta RFI?')) return;
    try {
      await deleteRfi(accessToken, id);
      setRfis((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar la RFI');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">RFIs</h1>
          <p className="text-sm text-muted-foreground">Solicitudes de información del proyecto</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancelar' : 'Nueva RFI'}
        </Button>
      </div>

      {showForm && accessToken && projectId && (
        <NewRfiForm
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
      ) : rfis.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay RFIs en este proyecto.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {rfis.map((rfi) => (
            <Card key={rfi.id}>
              <CardContent className="flex flex-col gap-2 pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">
                      RFI-{String(rfi.number).padStart(3, '0')} — {rfi.subject}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {PRIORITY_LABELS[rfi.priority]} · asignada a {userName(rfi.assignedToId)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{STATUS_LABELS[rfi.status]}</Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setExpandedId((id) => (id === rfi.id ? null : rfi.id))}
                    >
                      {expandedId === rfi.id ? 'Ocultar' : 'Ver detalle'}
                    </Button>
                    {canManage && (
                      <Button variant="ghost" size="sm" onClick={() => void onDelete(rfi.id)}>
                        Eliminar
                      </Button>
                    )}
                  </div>
                </div>
                {expandedId === rfi.id && accessToken && (
                  <RfiDetailPanel
                    accessToken={accessToken}
                    rfi={rfi}
                    canManage={canManage}
                    userName={userName}
                    onUpdated={(updated) =>
                      setRfis((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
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

function NewRfiForm({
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
  const [subject, setSubject] = useState('');
  const [question, setQuestion] = useState('');
  const [priority, setPriority] = useState<RfiPriority>('MEDIUM');
  const [assignedToId, setAssignedToId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await createRfi(accessToken, projectId, {
        subject,
        question,
        priority,
        assignedToId: assignedToId || undefined,
        dueDate: dueDate || undefined,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear la RFI');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Nueva RFI</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <Label htmlFor="subject">Asunto</Label>
            <Input id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <Label htmlFor="question">Pregunta</Label>
            <Textarea
              id="question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="priority">Prioridad</Label>
            <Select
              id="priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as RfiPriority)}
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="dueDate">Fecha límite</Label>
            <Input
              id="dueDate"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
          <div className="sm:col-span-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Creando…' : 'Crear RFI'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function RfiDetailPanel({
  accessToken,
  rfi,
  canManage,
  userName,
  onUpdated,
}: {
  accessToken: string;
  rfi: RfiDto;
  canManage: boolean;
  userName: (id: string | null) => string;
  onUpdated: (rfi: RfiDto) => void;
}) {
  const { user } = useAuth();
  const [comments, setComments] = useState<CommentDto[]>([]);
  const [attachments, setAttachments] = useState<AttachmentDto[]>([]);
  const [answer, setAnswer] = useState(rfi.answer ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      listComments(accessToken, 'RFI', rfi.id),
      listAttachments(accessToken, 'RFI', rfi.id),
    ]).then(([c, a]) => {
      setComments(c);
      setAttachments(a);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rfi.id]);

  const onAnswer = async () => {
    if (!answer.trim()) return;
    setError(null);
    setSubmitting(true);
    try {
      onUpdated(await answerRfi(accessToken, rfi.id, answer.trim()));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo responder la RFI');
    } finally {
      setSubmitting(false);
    }
  };

  const onClose = async () => {
    setError(null);
    try {
      onUpdated(await closeRfi(accessToken, rfi.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cerrar la RFI');
    }
  };

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-3">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Pregunta</p>
        <p className="text-sm">{rfi.question}</p>
      </div>

      {rfi.answer && (
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Respuesta</p>
          <p className="text-sm">{rfi.answer}</p>
        </div>
      )}

      {canManage && rfi.status !== 'CLOSED' && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`answer-${rfi.id}`}>
            {rfi.status === 'OPEN' ? 'Responder' : 'Actualizar respuesta'}
          </Label>
          <Textarea
            id={`answer-${rfi.id}`}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
          />
          <div className="flex gap-2">
            <Button size="sm" disabled={submitting || !answer.trim()} onClick={() => void onAnswer()}>
              {submitting ? 'Guardando…' : 'Guardar respuesta'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void onClose()}>
              Cerrar RFI
            </Button>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Comentarios</p>
          <CommentsPanel
            accessToken={accessToken}
            currentUser={user}
            entityType="RFI"
            entityId={rfi.id}
            comments={comments}
            userName={userName}
            onChange={setComments}
          />
        </div>
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Adjuntos</p>
          <AttachmentsPanel
            accessToken={accessToken}
            entityType="RFI"
            entityId={rfi.id}
            attachments={attachments}
            onChange={setAttachments}
          />
        </div>
      </div>
    </div>
  );
}
