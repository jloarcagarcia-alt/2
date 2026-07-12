import { apiFetch } from './http';

export type SubmittalStatus =
  | 'SUBMITTED'
  | 'IN_REVIEW'
  | 'APPROVED'
  | 'APPROVED_AS_NOTED'
  | 'REVISE_AND_RESUBMIT'
  | 'REJECTED';

export interface SubmittalDto {
  id: string;
  projectId: string;
  number: number;
  title: string;
  specSection: string | null;
  status: SubmittalStatus;
  submittedById: string | null;
  reviewerId: string | null;
  dueDate: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  reviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSubmittalInput {
  title: string;
  specSection?: string;
  reviewerId?: string;
  dueDate?: string;
}

export type UpdateSubmittalInput = Partial<
  Omit<CreateSubmittalInput, 'reviewerId' | 'dueDate'>
> & {
  reviewerId?: string | null;
  dueDate?: string | null;
};

export function listSubmittals(accessToken: string, projectId: string): Promise<SubmittalDto[]> {
  return apiFetch(`/projects/${projectId}/submittals`, { accessToken });
}

export function createSubmittal(
  accessToken: string,
  projectId: string,
  data: CreateSubmittalInput,
): Promise<SubmittalDto> {
  return apiFetch(`/projects/${projectId}/submittals`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function getSubmittal(accessToken: string, id: string): Promise<SubmittalDto> {
  return apiFetch(`/submittals/${id}`, { accessToken });
}

export function updateSubmittal(
  accessToken: string,
  id: string,
  data: UpdateSubmittalInput,
): Promise<SubmittalDto> {
  return apiFetch(`/submittals/${id}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function reviewSubmittal(
  accessToken: string,
  id: string,
  data: { status: SubmittalStatus; reviewNotes?: string },
): Promise<SubmittalDto> {
  return apiFetch(`/submittals/${id}/review`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function deleteSubmittal(accessToken: string, id: string): Promise<void> {
  return apiFetch(`/submittals/${id}`, { method: 'DELETE', accessToken });
}
