export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details || [];
  }
}

function shouldRedirectToLogin() {
  const path = window.location.pathname;
  return path !== '/' && path !== '/index.html';
}

export async function api(path, options = {}) {
  const { method = 'GET', body } = options;
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor. Verifica que esté en ejecución.', 0);
  }

  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message = payload?.error?.message || `Error ${response.status}`;
    const details = payload?.error?.details || [];
    if (response.status === 401 && shouldRedirectToLogin()) {
      window.location.href = '/';
    }
    throw new ApiError(message, response.status, details);
  }

  return payload?.data ?? null;
}

export function formatError(error) {
  if (!error) return 'Ocurrió un error inesperado';
  if (error.details?.length) {
    const extra = error.details
      .map((detail) => (typeof detail === 'string' ? detail : detail.message || detail.field))
      .filter(Boolean)
      .join('. ');
    return extra ? `${error.message}: ${extra}` : error.message;
  }
  return error.message || String(error);
}