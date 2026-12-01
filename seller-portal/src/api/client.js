import axios from "axios";
import { getAccessToken, notifySessionExpired, setAccessToken } from "./session";

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api").replace(/\/$/, "");

const baseConfig = { baseURL: API_BASE_URL, withCredentials: true, timeout: 20000 };

/** Plain client with NO interceptors: used for the cookie-based auth calls, so they can never loop. */
export const authClient = axios.create(baseConfig);

/** The app's client: attaches the bearer token and transparently refreshes it once on a 401. */
export const api = axios.create(baseConfig);

/**
 * Cookie-backed endpoints (refresh, logout) are CSRF-protected by the backend.
 * Fetch a token first; the matching secret travels in the csrftoken cookie.
 */
export async function csrfHeaders() {
  const { data } = await authClient.get("/auth/csrf/");
  return { "X-CSRFToken": data.csrfToken };
}

let refreshPromise = null;

/**
 * Single-flight refresh. The backend rotates and blacklists the refresh token on every use,
 * so two concurrent refreshes with the same cookie make the second one fail and log the user out.
 * All callers therefore share ONE in-flight request. (React StrictMode's double mount in dev
 * triggers exactly this race.)
 */
export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const headers = await csrfHeaders();
      const { data } = await authClient.post("/auth/refresh/", null, { headers });
      setAccessToken(data.access);
      return data.access;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && !config.skipAuth) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    const canRetry = response?.status === 401 && config && !config._retried && !config.skipAuth;
    if (!canRetry) throw error;

    config._retried = true; // at most one retry per request: no refresh loops
    let token;
    try {
      token = await refreshAccessToken();
    } catch {
      // The refresh itself failed: the session is over.
      setAccessToken(null);
      notifySessionExpired();
      throw error;
    }
    config.headers.Authorization = `Bearer ${token}`;
    return api(config); // a second 401 here is final (config._retried is already true)
  },
);
