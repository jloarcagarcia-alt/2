'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { listNotifications } from '@/lib/api-client/notifications';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { cn } from '@/lib/utils';

const REPORT_ROLES = ['ADMIN', 'PROJECT_MANAGER', 'BIM_COORDINATOR'];

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/projects', label: 'Proyectos' },
  { href: '/clients', label: 'Clientes' },
  { href: '/timesheets', label: 'Mis horas' },
  { href: '/reports', label: 'Reportes', roles: REPORT_ROLES },
  { href: '/notifications', label: 'Notificaciones' },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, accessToken, status, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login');
    }
  }, [status, router]);

  useEffect(() => {
    if (!accessToken) return;
    const refresh = () => {
      void listNotifications(accessToken).then((items) =>
        setUnreadCount(items.filter((n) => !n.isRead).length),
      );
    };
    refresh();
    pollRef.current = setInterval(refresh, 30000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [accessToken]);

  // Cierra el menú móvil al navegar a otra página.
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  if (status !== 'authenticated' || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">Cargando…</p>
      </main>
    );
  }

  const visibleItems = NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(user.role));

  const navLink = (item: (typeof NAV_ITEMS)[number], onClick?: () => void) => (
    <Link
      key={item.href}
      href={item.href}
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground',
        pathname?.startsWith(item.href) && 'bg-muted text-foreground',
      )}
    >
      {item.label}
      {item.href === '/notifications' && unreadCount > 0 && (
        <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </Link>
  );

  const onLogout = () => {
    void logout().then(() => router.replace('/login'));
  };

  return (
    <div className="min-h-screen">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <span className="text-sm font-semibold">Studio A</span>
            <nav className="hidden items-center gap-1 md:flex">
              {visibleItems.map((item) => navLink(item))}
            </nav>
          </div>
          <div className="hidden items-center gap-3 md:flex">
            <ThemeToggle />
            <span className="text-sm text-muted-foreground">{user.email}</span>
            <Button variant="outline" size="sm" onClick={onLogout}>
              Cerrar sesión
            </Button>
          </div>
          <div className="flex items-center gap-1 md:hidden">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="sm"
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>
        {mobileMenuOpen && (
          <nav className="flex flex-col gap-1 border-t border-border px-4 py-3 md:hidden">
            {visibleItems.map((item) => navLink(item, () => setMobileMenuOpen(false)))}
            <div className="mt-2 flex items-center justify-between border-t border-border pt-3">
              <span className="text-sm text-muted-foreground">{user.email}</span>
              <Button variant="outline" size="sm" onClick={onLogout}>
                Cerrar sesión
              </Button>
            </div>
          </nav>
        )}
      </header>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</div>
    </div>
  );
}
