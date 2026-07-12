import { apiFetch } from './http';
import type { Role } from './auth';

export interface UserSummaryDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  isActive: boolean;
}

export function listUsers(accessToken: string): Promise<UserSummaryDto[]> {
  return apiFetch('/users', { accessToken });
}
