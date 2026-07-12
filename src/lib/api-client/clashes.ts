import { apiFetch } from './http';

export type ClashStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED';
export type ClashPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface ClashDto {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  location: string | null;
  screenshotKey: string | null;
  screenshotUrl: string | null;
  status: ClashStatus;
  priority: ClashPriority;
  responsibleId: string | null;
  discoveredAt: string;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateClashInput {
  title: string;
  description?: string;
  location?: string;
  priority?: ClashPriority;
  responsibleId?: string;
  bimModelIds?: string[];
}

export type UpdateClashInput = Partial<Omit<CreateClashInput, 'responsibleId' | 'bimModelIds'>> & {
  status?: ClashStatus;
  responsibleId?: string | null;
};

export interface ClashModelDto {
  id: string;
  name: string;
  discipline: string;
}

export function listClashes(accessToken: string, projectId: string): Promise<ClashDto[]> {
  return apiFetch(`/projects/${projectId}/clashes`, { accessToken });
}

export function createClash(
  accessToken: string,
  projectId: string,
  data: CreateClashInput,
): Promise<ClashDto> {
  return apiFetch(`/projects/${projectId}/clashes`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function updateClash(
  accessToken: string,
  id: string,
  data: UpdateClashInput,
): Promise<ClashDto> {
  return apiFetch(`/clashes/${id}`, { method: 'PATCH', accessToken, body: JSON.stringify(data) });
}

export function uploadClashScreenshot(
  accessToken: string,
  id: string,
  file: File,
): Promise<ClashDto> {
  const formData = new FormData();
  formData.append('file', file);
  return apiFetch(`/clashes/${id}/screenshot`, { method: 'POST', accessToken, body: formData });
}

export function listClashModels(accessToken: string, id: string): Promise<ClashModelDto[]> {
  return apiFetch(`/clashes/${id}/models`, { accessToken });
}

export function addClashModel(accessToken: string, id: string, bimModelId: string): Promise<void> {
  return apiFetch(`/clashes/${id}/models`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify({ bimModelId }),
  });
}

export function removeClashModel(
  accessToken: string,
  id: string,
  bimModelId: string,
): Promise<void> {
  return apiFetch(`/clashes/${id}/models/${bimModelId}`, { method: 'DELETE', accessToken });
}

export function deleteClash(accessToken: string, id: string): Promise<void> {
  return apiFetch(`/clashes/${id}`, { method: 'DELETE', accessToken });
}
