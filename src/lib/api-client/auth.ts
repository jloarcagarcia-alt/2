import { apiFetch } from './http';

export type Role = 'ADMIN' | 'PROJECT_MANAGER' | 'BIM_COORDINATOR' | 'BIM_MODELER' | 'CLIENT';

export interface UserDto {
  id: string;
  companyId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  isActive: boolean;
}

export interface CompanyDto {
  id: string;
  name: string;
  taxId: string;
}

export interface AuthResponse {
  user: UserDto;
  accessToken: string;
}

export interface RegisterInput {
  companyName: string;
  companyTaxId: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export function registerCompany(
  data: RegisterInput,
): Promise<AuthResponse & { company: CompanyDto }> {
  return apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(data) });
}

export function login(data: { email: string; password: string }): Promise<AuthResponse> {
  return apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(data) });
}

export function refresh(): Promise<AuthResponse> {
  return apiFetch('/auth/refresh', { method: 'POST' });
}

export function logout(): Promise<void> {
  return apiFetch('/auth/logout', { method: 'POST' });
}

export function forgotPassword(email: string): Promise<void> {
  return apiFetch('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
}

export function resetPassword(data: { token: string; newPassword: string }): Promise<void> {
  return apiFetch('/auth/reset-password', { method: 'POST', body: JSON.stringify(data) });
}

export function googleLoginUrl(): string {
  return `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'}/auth/google`;
}

export function microsoftLoginUrl(): string {
  return `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'}/auth/microsoft`;
}
