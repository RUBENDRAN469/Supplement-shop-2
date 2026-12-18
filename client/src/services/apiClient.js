import { clientEnv } from '@/config/env';

export class ApiClientError extends Error {
  constructor(message, statusCode, errors = []) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

function readCookie(name) {
  if (typeof document === 'undefined') return '';
  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return '';
}

let refreshPromise = null;

async function attemptSessionRefresh() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${clientEnv.apiBaseUrl}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest(endpoint, options = {}, { _retried = false } = {}) {
  const url = `${clientEnv.apiBaseUrl}${endpoint}`;
  const { headers: customHeaders, body, method = 'GET', ...rest } = options;

  const isFormData = body instanceof FormData;
  const upperMethod = String(method).toUpperCase();
  const csrfToken =
    upperMethod !== 'GET' && upperMethod !== 'HEAD' && upperMethod !== 'OPTIONS'
      ? readCookie('csrf_token')
      : '';

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    ...customHeaders,
  };

  const response = await fetch(url, {
    method,
    credentials: 'include',
    headers,
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    ...rest,
  });

  if (
    response.status === 401 &&
    !_retried &&
    !endpoint.startsWith('/auth/login') &&
    !endpoint.startsWith('/auth/register') &&
    !endpoint.startsWith('/auth/refresh')
  ) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      return apiRequest(endpoint, options, { _retried: true });
    }
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiClientError(
      payload?.message || `Request failed with status ${response.status}`,
      response.status,
      payload?.errors || []
    );
  }

  if (!payload || typeof payload !== 'object') {
    throw new ApiClientError(
      'API returned an invalid non-JSON response. Verify the backend API service is reachable.',
      response.status || 502
    );
  }

  return payload;
}
