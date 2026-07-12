import { apiFetch } from './http';

export type BimDiscipline = 'ARCHITECTURE' | 'STRUCTURE' | 'MEP';
export type BimLod = 'LOD_100' | 'LOD_200' | 'LOD_300' | 'LOD_350' | 'LOD_400' | 'LOD_500';
export type BimModelStatus = 'IN_PROGRESS' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED';
export type BimFileType = 'RVT' | 'IFC' | 'NWC' | 'NWD' | 'DWG' | 'PDF';

export interface BimModelDto {
  id: string;
  projectId: string;
  name: string;
  discipline: BimDiscipline;
  lod: BimLod;
  status: BimModelStatus;
  responsibleId: string | null;
  currentVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface BimModelVersionDto {
  id: string;
  bimModelId: string;
  version: number;
  fileKey: string;
  fileName: string;
  fileType: BimFileType;
  sizeBytes: number;
  changeNotes: string | null;
  uploadedById: string | null;
  createdAt: string;
  url: string;
}

export interface CreateBimModelInput {
  name: string;
  discipline: BimDiscipline;
  lod?: BimLod;
  status?: BimModelStatus;
  responsibleId?: string;
}

export type UpdateBimModelInput = Partial<Omit<CreateBimModelInput, 'responsibleId'>> & {
  responsibleId?: string | null;
};

export function listBimModels(accessToken: string, projectId: string): Promise<BimModelDto[]> {
  return apiFetch(`/projects/${projectId}/bim-models`, { accessToken });
}

export function createBimModel(
  accessToken: string,
  projectId: string,
  data: CreateBimModelInput,
  file: File,
): Promise<BimModelDto> {
  const formData = new FormData();
  formData.append('name', data.name);
  formData.append('discipline', data.discipline);
  if (data.lod) formData.append('lod', data.lod);
  if (data.status) formData.append('status', data.status);
  if (data.responsibleId) formData.append('responsibleId', data.responsibleId);
  formData.append('file', file);
  return apiFetch(`/projects/${projectId}/bim-models`, {
    method: 'POST',
    accessToken,
    body: formData,
  });
}

export function updateBimModel(
  accessToken: string,
  id: string,
  data: UpdateBimModelInput,
): Promise<BimModelDto> {
  return apiFetch(`/bim-models/${id}`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(data),
  });
}

export function listBimModelVersions(
  accessToken: string,
  id: string,
): Promise<BimModelVersionDto[]> {
  return apiFetch(`/bim-models/${id}/versions`, { accessToken });
}

export function addBimModelVersion(
  accessToken: string,
  id: string,
  changeNotes: string | undefined,
  file: File,
): Promise<BimModelDto> {
  const formData = new FormData();
  if (changeNotes) formData.append('changeNotes', changeNotes);
  formData.append('file', file);
  return apiFetch(`/bim-models/${id}/versions`, { method: 'POST', accessToken, body: formData });
}

export function deleteBimModel(accessToken: string, id: string): Promise<void> {
  return apiFetch(`/bim-models/${id}`, { method: 'DELETE', accessToken });
}
