'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';

/**
 * Destino del redirect de /auth/google|microsoft/callback del backend.
 * Para entonces la cookie httpOnly de refresh ya quedó puesta por el backend;
 * el AuthProvider (montado en el layout raíz) hace su refresh-on-mount y
 * aquí solo esperamos a que resuelva para redirigir.
 */
export default function AuthCallbackPage() {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === 'authenticated') {
      router.replace('/dashboard');
    } else if (status === 'unauthenticated') {
      router.replace('/login');
    }
  }, [status, router]);

  return (
    <main className="flex min-h-screen items-center justify-center">
      <p className="text-sm text-muted-foreground">Completando inicio de sesión…</p>
    </main>
  );
}
