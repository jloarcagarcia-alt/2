import { apiFetch } from './http';

export type NotificationType =
  | 'TASK_ASSIGNED'
  | 'RFI_ASSIGNED'
  | 'TIMESHEET_REVIEWED'
  | 'REPORT_READY';
export type NotificationChannel = 'SYSTEM' | 'EMAIL' | 'TEAMS';

export interface NotificationDto {
  id: string;
  userId: string;
  type: NotificationType;
  channel: NotificationChannel;
  title: string;
  message: string;
  isRead: boolean;
  relatedEntityType: string | null;
  relatedEntityId: string | null;
  createdAt: string;
}

export function listNotifications(accessToken: string): Promise<NotificationDto[]> {
  return apiFetch('/notifications', { accessToken });
}

export function markNotificationRead(
  accessToken: string,
  id: string,
): Promise<NotificationDto> {
  return apiFetch(`/notifications/${id}/read`, { method: 'POST', accessToken });
}

export function markAllNotificationsRead(accessToken: string): Promise<void> {
  return apiFetch('/notifications/read-all', { method: 'POST', accessToken });
}
