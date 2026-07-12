import { apiFetch } from './http';

export interface DocumentDto {
  id: string;
  projectId: string;
  name: string;
  category: string | null;
  currentVersion: number;
  uploadedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersionDto {
  id: string;
  documentId: string;
  version: number;
  fileKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  changeNotes: string | null;
  uploadedById: string | null;
  createdAt: string;
  url: string;
}

export function listDocuments(accessToken: string, projectId: string): Promise<DocumentDto[]> {
  return apiFetch(`/projects/${projectId}/documents`, { accessToken });
}

export function createDocument(
  accessToken: string,
  projectId: string,
  name: string,
  category: string | undefined,
  file: File,
): Promise<DocumentDto> {
  const formData = new FormData();
  formData.append('name', name);
  if (category) formData.append('category', category);
  formData.append('file', file);
  return apiFetch(`/projects/${projectId}/documents`, {
    method: 'POST',
    accessToken,
    body: formData,
  });
}

export function listDocumentVersions(
  accessToken: string,
  id: string,
): Promise<DocumentVersionDto[]> {
  return apiFetch(`/documents/${id}/versions`, { accessToken });
}

export function addDocumentVersion(
  accessToken: string,
  id: string,
  changeNotes: string | undefined,
  file: File,
): Promise<DocumentDto> {
  const formData = new FormData();
  if (changeNotes) formData.append('changeNotes', changeNotes);
  formData.append('file', file);
  return apiFetch(`/documents/${id}/versions`, { method: 'POST', accessToken, body: formData });
}

export function deleteDocument(accessToken: string, id: string): Promise<void> {
  return apiFetch(`/documents/${id}`, { method: 'DELETE', accessToken });
}
