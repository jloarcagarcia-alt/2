import { apiFetch } from './http';

export type ReportType =
  | 'PROJECT_PROGRESS'
  | 'TIMESHEET_HOURS'
  | 'PROJECT_COSTS'
  | 'TEAM_PRODUCTIVITY';
export type ReportFormat = 'PDF' | 'EXCEL';
export type ReportStatus = 'PENDING' | 'READY' | 'FAILED';

export interface ReportExportDto {
  id: string;
  companyId: string;
  generatedById: string | null;
  type: ReportType;
  format: ReportFormat;
  filters: { projectId?: string; dateFrom?: string; dateTo?: string };
  status: ReportStatus;
  fileKey: string | null;
  errorMessage: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface ReportExportWithUrlDto extends ReportExportDto {
  url: string | null;
}

export interface CreateReportInput {
  type: ReportType;
  format: ReportFormat;
  projectId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export function listReports(accessToken: string): Promise<ReportExportDto[]> {
  return apiFetch('/reports', { accessToken });
}

export function createReport(
  accessToken: string,
  data: CreateReportInput,
): Promise<ReportExportDto> {
  return apiFetch('/reports', { method: 'POST', accessToken, body: JSON.stringify(data) });
}

export function getReport(accessToken: string, id: string): Promise<ReportExportWithUrlDto> {
  return apiFetch(`/reports/${id}`, { accessToken });
}
