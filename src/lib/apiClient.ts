// Client API helper with in-memory Bearer token management.
// Security rule: the session token is kept strictly in JS memory
// (never in localStorage or sessionStorage).

let authToken: string | null = null;
let unauthorizedHandler: ((message?: string) => void) | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export function setUnauthorizedHandler(handler: ((message?: string) => void) | null): void {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuthClearOn401?: boolean } = {}
): Promise<T> {
  const { skipAuthClearOn401, headers: customHeaders, body, ...rest } = options;

  const headers: Record<string, string> = {
    ...(customHeaders as Record<string, string> | undefined),
  };

  if (body !== undefined && typeof body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch(path, {
    ...rest,
    headers,
    body,
  });

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const message =
      (payload && typeof payload.error === 'string' && payload.error) ||
      (!isJson && path.startsWith('/api/')
        ? 'Serveur d’authentification inaccessible sur cette adresse. Vérifiez que le site est ouvert depuis son hébergement officiel avec le serveur actif.'
        : response.status === 401
          ? 'Session expirée ou non authentifiée. Veuillez vous reconnecter.'
          : response.status === 403
            ? 'Accès refusé. Vous ne disposez pas des autorisations nécessaires.'
            : response.status === 429
              ? 'Trop de tentatives. Veuillez patienter avant de réessayer.'
              : 'Une erreur serveur est survenue. Veuillez réessayer.');

    if (response.status === 401 && !skipAuthClearOn401 && authToken && unauthorizedHandler) {
      authToken = null;
      unauthorizedHandler(message);
    }

    throw new ApiError(
      message,
      response.status,
      payload && typeof payload.code === 'string' ? payload.code : undefined
    );
  }

  if (path.startsWith('/api/') && !isJson) {
    throw new ApiError(
      'Serveur d’authentification inaccessible sur cette adresse. Vérifiez que le site est ouvert depuis son hébergement officiel avec le serveur actif.',
      503
    );
  }

  return payload as T;
}

export async function apiPost<T>(
  path: string,
  data?: unknown,
  options: RequestInit & { skipAuthClearOn401?: boolean } = {}
): Promise<T> {
  return apiFetch<T>(path, {
    ...options,
    method: 'POST',
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

export async function apiPut<T>(path: string, data?: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: 'PUT',
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

export async function apiPatch<T>(path: string, data?: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: 'PATCH',
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

export async function apiDelete<T>(path: string): Promise<T> {
  return apiFetch<T>(path, { method: 'DELETE' });
}
