import { auth } from '../firebase';

/**
 * Authenticated fetch wrapper for backend `/api/*` endpoints.
 * Automatically attaches the current Firebase user's ID token in the
 * Authorization Bearer header and retries once with a forced refresh on 401.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const buildHeaders = async (forceRefresh = false): Promise<Headers> => {
    const headers = new Headers(init.headers);
    const currentUser = auth.currentUser;
    if (currentUser) {
      try {
        const token = await currentUser.getIdToken(forceRefresh);
        if (token) {
          headers.set('Authorization', `Bearer ${token}`);
        }
      } catch (err) {
        console.warn('Failed to retrieve Firebase ID token for API request:', err);
      }
    }
    return headers;
  };

  const headers = await buildHeaders(false);
  const response = await fetch(input, { ...init, headers });

  if (response.status === 401 && auth.currentUser) {
    const refreshedHeaders = await buildHeaders(true);
    return fetch(input, { ...init, headers: refreshedHeaders });
  }

  return response;
}
