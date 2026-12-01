/**
 * In-memory session. The access token lives only in this module's variable:
 * never in localStorage (readable by any injected script) and never in Redux
 * (which would also create an import cycle: store -> api -> store).
 * The refresh token is an HttpOnly cookie that JavaScript cannot read at all.
 */
let accessToken = null;
let onExpired = () => {};

export const getAccessToken = () => accessToken;
export const setAccessToken = (token) => {
  accessToken = token;
};

/** The store registers a callback here so the API layer can announce "you were signed out". */
export const setSessionExpiredHandler = (fn) => {
  onExpired = fn;
};
export const notifySessionExpired = () => onExpired();
