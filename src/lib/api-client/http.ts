const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions extends RequestInit {
  accessToken?: string;
}

/** Todas las llamadas van con credentials:'include' — necesario para que el
 * navegador envíe/reciba la cookie httpOnly de refresh entre localhost:3000
 * y localhost:4000 (orígenes distintos, mismo "site"). */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { accessToken, headers, body, ...rest } = options;
  // Si el body es FormData (subida de archivos) no fijamos Content-Type:
  // el navegador debe poner el boundary del multipart automáticamente.
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    body,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const responseBody = await res.json().catch(() => null);

  if (!res.ok) {
    const rawMessage = (responseBody as { message?: string | string[] } | null)?.message;
    const message = Array.isArray(rawMessage)
      ? rawMessage.join(', ')
      : (rawMessage ?? 'Ocurrió un error inesperado');
    throw new ApiError(res.status, message);
  }

  return responseBody as T;
}
