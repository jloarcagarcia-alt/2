import { apiFetch } from './http';

export type RfiStatus = 'OPEN' | 'ANSWERED' | 'CLOSED';
export type RfiPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface RfiDto {
  id: string;
  projectId: string;
  number: number;
  subject: string;
  question: string;
  answer: string | null;
  status: RfiStatus;
  priority: RfiPriority;
  createdById: string | null;
  assignedToId: string | null;
  dueDate: string | null;
  answeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRfiInput {
  subject: string;
  question: string;
  priority?: RfiPriority;
  assignedToId?: string;
  dueDate?: string;
}

export type UpdateRfiInput = Partial<Omit<CreateRfiInput, 'assignedToId' | 'dueDate'>> & {
  assignedToId?: string | null;
  dueDate?: string | null;
};

export function listRfis(accessToken: string, projectId: string): Promise<RfiDto[]> {
  return apiFetch(`/projects/${projectId}/rfis`, { accessToken });
}

export function createRfi(
  accessToken: string,
  projectId: string,
  data: CreateRfiInput,
): Promise<RfiDto> {
  return apiFetch(`/projects/${projectId}/rfis`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function getRfi(accessToken: string, id: string): Promise<RfiDto> {
  return apiFetch(`/rfis/${id}`, { accessToken });
}

export function updateRfi(
  accessToken: string,
  id: string,
  data: UpdateRfiInput,
): Promise<RfiDto> {
  return apiFetch(`/rfis/${id}`, { method: 'PATCH', accessToken, body: JSON.stringify(data) });
}

export function answerRfi(accessToken: string, id: string, answer: string): Promise<RfiDto> {
  return apiFetch(`/rfis/${id}/answer`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify({ answer }),
  });
}

export function closeRfi(accessToken: string, id: string): Promise<RfiDto> {
  return apiFetch(`/rfis/${id}/close`, { method: 'POST', accessToken });
}

export function deleteRfi(accessToken: string, id: string): Promise<void> {
  return apiFetch(`/rfis/${id}`, { method: 'DELETE', accessToken });
}
