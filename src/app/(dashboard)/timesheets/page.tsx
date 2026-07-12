'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { listMyTimesheets, deleteTimesheet, type TimesheetDto } from '@/lib/api-client/timesheets';
import { listProjects, type ProjectDto } from '@/lib/api-client/projects';
import { ApiError } from '@/lib/api-client/http';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  APPROVED: 'Aprobado',
  REJECTED: 'Rechazado',
};

export default function MyTimesheetsPage() {
  const { accessToken } = useAuth();
  const [timesheets, setTimesheets] = useState<TimesheetDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [t, p] = await Promise.all([listMyTimesheets(accessToken), listProjects(accessToken)]);
      setTimesheets(t);
      setProjects(p);
    } catch {
      setError('No se pudieron cargar tus partes de horas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [accessToken]);

  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? '—';

  const onDelete = async (id: string) => {
    if (!accessToken) return;
    if (!confirm('¿Eliminar este parte de horas?')) return;
    try {
      await deleteTimesheet(accessToken, id);
      setTimesheets((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el parte');
    }
  };

  const totalPending = timesheets
    .filter((t) => t.status === 'PENDING')
    .reduce((sum, t) => sum + Number(t.hours), 0);
  const totalApproved = timesheets
    .filter((t) => t.status === 'APPROVED')
    .reduce((sum, t) => sum + Number(t.hours), 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Mis horas</h1>
        <p className="text-sm text-muted-foreground">
          {totalApproved.toFixed(2)} h aprobadas · {totalPending.toFixed(2)} h pendientes de
          aprobación
        </p>
      </div>

      <p className="text-sm text-muted-foreground">
        Para registrar horas, entra al proyecto correspondiente y usa su pestaña de{' '}
        <span className="font-medium">Partes de horas</span>.
      </p>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : timesheets.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no has registrado horas.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {timesheets.map((ts) => (
            <Card key={ts.id}>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="font-medium">
                    <Link href={`/projects/${ts.projectId}`} className="hover:underline">
                      {projectName(ts.projectId)}
                    </Link>{' '}
                    · {new Date(ts.date).toLocaleDateString('es', { timeZone: 'UTC' })} ·{' '}
                    {Number(ts.hours)} h
                  </p>
                  {ts.activityDescription && (
                    <p className="text-xs text-muted-foreground">{ts.activityDescription}</p>
                  )}
                  {ts.reviewNotes && (
                    <p className="text-xs text-muted-foreground">Nota: {ts.reviewNotes}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      ts.status === 'APPROVED'
                        ? 'success'
                        : ts.status === 'REJECTED'
                          ? 'danger'
                          : 'default'
                    }
                  >
                    {STATUS_LABELS[ts.status]}
                  </Badge>
                  {ts.status === 'PENDING' && (
                    <Button variant="ghost" size="sm" onClick={() => void onDelete(ts.id)}>
                      Eliminar
                    </Button>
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
