import { apiFetch } from './http';

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TaskDependencyType =
  | 'FINISH_TO_START'
  | 'START_TO_START'
  | 'FINISH_TO_FINISH'
  | 'START_TO_FINISH';
export type TaskHistoryAction = 'CREATED' | 'UPDATED' | 'STATUS_CHANGED' | 'ASSIGNED';

export interface TaskDto {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  assigneeId: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  startDate: string | null;
  dueDate: string | null;
  parentTaskId: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  assigneeId?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  startDate?: string;
  dueDate?: string;
  parentTaskId?: string;
}

// assigneeId/startDate/dueDate admiten `null` explícito para poder limpiarlos
// (desasignar responsable, borrar fecha) — `undefined` significa "no tocar".
export type UpdateTaskInput = Partial<Omit<CreateTaskInput, 'assigneeId' | 'startDate' | 'dueDate'>> & {
  assigneeId?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
};

export interface ChecklistItemDto {
  id: string;
  taskId: string;
  title: string;
  isDone: boolean;
  position: number;
}

export interface TaskDependencyDto {
  id: string;
  taskId: string;
  dependsOnTaskId: string;
  type: TaskDependencyType;
}

export interface TaskHistoryDto {
  id: string;
  taskId: string;
  userId: string | null;
  action: TaskHistoryAction;
  fieldChanged: string | null;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
}

export function listTasksByProject(accessToken: string, projectId: string): Promise<TaskDto[]> {
  return apiFetch(`/projects/${projectId}/tasks`, { accessToken });
}

export function createTask(
  accessToken: string,
  projectId: string,
  data: CreateTaskInput,
): Promise<TaskDto> {
  return apiFetch(`/projects/${projectId}/tasks`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function getTask(accessToken: string, id: string): Promise<TaskDto> {
  return apiFetch(`/tasks/${id}`, { accessToken });
}

export function updateTask(
  accessToken: string,
  id: string,
  data: UpdateTaskInput,
): Promise<TaskDto> {
  return apiFetch(`/tasks/${id}`, { method: 'PATCH', accessToken, body: JSON.stringify(data) });
}

export function deleteTask(accessToken: string, id: string): Promise<void> {
  return apiFetch(`/tasks/${id}`, { method: 'DELETE', accessToken });
}

export function getTaskHistory(accessToken: string, id: string): Promise<TaskHistoryDto[]> {
  return apiFetch(`/tasks/${id}/history`, { accessToken });
}

export function listChecklistItems(
  accessToken: string,
  taskId: string,
): Promise<ChecklistItemDto[]> {
  return apiFetch(`/tasks/${taskId}/checklist`, { accessToken });
}

export function addChecklistItem(
  accessToken: string,
  taskId: string,
  title: string,
): Promise<ChecklistItemDto> {
  return apiFetch(`/tasks/${taskId}/checklist`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify({ title }),
  });
}

export function updateChecklistItem(
  accessToken: string,
  taskId: string,
  itemId: string,
  data: { title?: string; isDone?: boolean },
): Promise<ChecklistItemDto> {
  return apiFetch(`/tasks/${taskId}/checklist/${itemId}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function removeChecklistItem(
  accessToken: string,
  taskId: string,
  itemId: string,
): Promise<void> {
  return apiFetch(`/tasks/${taskId}/checklist/${itemId}`, { method: 'DELETE', accessToken });
}

export function listTaskDependencies(
  accessToken: string,
  taskId: string,
): Promise<TaskDependencyDto[]> {
  return apiFetch(`/tasks/${taskId}/dependencies`, { accessToken });
}

export function addTaskDependency(
  accessToken: string,
  taskId: string,
  data: { dependsOnTaskId: string; type?: TaskDependencyType },
): Promise<TaskDependencyDto> {
  return apiFetch(`/tasks/${taskId}/dependencies`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function removeTaskDependency(
  accessToken: string,
  taskId: string,
  dependencyId: string,
): Promise<void> {
  return apiFetch(`/tasks/${taskId}/dependencies/${dependencyId}`, {
    method: 'DELETE',
    accessToken,
  });
}
