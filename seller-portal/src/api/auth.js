import { api, authClient, csrfHeaders, refreshAccessToken } from "./client";
import { setAccessToken } from "./session";

/** Access token comes back in the body; the refresh token is set as an HttpOnly cookie by the server. */
export async function login({ email, password }) {
  const { data } = await api.post("/auth/login/", { email, password }, { skipAuth: true });
  setAccessToken(data.access);
  return data;
}

export const register = (payload) =>
  api.post("/auth/register/", payload, { skipAuth: true }).then((r) => r.data);

export const fetchMe = () => api.get("/auth/me/").then((r) => r.data);

/** Restore a session after a page reload: the cookie is still there, the in-memory token is not. */
export const restoreSession = () => refreshAccessToken();

export async function logout() {
  try {
    const headers = await csrfHeaders();
    await authClient.post("/auth/logout/", null, { headers });
  } catch {
    // Local sign-out must succeed even if the server is unreachable or the cookie already expired.
  } finally {
    setAccessToken(null);
  }
}
