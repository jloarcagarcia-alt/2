import { apiFetch } from './http';

export type AttachableType = 'TASK' | 'PROJECT' | 'RFI' | 'SUBMITTAL' | 'ISSUE' | 'CLASH';

export interface AttachmentDto {
  id: string;
  attachableType: AttachableType;
  attachableId: string;
  fileKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById: string | null;
  createdAt: string;
  url: string;
}

const SEGMENT_BY_TYPE: Record<AttachableType, string> = {
  TASK: 'tasks',
  PROJECT: 'projects',
  RFI: 'rfis',
  SUBMITTAL: 'submittals',
  ISSUE: 'issues',
  CLASH: 'clashes',
};

function basePath(type: AttachableType, id: string): string {
  return `/${SEGMENT_BY_TYPE[type]}/${id}/attachments`;
}

export function listAttachments(
  accessToken: string,
  type: AttachableType,
  id: string,
): Promise<AttachmentDto[]> {
  return apiFetch(basePath(type, id), { accessToken });
}

export function uploadAttachment(
  accessToken: string,
  type: AttachableType,
  id: string,
  file: File,
): Promise<AttachmentDto> {
  const formData = new FormData();
  formData.append('file', file);
  return apiFetch(basePath(type, id), { method: 'POST', accessToken, body: formData });
}

export function removeAttachment(
  accessToken: string,
  type: AttachableType,
  id: string,
  attachmentId: string,
): Promise<void> {
  return apiFetch(`${basePath(type, id)}/${attachmentId}`, { method: 'DELETE', accessToken });
}
