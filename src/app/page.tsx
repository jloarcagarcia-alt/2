import Link from 'next/link';
import { Button } from '@/components/ui/button';

async function getApiHealth() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
  try {
    const res = await fetch(`${apiUrl}/health`, { cache: 'no-store' });
    return res.ok ? 'up' : 'down';
  } catch {
    return 'down';
  }
}

export default async function HomePage() {
  const apiStatus = await getApiHealth();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Studio A</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Fase 1 — auth &amp; multi-tenancy. Backend:{' '}
          <span className={apiStatus === 'up' ? 'text-emerald-600' : 'text-red-600'}>
            {apiStatus === 'up' ? 'conectado' : 'sin conexión'}
          </span>
        </p>
      </div>
      <div className="flex gap-3">
        <Button asChild>
          <Link href="/login">Iniciar sesión</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/register">Registrar empresa</Link>
        </Button>
      </div>
    </main>
  );
}
