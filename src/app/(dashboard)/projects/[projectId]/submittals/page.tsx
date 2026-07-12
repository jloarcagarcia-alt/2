'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import {
  listSubmittals,
  createSubmittal,
  reviewSubmittal,
  deleteSubmittal,
  type SubmittalDto,
  type SubmittalStatus,
} from '@/lib/api-client/submittals';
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

const STATUS_LABELS: Record<SubmittalStatus, string> = {
  SUBMITTED: 'Enviado',
  IN_REVIEW: 'En revisión',
  APPROVED: 'Aprobado',
  APPROVED_AS_NOTED: 'Aprobado con notas',
  REVISE_AND_RESUBMIT: 'Revisar y reenviar',
  REJECTED: 'Rechazado',
};

export default function ProjectSubmittalsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { accessToken, user } = useAuth();
  const [submittals, setSubmittals] = useState<SubmittalDto[]>([]);
  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const canReview =
    user?.role === 'ADMIN' || user?.role === 'PROJECT_MANAGER' || user?.role === 'BIM_COORDINATOR';

  const load = async () => {
    if (!accessToken || !projectId) return;
    setLoading(true);
    try {
      const [s, u] = await Promise.all([
        listSubmittals(accessToken, projectId),
        listUsers(accessToken),
      ]);
      setSubmittals(s);
      setUsers(u);
    } catch {
      setError('No se pudieron cargar los submittals');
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
    if (!confirm('¿Eliminar este submittal?')) return;
    try {
      await deleteSubmittal(accessToken, id);
      setSubmittals((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el submittal');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Submittals</h1>
          <p className="text-sm text-muted-foreground">Envíos para revisión y aprobación</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancelar' : 'Nuevo submittal'}
        </Button>
      </div>

      {showForm && accessToken && projectId && (
        <NewSubmittalForm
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
      ) : submittals.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay submittals en este proyecto.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {submittals.map((s) => (
            <Card key={s.id}>
              <CardContent className="flex flex-col gap-2 pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">
                      SUB-{String(s.number).padStart(3, '0')} — {s.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {s.specSection ?? 'Sin sección de especificación'} · revisor{' '}
                      {userName(s.reviewerId)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{STATUS_LABELS[s.status]}</Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setExpandedId((id) => (id === s.id ? null : s.id))}
                    >
                      {expandedId === s.id ? 'Ocultar' : 'Ver detalle'}
                    </Button>
                    {canReview && (
                      <Button variant="ghost" size="sm" onClick={() => void onDelete(s.id)}>
                        Eliminar
                      </Button>
                    )}
                  </div>
                </div>
                {expandedId === s.id && accessToken && (
                  <SubmittalDetailPanel
                    accessToken={accessToken}
                    submittal={s}
                    canReview={canReview}
                    userName={userName}
                    onUpdated={(updated) =>
                      setSubmittals((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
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

function NewSubmittalForm({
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
  const [specSection, setSpecSection] = useState('');
  const [reviewerId, setReviewerId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await createSubmittal(accessToken, projectId, {
        title,
        specSection: specSection || undefined,
        reviewerId: reviewerId || undefined,
        dueDate: dueDate || undefined,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear el submittal');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Nuevo submittal</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="title">Título</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="specSection">Sección de especificación</Label>
            <Input
              id="specSection"
              value={specSection}
              onChange={(e) => setSpecSection(e.target.value)}
              placeholder="09 91 00"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reviewerId">Revisor</Label>
            <Select
              id="reviewerId"
              value={reviewerId}
              onChange={(e) => setReviewerId(e.target.value)}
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
              {submitting ? 'Creando…' : 'Crear submittal'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function SubmittalDetailPanel({
  accessToken,
  submittal,
  canReview,
  userName,
  onUpdated,
}: {
  accessToken: string;
  submittal: SubmittalDto;
  canReview: boolean;
  userName: (id: string | null) => string;
  onUpdated: (submittal: SubmittalDto) => void;
}) {
  const { user } = useAuth();
  const [comments, setComments] = useState<CommentDto[]>([]);
  const [attachments, setAttachments] = useState<AttachmentDto[]>([]);
  const [status, setStatus] = useState<SubmittalStatus>(submittal.status);
  const [reviewNotes, setReviewNotes] = useState(submittal.reviewNotes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      listComments(accessToken, 'SUBMITTAL', submittal.id),
      listAttachments(accessToken, 'SUBMITTAL', submittal.id),
    ]).then(([c, a]) => {
      setComments(c);
      setAttachments(a);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submittal.id]);

  const onReview = async () => {
    setError(null);
    setSubmitting(true);
    try {
      onUpdated(
        await reviewSubmittal(accessToken, submittal.id, {
          status,
          reviewNotes: reviewNotes || undefined,
        }),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar la revisión');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-3">
      {submittal.reviewNotes && (
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Notas de revisión
          </p>
          <p className="text-sm">{submittal.reviewNotes}</p>
        </div>
      )}

      {canReview && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`status-${submittal.id}`}>Revisar</Label>
          <Select
            id={`status-${submittal.id}`}
            value={status}
            onChange={(e) => setStatus(e.target.value as SubmittalStatus)}
          >
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Textarea
            value={reviewNotes}
            onChange={(e) => setReviewNotes(e.target.value)}
            placeholder="Notas de revisión (opcional)"
          />
          <Button size="sm" disabled={submitting} onClick={() => void onReview()}>
            {submitting ? 'Guardando…' : 'Guardar revisión'}
          </Button>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Comentarios</p>
          <CommentsPanel
            accessToken={accessToken}
            currentUser={user}
            entityType="SUBMITTAL"
            entityId={submittal.id}
            comments={comments}
            userName={userName}
            onChange={setComments}
          />
        </div>
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Adjuntos</p>
          <AttachmentsPanel
            accessToken={accessToken}
            entityType="SUBMITTAL"
            entityId={submittal.id}
            attachments={attachments}
            onChange={setAttachments}
          />
        </div>
      </div>
    </div>
  );
}
