import { AxiosError } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, authClient } from "../api/client";
import { login } from "../api/auth";
import { getAccessToken, setAccessToken, setSessionExpiredHandler } from "../api/session";

const respond = (config, status, data = {}) => {
  const response = { status, statusText: String(status), data, headers: {}, config, request: {} };
  return status < 300
    ? Promise.resolve(response)
    : Promise.reject(new AxiosError(`HTTP ${status}`, "ERR_BAD_RESPONSE", config, {}, response));
};

let refreshCalls;
let apiCalls;
let refreshStatus;
let serverAcceptsToken;

beforeEach(() => {
  refreshCalls = 0;
  apiCalls = [];
  refreshStatus = 200;
  serverAcceptsToken = "fresh-token";
  setAccessToken("expired-token");
  setSessionExpiredHandler(() => {});

  // Fake resource server: only one token is valid.
  api.defaults.adapter = (config) => {
    apiCalls.push(config.url);
    const auth = String(config.headers.Authorization ?? "");
    return auth === `Bearer ${serverAcceptsToken}` ? respond(config, 200, { ok: true }) : respond(config, 401);
  };
  // Fake auth endpoints (csrf + cookie refresh), slow enough for requests to overlap.
  authClient.defaults.adapter = async (config) => {
    if (config.url === "/auth/csrf/") return respond(config, 200, { csrfToken: "csrf-abc" });
    if (config.url === "/auth/refresh/") {
      refreshCalls += 1;
      expect(config.headers["X-CSRFToken"]).toBe("csrf-abc"); // cookie endpoints must send the CSRF header
      await new Promise((r) => setTimeout(r, 15));
      return refreshStatus === 200 ? respond(config, 200, { access: "fresh-token" }) : respond(config, refreshStatus);
    }
    return respond(config, 404);
  };
});

describe("api client", () => {
  it("attaches the bearer token", async () => {
    setAccessToken("fresh-token");
    const r = await api.get("/seller/dashboard/");
    expect(r.data.ok).toBe(true);
    expect(refreshCalls).toBe(0);
  });

  it("refreshes once and retries when the access token has expired", async () => {
    const r = await api.get("/seller/dashboard/");
    expect(r.data.ok).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(getAccessToken()).toBe("fresh-token");
    expect(apiCalls).toEqual(["/seller/dashboard/", "/seller/dashboard/"]);
  });

  it("shares ONE refresh between simultaneous requests (rotation would otherwise log the user out)", async () => {
    const results = await Promise.all([api.get("/a/"), api.get("/b/"), api.get("/c/")]);
    expect(results.every((r) => r.data.ok)).toBe(true);
    expect(refreshCalls).toBe(1);
  });

  it("signs the user out when the refresh itself fails", async () => {
    const expired = vi.fn();
    setSessionExpiredHandler(expired);
    refreshStatus = 401;
    await expect(api.get("/seller/dashboard/")).rejects.toMatchObject({ response: { status: 401 } });
    expect(expired).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });

  it("never loops: a 401 after a successful refresh is final", async () => {
    serverAcceptsToken = "something-else";
    await expect(api.get("/seller/dashboard/")).rejects.toMatchObject({ response: { status: 401 } });
    expect(refreshCalls).toBe(1);
    expect(apiCalls).toHaveLength(2);
  });

  it("does not try to refresh when the login itself returns 401 (wrong password)", async () => {
    api.defaults.adapter = (config) => respond(config, 401, { detail: "No active account found" });
    await expect(login({ email: "a@b.c", password: "nope" })).rejects.toMatchObject({ response: { status: 401 } });
    expect(refreshCalls).toBe(0);
  });

  it("passes non-401 errors through untouched", async () => {
    api.defaults.adapter = (config) => respond(config, 409, { detail: "Conflict" });
    await expect(api.post("/x/")).rejects.toMatchObject({ response: { status: 409 } });
    expect(refreshCalls).toBe(0);
  });
});
