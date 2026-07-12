'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  type NotificationDto,
} from '@/lib/api-client/notifications';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

const CHANNEL_LABELS: Record<string, string> = {
  SYSTEM: 'Sistema',
  EMAIL: 'Email',
  TEAMS: 'Teams',
};

const RELATED_LINKS: Record<string, string> = {
  TIMESHEET: '/timesheets',
  REPORT: '/reports',
};

const dateFormat = new Intl.DateTimeFormat('es', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export default function NotificationsPage() {
  const { accessToken } = useAuth();
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!accessToken) return;
    try {
      setNotifications(await listNotifications(accessToken));
    } catch {
      setError('No se pudieron cargar las notificaciones');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const onMarkRead = async (id: string) => {
    if (!accessToken) return;
    try {
      const updated = await markNotificationRead(accessToken, id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch {
      setError('No se pudo marcar como leída');
    }
  };

  const onMarkAllRead = async () => {
    if (!accessToken) return;
    try {
      await markAllNotificationsRead(accessToken);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      setError('No se pudieron marcar todas como leídas');
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Notificaciones</h1>
          <p className="text-sm text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} sin leer` : 'Todo al día'}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={() => void onMarkAllRead()}>
            Marcar todas como leídas
          </Button>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : notifications.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no tienes notificaciones.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {notifications.map((n) => {
            const href = n.relatedEntityType ? RELATED_LINKS[n.relatedEntityType] : undefined;
            return (
              <Card key={n.id} className={n.isRead ? undefined : 'border-primary'}>
                <CardContent className="flex items-center justify-between gap-4 pt-6">
                  <div>
                    <p className="font-medium">
                      {href ? (
                        <Link href={href} className="hover:underline">
                          {n.title}
                        </Link>
                      ) : (
                        n.title
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground">{n.message}</p>
                    <p className="text-xs text-muted-foreground">
                      {dateFormat.format(new Date(n.createdAt))} · {CHANNEL_LABELS[n.channel]}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!n.isRead && (
                      <Button variant="outline" size="sm" onClick={() => void onMarkRead(n.id)}>
                        Marcar leída
                      </Button>
                    )}
                    {n.isRead && <Badge>Leída</Badge>}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
