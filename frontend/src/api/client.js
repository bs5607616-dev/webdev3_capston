// Small wrapper around the Fetch API:
//  - adds the JSON headers and the Bearer access token
//  - on a 401 it silently refreshes the token pair once and retries the request

const BASE_URL = import.meta.env.VITE_API_URL || '/api';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined; // undefined = same origin (dev proxy)

const ACCESS_KEY = 'lifelink_access_token';
const REFRESH_KEY = 'lifelink_refresh_token';

export const tokens = {
  get access() {
    return localStorage.getItem(ACCESS_KEY);
  },
  get refresh() {
    return localStorage.getItem(REFRESH_KEY);
  },
  set({ accessToken, refreshToken }) {
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

let onAuthFailure = () => {};
export const setAuthFailureHandler = (handler) => {
  onAuthFailure = handler;
};

// Several requests can fail at once; they all share one refresh call.
let refreshing = null;

const refreshTokens = () => {
  if (!tokens.refresh) return Promise.resolve(false);

  if (!refreshing) {
    refreshing = fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: tokens.refresh }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Refresh failed');
        tokens.set(await res.json());
        return true;
      })
      .catch(() => {
        tokens.clear();
        onAuthFailure();
        return false;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
};

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const send = () =>
    fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(auth && tokens.access ? { Authorization: `Bearer ${tokens.access}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  let res = await send();
  if (res.status === 401 && auth && (await refreshTokens())) {
    res = await send();
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const detail = Array.isArray(data.details) ? data.details.map((d) => d.message).join('. ') : '';
    const error = new Error(detail || data.message || 'Something went wrong');
    error.status = res.status;
    throw error;
  }
  return data;
}
