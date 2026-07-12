'use client';

import { useState, type ChangeEvent } from 'react';
import {
  uploadAttachment,
  removeAttachment,
  type AttachmentDto,
  type AttachableType,
} from '@/lib/api-client/attachments';
import { ApiError } from '@/lib/api-client/http';
import { formatFileSize } from '@/lib/format';

export function AttachmentsPanel({
  accessToken,
  entityType,
  entityId,
  attachments,
  onChange,
}: {
  accessToken: string | null;
  entityType: AttachableType;
  entityId: string;
  attachments: AttachmentDto[];
  onChange: (attachments: AttachmentDto[]) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const onFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!accessToken || !file) return;
    setError(null);
    setUploading(true);
    try {
      const attachment = await uploadAttachment(accessToken, entityType, entityId, file);
      onChange([attachment, ...attachments]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo subir el archivo');
    } finally {
      setUploading(false);
    }
  };

  const remove = async (attachmentId: string) => {
    if (!accessToken) return;
    try {
      await removeAttachment(accessToken, entityType, entityId, attachmentId);
      onChange(attachments.filter((a) => a.id !== attachmentId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el adjunto');
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {attachments.length === 0 && (
        <p className="text-sm text-muted-foreground">Sin adjuntos todavía.</p>
      )}
      {attachments.map((a) => (
        <div key={a.id} className="flex items-center justify-between text-sm">
          <a
            href={a.url}
            target="_blank"
            rel="noreferrer"
            className="truncate hover:underline"
            title={a.fileName}
          >
            {a.fileName}
          </a>
          <div className="flex flex-shrink-0 items-center gap-2">
            <span className="text-xs text-muted-foreground">{formatFileSize(a.sizeBytes)}</span>
            <button
              type="button"
              onClick={() => void remove(a.id)}
              className="text-xs text-muted-foreground hover:text-red-600"
            >
              Quitar
            </button>
          </div>
        </div>
      ))}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <label className="mt-2 cursor-pointer border-t border-border pt-3 text-sm text-primary hover:underline">
        {uploading ? 'Subiendo…' : '+ Subir archivo'}
        <input type="file" className="hidden" onChange={(e) => void onFileSelected(e)} />
      </label>
    </div>
  );
}
