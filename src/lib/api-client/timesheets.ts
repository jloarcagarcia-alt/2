import { apiFetch } from './http';

export type TimesheetStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface TimesheetDto {
  id: string;
  userId: string;
  projectId: string;
  taskId: string | null;
  date: string;
  hours: string;
  activityDescription: string | null;
  status: TimesheetStatus;
  approvedById: string | null;
  approvedAt: string | null;
  reviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTimesheetInput {
  date: string;
  hours: number;
  activityDescription?: string;
  taskId?: string;
}

export type UpdateTimesheetInput = Partial<Omit<CreateTimesheetInput, 'taskId'>> & {
  taskId?: string | null;
};

export function listTimesheetsByProject(
  accessToken: string,
  projectId: string,
): Promise<TimesheetDto[]> {
  return apiFetch(`/projects/${projectId}/timesheets`, { accessToken });
}

export function listMyTimesheets(accessToken: string): Promise<TimesheetDto[]> {
  return apiFetch('/timesheets/mine', { accessToken });
}

export function createTimesheet(
  accessToken: string,
  projectId: string,
  data: CreateTimesheetInput,
): Promise<TimesheetDto> {
  return apiFetch(`/projects/${projectId}/timesheets`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function updateTimesheet(
  accessToken: string,
  id: string,
  data: UpdateTimesheetInput,
): Promise<TimesheetDto> {
  return apiFetch(`/timesheets/${id}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function approveTimesheet(accessToken: string, id: string): Promise<TimesheetDto> {
  return apiFetch(`/timesheets/${id}/approve`, { method: 'POST', accessToken });
}

export function rejectTimesheet(
  accessToken: string,
  id: string,
  reviewNotes?: string,
): Promise<TimesheetDto> {
  return apiFetch(`/timesheets/${id}/reject`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify({ reviewNotes }),
  });
}

export function deleteTimesheet(accessToken: string, id: string): Promise<void> {
  return apiFetch(`/timesheets/${id}`, { method: 'DELETE', accessToken });
}
