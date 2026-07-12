import { apiFetch } from './http';

export type IssueStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface IssueDto {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: IssueStatus;
  priority: IssuePriority;
  category: string | null;
  reportedById: string | null;
  assignedToId: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIssueInput {
  title: string;
  description?: string;
  priority?: IssuePriority;
  category?: string;
  assignedToId?: string;
}

export type UpdateIssueInput = Partial<Omit<CreateIssueInput, 'assignedToId'>> & {
  status?: IssueStatus;
  assignedToId?: string | null;
};

export function listIssues(accessToken: string, projectId: string): Promise<IssueDto[]> {
  return apiFetch(`/projects/${projectId}/issues`, { accessToken });
}

export function createIssue(
  accessToken: string,
  projectId: string,
  data: CreateIssueInput,
): Promise<IssueDto> {
  return apiFetch(`/projects/${projectId}/issues`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function updateIssue(
  accessToken: string,
  id: string,
  data: UpdateIssueInput,
): Promise<IssueDto> {
  return apiFetch(`/issues/${id}`, { method: 'PATCH', accessToken, body: JSON.stringify(data) });
}

export function deleteIssue(accessToken: string, id: string): Promise<void> {
  return apiFetch(`/issues/${id}`, { method: 'DELETE', accessToken });
}
