'use client';

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import {
  listClashes,
  createClash,
  updateClash,
  uploadClashScreenshot,
  listClashModels,
  addClashModel,
  removeClashModel,
  deleteClash,
  type ClashDto,
  type ClashStatus,
  type ClashPriority,
  type ClashModelDto,
} from '@/lib/api-client/clashes';
import { listBimModels, type BimModelDto } from '@/lib/api-client/bim-models';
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

const STATUS_LABELS: Record<ClashStatus, string> = {
  OPEN: 'Abierto',
  IN_REVIEW: 'En revisión',
  RESOLVED: 'Resuelto',
  CLOSED: 'Cerrado',
};

const PRIORITY_LABELS: Record<ClashPriority, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};

export default function ProjectClashesPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { accessToken, user } = useAuth();
  const [clashes, setClashes] = useState<ClashDto[]>([]);
  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [bimModels, setBimModels] = useState<BimModelDto[]>([]);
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
      const [c, u, m] = await Promise.all([
        listClashes(accessToken, projectId),
        listUsers(accessToken),
        listBimModels(accessToken, projectId),
      ]);
      setClashes(c);
      setUsers(u);
      setBimModels(m);
    } catch {
      setError('No se pudieron cargar los clashes');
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
    if (!confirm('¿Eliminar este clash?')) return;
    try {
      await deleteClash(accessToken, id);
      setClashes((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el clash');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Clash Detection</h1>
          <p className="text-sm text-muted-foreground">Interferencias entre modelos BIM</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancelar' : 'Registrar clash'}
        </Button>
      </div>

      {showForm && accessToken && projectId && (
        <NewClashForm
          accessToken={accessToken}
          projectId={projectId}
          users={users}
          bimModels={bimModels}
          onCreated={() => {
            setShowForm(false);
            void load();
          }}
        />
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : clashes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay clashes registrados.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {clashes.map((clash) => (
            <Card key={clash.id}>
              <CardContent className="flex flex-col gap-2 pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{clash.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {clash.location ?? 'Sin ubicación'} · {PRIORITY_LABELS[clash.priority]} ·
                      responsable {userName(clash.responsibleId)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{STATUS_LABELS[clash.status]}</Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setExpandedId((id) => (id === clash.id ? null : clash.id))}
                    >
                      {expandedId === clash.id ? 'Ocultar' : 'Ver detalle'}
                    </Button>
                    {canManage && (
                      <Button variant="ghost" size="sm" onClick={() => void onDelete(clash.id)}>
                        Eliminar
                      </Button>
                    )}
                  </div>
                </div>
                {expandedId === clash.id && accessToken && (
                  <ClashDetailPanel
                    accessToken={accessToken}
                    clash={clash}
                    bimModels={bimModels}
                    userName={userName}
                    onUpdated={(updated) =>
                      setClashes((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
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

function NewClashForm({
  accessToken,
  projectId,
  users,
  bimModels,
  onCreated,
}: {
  accessToken: string;
  projectId: string;
  users: UserSummaryDto[];
  bimModels: BimModelDto[];
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState<ClashPriority>('MEDIUM');
  const [responsibleId, setResponsibleId] = useState('');
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const toggleModel = (id: string) => {
    setSelectedModelIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await createClash(accessToken, projectId, {
        title,
        description: description || undefined,
        location: location || undefined,
        priority,
        responsibleId: responsibleId || undefined,
        bimModelIds: selectedModelIds.length > 0 ? selectedModelIds : undefined,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar el clash');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Nuevo clash</CardTitle>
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
            <Label htmlFor="location">Ubicación</Label>
            <Input
              id="location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Nivel 2, eje C-4"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="priority">Prioridad</Label>
            <Select
              id="priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as ClashPriority)}
            >
              {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="responsibleId">Responsable</Label>
            <Select
              id="responsibleId"
              value={responsibleId}
              onChange={(e) => setResponsibleId(e.target.value)}
            >
              <option value="">Sin asignar</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName}
                </option>
              ))}
            </Select>
          </div>

          {bimModels.length > 0 && (
            <div className="flex flex-col gap-1.5 sm:col-span-3">
              <Label>Modelos BIM implicados</Label>
              <div className="flex flex-wrap gap-3">
                {bimModels.map((m) => (
                  <label key={m.id} className="flex items-center gap-1.5 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedModelIds.includes(m.id)}
                      onChange={() => toggleModel(m.id)}
                      className="h-4 w-4 rounded border-border"
                    />
                    {m.name}
                  </label>
                ))}
              </div>
            </div>
          )}

          {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
          <div className="sm:col-span-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Guardando…' : 'Registrar clash'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ClashDetailPanel({
  accessToken,
  clash,
  bimModels,
  userName,
  onUpdated,
}: {
  accessToken: string;
  clash: ClashDto;
  bimModels: BimModelDto[];
  userName: (id: string | null) => string;
  onUpdated: (clash: ClashDto) => void;
}) {
  const { user } = useAuth();
  const [comments, setComments] = useState<CommentDto[]>([]);
  const [attachments, setAttachments] = useState<AttachmentDto[]>([]);
  const [linkedModels, setLinkedModels] = useState<ClashModelDto[]>([]);
  const [newModelId, setNewModelId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    const [c, a, m] = await Promise.all([
      listComments(accessToken, 'CLASH', clash.id),
      listAttachments(accessToken, 'CLASH', clash.id),
      listClashModels(accessToken, clash.id),
    ]);
    setComments(c);
    setAttachments(a);
    setLinkedModels(m);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clash.id]);

  const onStatusChange = async (status: ClashStatus) => {
    setError(null);
    try {
      onUpdated(await updateClash(accessToken, clash.id, { status }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el estado');
    }
  };

  const onScreenshotSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      onUpdated(await uploadClashScreenshot(accessToken, clash.id, file));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo subir la captura');
    } finally {
      setUploading(false);
    }
  };

  const availableModels = bimModels.filter((m) => !linkedModels.some((lm) => lm.id === m.id));

  const onAddModel = async () => {
    if (!newModelId) return;
    setError(null);
    try {
      await addClashModel(accessToken, clash.id, newModelId);
      setNewModelId('');
      void load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo asociar el modelo');
    }
  };

  const onRemoveModel = async (bimModelId: string) => {
    setError(null);
    try {
      await removeClashModel(accessToken, clash.id, bimModelId);
      void load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo quitar el modelo');
    }
  };

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-3">
      {clash.description && (
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Descripción</p>
          <p className="text-sm">{clash.description}</p>
        </div>
      )}

      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">Estado</span>
        <Select
          className="w-40"
          value={clash.status}
          onChange={(e) => void onStatusChange(e.target.value as ClashStatus)}
        >
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Captura</p>
        {clash.screenshotUrl ? (
          <a href={clash.screenshotUrl} target="_blank" rel="noreferrer">
            <img
              src={clash.screenshotUrl}
              alt={`Captura de ${clash.title}`}
              loading="lazy"
              className="max-h-48 rounded-md border border-border"
            />
          </a>
        ) : (
          <p className="text-sm text-muted-foreground">Sin captura todavía.</p>
        )}
        <label className="mt-2 inline-block cursor-pointer text-sm text-primary hover:underline">
          {uploading ? 'Subiendo…' : clash.screenshotUrl ? 'Reemplazar captura' : '+ Subir captura'}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => void onScreenshotSelected(e)} />
        </label>
      </div>

      <div>
        <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Modelos BIM</p>
        {linkedModels.length === 0 && <p className="text-sm text-muted-foreground">Ninguno asociado.</p>}
        {linkedModels.map((m) => (
          <div key={m.id} className="flex items-center justify-between text-sm">
            <span>{m.name}</span>
            <button
              type="button"
              onClick={() => void onRemoveModel(m.id)}
              className="text-xs text-muted-foreground hover:text-red-600"
            >
              Quitar
            </button>
          </div>
        ))}
        {availableModels.length > 0 && (
          <div className="mt-2 flex items-center gap-2">
            <Select value={newModelId} onChange={(e) => setNewModelId(e.target.value)}>
              <option value="">Asociar modelo…</option>
              {availableModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
            <Button size="sm" disabled={!newModelId} onClick={() => void onAddModel()}>
              Añadir
            </Button>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Comentarios</p>
          <CommentsPanel
            accessToken={accessToken}
            currentUser={user}
            entityType="CLASH"
            entityId={clash.id}
            comments={comments}
            userName={userName}
            onChange={setComments}
          />
        </div>
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Adjuntos</p>
          <AttachmentsPanel
            accessToken={accessToken}
            entityType="CLASH"
            entityId={clash.id}
            attachments={attachments}
            onChange={setAttachments}
          />
        </div>
      </div>
    </div>
  );
}
