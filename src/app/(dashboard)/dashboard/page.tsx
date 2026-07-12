'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { getDashboardSummary, type DashboardSummary } from '@/lib/api-client/dashboard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administrador',
  PROJECT_MANAGER: 'Project Manager',
  BIM_COORDINATOR: 'Coordinador BIM',
  BIM_MODELER: 'Modelador BIM',
  CLIENT: 'Cliente',
};

const STATUS_LABELS: Record<string, string> = {
  PLANNING: 'Planificación',
  ACTIVE: 'Activo',
  ON_HOLD: 'En pausa',
  COMPLETED: 'Finalizado',
  CANCELLED: 'Cancelado',
};

const currency = new Intl.NumberFormat('es', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const dateFormat = new Intl.DateTimeFormat('es', { day: '2-digit', month: 'short' });

export default function DashboardPage() {
  const { user, accessToken } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getDashboardSummary(accessToken)
      .then(setSummary)
      .catch(() => setError('No se pudo cargar el dashboard'));
  }, [accessToken]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Hola, {user?.firstName}</h1>
        <p className="text-sm text-muted-foreground">
          {user?.email} · {user ? (ROLE_LABELS[user.role] ?? user.role) : ''}
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {summary && (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <MetricTile label="Proyectos activos" value={summary.activeProjects} />
            <MetricTile
              label="Proyectos atrasados"
              value={summary.overdueProjects}
              tone={summary.overdueProjects > 0 ? 'danger' : 'default'}
            />
            <MetricTile label="Proyectos finalizados" value={summary.completedProjects} />
            <MetricTile label="Presupuesto total" value={currency.format(summary.totalBudget)} />
            <MetricTile
              label="Presupuesto utilizado"
              value={currency.format(summary.totalBudgetUsed)}
            />
            <MetricTile label="Horas este mes" value={summary.hoursThisMonth} />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Próximas entregas</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                {summary.upcomingDeadlines.length === 0 && (
                  <p className="text-sm text-muted-foreground">Sin fechas límite próximas.</p>
                )}
                {summary.upcomingDeadlines.map((p) => (
                  <Link
                    key={p.id}
                    href={`/projects/${p.id}`}
                    className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                  >
                    <span>{p.name}</span>
                    <span className="text-muted-foreground">
                      {p.endDate ? dateFormat.format(new Date(p.endDate)) : '—'}
                    </span>
                  </Link>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Actividad reciente</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                {summary.recentActivity.length === 0 && (
                  <p className="text-sm text-muted-foreground">Todavía no hay proyectos.</p>
                )}
                {summary.recentActivity.map((p) => (
                  <Link
                    key={p.id}
                    href={`/projects/${p.id}`}
                    className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                  >
                    <span>{p.name}</span>
                    <Badge>{STATUS_LABELS[p.status] ?? p.status}</Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function MetricTile({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  tone?: 'default' | 'danger';
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className={cn('mt-1 text-2xl font-semibold', tone === 'danger' && 'text-red-600')}>
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
