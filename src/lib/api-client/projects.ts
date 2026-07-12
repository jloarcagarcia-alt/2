import { apiFetch } from './http';

export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
export type ProjectPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface ProjectDto {
  id: string;
  companyId: string;
  clientId: string | null;
  name: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  startDate: string | null;
  endDate: string | null;
  // Los campos Decimal de Prisma se serializan como string en JSON.
  budget: string | null;
  budgetUsed: string;
  managerId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectInput {
  name: string;
  clientId?: string;
  status?: ProjectStatus;
  priority?: ProjectPriority;
  startDate?: string;
  endDate?: string;
  budget?: number;
  managerId?: string;
}

export type UpdateProjectInput = Partial<CreateProjectInput> & { budgetUsed?: number };

export interface ProjectMemberDto {
  id: string;
  projectId: string;
  userId: string;
  role: string;
  joinedAt: string;
  user: { id: string; firstName: string; lastName: string; email: string };
}

export function listProjects(accessToken: string): Promise<ProjectDto[]> {
  return apiFetch('/projects', { accessToken });
}

export function getProject(accessToken: string, id: string): Promise<ProjectDto> {
  return apiFetch(`/projects/${id}`, { accessToken });
}

export function createProject(
  accessToken: string,
  data: CreateProjectInput,
): Promise<ProjectDto> {
  return apiFetch('/projects', { method: 'POST', accessToken, body: JSON.stringify(data) });
}

export function updateProject(
  accessToken: string,
  id: string,
  data: UpdateProjectInput,
): Promise<ProjectDto> {
  return apiFetch(`/projects/${id}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function deleteProject(accessToken: string, id: string): Promise<void> {
  return apiFetch(`/projects/${id}`, { method: 'DELETE', accessToken });
}

export function listProjectMembers(
  accessToken: string,
  id: string,
): Promise<ProjectMemberDto[]> {
  return apiFetch(`/projects/${id}/members`, { accessToken });
}

export function addProjectMember(
  accessToken: string,
  id: string,
  data: { userId: string; role: string },
): Promise<ProjectMemberDto> {
  return apiFetch(`/projects/${id}/members`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function removeProjectMember(
  accessToken: string,
  id: string,
  userId: string,
): Promise<void> {
  return apiFetch(`/projects/${id}/members/${userId}`, { method: 'DELETE', accessToken });
}
