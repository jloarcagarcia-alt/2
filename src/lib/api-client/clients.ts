import { apiFetch } from './http';

export interface ClientDto {
  id: string;
  companyId: string;
  name: string;
  contactEmail: string | null;
  contactPhone: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateClientInput {
  name: string;
  contactEmail?: string;
  contactPhone?: string;
}

export function listClients(accessToken: string): Promise<ClientDto[]> {
  return apiFetch('/clients', { accessToken });
}

export function createClient(accessToken: string, data: CreateClientInput): Promise<ClientDto> {
  return apiFetch('/clients', { method: 'POST', accessToken, body: JSON.stringify(data) });
}

export function updateClient(
  accessToken: string,
  id: string,
  data: Partial<CreateClientInput>,
): Promise<ClientDto> {
  return apiFetch(`/clients/${id}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function deleteClient(accessToken: string, id: string): Promise<void> {
  return apiFetch(`/clients/${id}`, { method: 'DELETE', accessToken });
}
