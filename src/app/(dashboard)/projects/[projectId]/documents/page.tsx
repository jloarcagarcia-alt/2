'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import {
  listDocuments,
  createDocument,
  listDocumentVersions,
  addDocumentVersion,
  deleteDocument,
  type DocumentDto,
  type DocumentVersionDto,
} from '@/lib/api-client/documents';
import { listUsers, type UserSummaryDto } from '@/lib/api-client/users';
import { ApiError } from '@/lib/api-client/http';
import { formatFileSize } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function ProjectDocumentsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { accessToken, user } = useAuth();
  const [documents, setDocuments] = useState<DocumentDto[]>([]);
  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const canManage = user?.role === 'ADMIN' || user?.role === 'PROJECT_MANAGER';

  const load = async () => {
    if (!accessToken || !projectId) return;
    setLoading(true);
    try {
      const [docs, u] = await Promise.all([
        listDocuments(accessToken, projectId),
        listUsers(accessToken),
      ]);
      setDocuments(docs);
      setUsers(u);
    } catch {
      setError('No se pudieron cargar los documentos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [accessToken, projectId]);

  const userName = (id: string | null) => {
    if (!id) return 'Desconocido';
    const u = users.find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : 'Desconocido';
  };

  const onDelete = async (id: string) => {
    if (!accessToken) return;
    if (!confirm('¿Eliminar este documento y todas sus versiones?')) return;
    try {
      await deleteDocument(accessToken, id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el documento');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Documentos</h1>
          <p className="text-sm text-muted-foreground">
            Control documental del proyecto, con versiones
          </p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancelar' : 'Subir documento'}
        </Button>
      </div>

      {showForm && accessToken && projectId && (
        <NewDocumentForm
          accessToken={accessToken}
          projectId={projectId}
          onCreated={() => {
            setShowForm(false);
            void load();
          }}
        />
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : documents.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay documentos en este proyecto.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {documents.map((doc) => (
            <Card key={doc.id}>
              <CardContent className="flex flex-col gap-2 pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{doc.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {doc.category ?? 'Sin categoría'} · v{doc.currentVersion} · subido por{' '}
                      {userName(doc.uploadedById)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setExpandedId((id) => (id === doc.id ? null : doc.id))}
                    >
                      {expandedId === doc.id ? 'Ocultar versiones' : 'Ver versiones'}
                    </Button>
                    {canManage && (
                      <Button variant="ghost" size="sm" onClick={() => void onDelete(doc.id)}>
                        Eliminar
                      </Button>
                    )}
                  </div>
                </div>
                {expandedId === doc.id && accessToken && (
                  <DocumentVersionsPanel
                    accessToken={accessToken}
                    doc={doc}
                    userName={userName}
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

function NewDocumentForm({
  accessToken,
  projectId,
  onCreated,
}: {
  accessToken: string;
  projectId: string;
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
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
      await createDocument(accessToken, projectId, name, category || undefined, file);
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo subir el documento');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Nuevo documento</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="category">Categoría</Label>
            <Input
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Planos, contratos…"
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <Label htmlFor="file">Archivo</Label>
            <input
              id="file"
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="text-sm"
              required
            />
          </div>
          {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
          <div className="sm:col-span-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Subiendo…' : 'Subir documento'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function DocumentVersionsPanel({
  accessToken,
  doc,
  userName,
}: {
  accessToken: string;
  doc: DocumentDto;
  userName: (id: string | null) => string;
}) {
  const [versions, setVersions] = useState<DocumentVersionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [changeNotes, setChangeNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setVersions(await listDocumentVersions(accessToken, doc.id));
    } catch {
      setError('No se pudieron cargar las versiones');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id]);

  const onUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      await addDocumentVersion(accessToken, doc.id, changeNotes || undefined, file);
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
              v{v.version} — {v.fileName}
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
