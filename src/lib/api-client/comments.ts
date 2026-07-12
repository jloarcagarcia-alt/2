import { apiFetch } from './http';

export type CommentableType = 'TASK' | 'PROJECT' | 'RFI' | 'SUBMITTAL' | 'ISSUE' | 'CLASH';

export interface CommentDto {
  id: string;
  commentableType: CommentableType;
  commentableId: string;
  userId: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}

const SEGMENT_BY_TYPE: Record<CommentableType, string> = {
  TASK: 'tasks',
  PROJECT: 'projects',
  RFI: 'rfis',
  SUBMITTAL: 'submittals',
  ISSUE: 'issues',
  CLASH: 'clashes',
};

function basePath(type: CommentableType, id: string): string {
  return `/${SEGMENT_BY_TYPE[type]}/${id}/comments`;
}

export function listComments(
  accessToken: string,
  type: CommentableType,
  id: string,
): Promise<CommentDto[]> {
  return apiFetch(basePath(type, id), { accessToken });
}

export function addComment(
  accessToken: string,
  type: CommentableType,
  id: string,
  content: string,
): Promise<CommentDto> {
  return apiFetch(basePath(type, id), {
    method: 'POST',
    accessToken,
    body: JSON.stringify({ content }),
  });
}

export function removeComment(
  accessToken: string,
  type: CommentableType,
  id: string,
  commentId: string,
): Promise<void> {
  return apiFetch(`${basePath(type, id)}/${commentId}`, { method: 'DELETE', accessToken });
}
