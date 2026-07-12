'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import {
  listBimModels,
  createBimModel,
  updateBimModel,
  listBimModelVersions,
  addBimModelVersion,
  deleteBimModel,
  type BimModelDto,
  type BimModelVersionDto,
  type BimDiscipline,
  type BimLod,
  type BimModelStatus,
} from '@/lib/api-client/bim-models';
import { listUsers, type UserSummaryDto } from '@/lib/api-client/users';
import { ApiError } from '@/lib/api-client/http';
import { formatFileSize } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const DISCIPLINE_LABELS: Record<BimDiscipline, string> = {
  ARCHITECTURE: 'Arquitectura',
  STRUCTURE: 'Estructura',
  MEP: 'MEP',
};

const LOD_LABELS: Record<BimLod, string> = {
  LOD_100: 'LOD 100',
  LOD_200: 'LOD 200',
  LOD_300: 'LOD 300',
  LOD_350: 'LOD 350',
  LOD_400: 'LOD 400',
  LOD_500: 'LOD 500',
};

const STATUS_LABELS: Record<BimModelStatus, string> = {
  IN_PROGRESS: 'En progreso',
  IN_REVIEW: 'En revisión',
  APPROVED: 'Aprobado',
  REJECTED: 'Rechazado',
};

export default function ProjectBimModelsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { accessToken, user } = useAuth();
  const [models, setModels] = useState<BimModelDto[]>([]);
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
      const [m, u] = await Promise.all([
        listBimModels(accessToken, projectId),
        listUsers(accessToken),
      ]);
      setModels(m);
      setUsers(u);
    } catch {
      setError('No se pudieron cargar los modelos BIM');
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

  const onStatusChange = async (modelId: string, status: BimModelStatus) => {
    if (!accessToken) return;
    try {
      const updated = await updateBimModel(accessToken, modelId, { status });
      setModels((prev) => prev.map((m) => (m.id === modelId ? updated : m)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el estado');
    }
  };

  const onDelete = async (id: string) => {
    if (!accessToken) return;
    if (!confirm('¿Eliminar este modelo BIM y todas sus versiones?')) return;
    try {
      await deleteBimModel(accessToken, id);
      setModels((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el modelo');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Modelos BIM</h1>
          <p className="text-sm text-muted-foreground">
            Arquitectura, estructura y MEP — RVT, IFC, NWC, NWD, DWG, PDF
          </p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancelar' : 'Subir modelo'}
        </Button>
      </div>

      {showForm && accessToken && projectId && (
        <NewBimModelForm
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
      ) : models.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay modelos BIM en este proyecto.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {models.map((model) => (
            <Card key={model.id}>
              <CardContent className="flex flex-col gap-2 pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{model.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {DISCIPLINE_LABELS[model.discipline]} · {LOD_LABELS[model.lod]} · v
                      {model.currentVersion} · {userName(model.responsibleId)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{STATUS_LABELS[model.status]}</Badge>
                    {canManage && (
                      <Select
                        className="w-36"
                        value={model.status}
                        onChange={(e) =>
                          void onStatusChange(model.id, e.target.value as BimModelStatus)
                        }
                      >
                        {Object.entries(STATUS_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </Select>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setExpandedId((id) => (id === model.id ? null : model.id))}
                    >
                      {expandedId === model.id ? 'Ocultar versiones' : 'Ver versiones'}
                    </Button>
                    {canManage && (
                      <Button variant="ghost" size="sm" onClick={() => void onDelete(model.id)}>
                        Eliminar
                      </Button>
                    )}
                  </div>
                </div>
                {expandedId === model.id && accessToken && (
                  <BimModelVersionsPanel accessToken={accessToken} model={model} userName={userName} />
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function NewBimModelForm({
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
  const [name, setName] = useState('');
  const [discipline, setDiscipline] = useState<BimDiscipline>('ARCHITECTURE');
  const [lod, setLod] = useState<BimLod>('LOD_100');
  const [responsibleId, setResponsibleId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Selecciona un archivo');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await createBimModel(
        accessToken,
        projectId,
        { name, discipline, lod, responsibleId: responsibleId || undefined },
        file,
      );
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo subir el modelo');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Nuevo modelo BIM</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="discipline">Disciplina</Label>
            <Select
              id="discipline"
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value as BimDiscipline)}
            >
              {Object.entries(DISCIPLINE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="lod">LOD</Label>
            <Select id="lod" value={lod} onChange={(e) => setLod(e.target.value as BimLod)}>
              {Object.entries(LOD_LABELS).map(([value, label]) => (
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="file">Archivo (RVT, IFC, NWC, NWD, DWG, PDF)</Label>
            <input
              id="file"
              type="file"
              accept=".rvt,.ifc,.nwc,.nwd,.dwg,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="text-sm"
              required
            />
          </div>

          {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
          <div className="sm:col-span-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Subiendo…' : 'Subir modelo'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function BimModelVersionsPanel({
  accessToken,
  model,
  userName,
}: {
  accessToken: string;
  model: BimModelDto;
  userName: (id: string | null) => string;
}) {
  const [versions, setVersions] = useState<BimModelVersionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [changeNotes, setChangeNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setVersions(await listBimModelVersions(accessToken, model.id));
    } catch {
      setError('No se pudieron cargar las versiones');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.id]);

  const onUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      await addBimModelVersion(accessToken, model.id, changeNotes || undefined, file);
      setFile(null);
      setChangeNotes('');
      void load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo subir la nueva versión');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3 text-sm">
      {loading ? (
        <p className="text-muted-foreground">Cargando versiones…</p>
      ) : (
        versions.map((v) => (
          <div key={v.id} className="flex items-center justify-between">
            <a href={v.url} target="_blank" rel="noreferrer" className="hover:underline">
              v{v.version} — {v.fileName} ({v.fileType})
            </a>
            <span className="text-xs text-muted-foreground">
              {formatFileSize(v.sizeBytes)} · {userName(v.uploadedById)} ·{' '}
              {new Date(v.createdAt).toLocaleDateString('es')}
            </span>
          </div>
        ))
      )}
      {error && <p className="text-red-600">{error}</p>}
      <form onSubmit={onUpload} className="flex items-center gap-2 pt-2">
        <input
          type="file"
          accept=".rvt,.ifc,.nwc,.nwd,.dwg,.pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-xs"
        />
        <Input
          value={changeNotes}
          onChange={(e) => setChangeNotes(e.target.value)}
          placeholder="Notas de esta versión (opcional)"
          className="flex-1"
        />
        <Button type="submit" size="sm" disabled={!file || uploading}>
          {uploading ? 'Subiendo…' : 'Nueva versión'}
        </Button>
      </form>
    </div>
  );
}
