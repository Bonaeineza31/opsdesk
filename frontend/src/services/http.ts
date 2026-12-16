const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

/** Fired when the API rejects a signed-in request with 401 (expired or invalid token). */
export const SESSION_EXPIRED_EVENT = 'opsdesk:session-expired';

export interface RequestOptions {
  token?: string;
  method?: string;
  body?: unknown;
}

/** Single place that talks to the OpsDesk API and turns failures into readable errors. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new Error('Unable to reach the OpsDesk API. Start the backend and check the API connection.');
  }
  const text = await response.text();
  let payload: unknown;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = undefined;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && options.token) {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    if (response.status >= 502) {
      throw new Error(`The OpsDesk API is unavailable (HTTP ${response.status}). Check that the backend is running.`);
    }
    const message =
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : `Request failed with status ${response.status}`;
    // The backend's answer for a URL it doesn't have: the deployed API is older than this app.
    if (response.status === 404 && message === 'Route not found') {
      throw new Error('The API server you are connected to does not support this action yet. Redeploy the backend with the latest code, then try again.');
    }
    throw new Error(message);
  }

  return payload as T;
}
