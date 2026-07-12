'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import {
  listReports,
  createReport,
  getReport,
  type ReportExportDto,
  type ReportType,
  type ReportFormat,
} from '@/lib/api-client/reports';
import { listProjects, type ProjectDto } from '@/lib/api-client/projects';
import { ApiError } from '@/lib/api-client/http';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const TYPE_LABELS: Record<ReportType, string> = {
  PROJECT_PROGRESS: 'Avance de proyectos',
  TIMESHEET_HOURS: 'Horas aprobadas',
  PROJECT_COSTS: 'Costos de proyectos',
  TEAM_PRODUCTIVITY: 'Productividad del equipo',
};

const FORMAT_LABELS: Record<ReportFormat, string> = {
  PDF: 'PDF',
  EXCEL: 'Excel',
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Generando…',
  READY: 'Listo',
  FAILED: 'Falló',
};

export default function ReportsPage() {
  const { accessToken } = useAuth();
  const [reports, setReports] = useState<ReportExportDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = async () => {
    if (!accessToken) return;
    try {
      const [r, p] = await Promise.all([listReports(accessToken), listProjects(accessToken)]);
      setReports(r);
      setProjects(p);
    } catch {
      setError('No se pudieron cargar los reportes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  useEffect(() => {
    const hasPending = reports.some((r) => r.status === 'PENDING');
    if (hasPending && !pollRef.current) {
      pollRef.current = setInterval(() => void load(), 2000);
    } else if (!hasPending && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reports]);

  const projectName = (id?: string) => {
    if (!id) return 'Toda la empresa';
    return projects.find((p) => p.id === id)?.name ?? '—';
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Reportes</h1>
        <p className="text-sm text-muted-foreground">
          Avance, horas, costos y productividad — exportables en PDF o Excel
        </p>
      </div>

      <NewReportForm
        accessToken={accessToken}
        projects={projects}
        onCreated={(r) => setReports((prev) => [r, ...prev])}
      />

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : reports.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no se ha generado ningún reporte.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {reports.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="font-medium">
                    {TYPE_LABELS[r.type]} · {FORMAT_LABELS[r.format]}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {projectName(r.filters.projectId)}
                    {r.filters.dateFrom || r.filters.dateTo
                      ? ` · ${r.filters.dateFrom ?? '…'} a ${r.filters.dateTo ?? '…'}`
                      : ''}
                  </p>
                  {r.status === 'FAILED' && r.errorMessage && (
                    <p className="text-xs text-red-600">{r.errorMessage}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      r.status === 'READY' ? 'success' : r.status === 'FAILED' ? 'danger' : 'default'
                    }
                  >
                    {STATUS_LABELS[r.status]}
                  </Badge>
                  {r.status === 'READY' && (
                    <ReportDownloadLink accessToken={accessToken} reportId={r.id} />
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ReportDownloadLink({
  accessToken,
  reportId,
}: {
  accessToken: string | null;
  reportId: string;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    void getReport(accessToken, reportId).then((r) => setUrl(r.url));
  }, [accessToken, reportId]);

  if (!url) return null;
  return (
    <Button variant="outline" size="sm" asChild>
      <a href={url} target="_blank" rel="noreferrer">
        Descargar
      </a>
    </Button>
  );
}

function NewReportForm({
  accessToken,
  projects,
  onCreated,
}: {
  accessToken: string | null;
  projects: ProjectDto[];
  onCreated: (report: ReportExportDto) => void;
}) {
  const [type, setType] = useState<ReportType>('PROJECT_PROGRESS');
  const [format, setFormat] = useState<ReportFormat>('PDF');
  const [projectId, setProjectId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const showDateRange = type === 'TIMESHEET_HOURS' || type === 'TEAM_PRODUCTIVITY';

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setError(null);
    setSubmitting(true);
    try {
      const report = await createReport(accessToken, {
        type,
        format,
        projectId: projectId || undefined,
        dateFrom: showDateRange ? dateFrom || undefined : undefined,
        dateTo: showDateRange ? dateTo || undefined : undefined,
      });
      onCreated(report);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo generar el reporte');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Generar reporte</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="type">Tipo</Label>
            <Select id="type" value={type} onChange={(e) => setType(e.target.value as ReportType)}>
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="format">Formato</Label>
            <Select
              id="format"
              value={format}
              onChange={(e) => setFormat(e.target.value as ReportFormat)}
            >
              {Object.entries(FORMAT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="projectId">Proyecto</Label>
            <Select id="projectId" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Toda la empresa</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          {showDateRange && (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dateFrom">Desde</Label>
                <Input
                  id="dateFrom"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dateTo">Hasta</Label>
                <Input
                  id="dateTo"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>
            </>
          )}

          {error && <p className="text-sm text-red-600 sm:col-span-4">{error}</p>}
          <div className="sm:col-span-4">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Generando…' : 'Generar reporte'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
