import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

/**
 * A 403 on a seller endpoint means the server no longer considers this user an approved seller
 * (for example an admin just suspended the shop). Re-read /auth/me/ so the route guard re-decides:
 * the role always comes from the API, never from what the UI remembers.
 */
const onApiError = (client) => (error) => {
  const url = error?.config?.url ?? "";
  if (error?.response?.status === 403 && (url.includes("/seller/") || url.includes("/admin/"))) {
    client.invalidateQueries({ queryKey: ["me"] });
  }
};

export function createQueryClient() {
  const client = new QueryClient({
    queryCache: new QueryCache({ onError: (e) => onApiError(client)(e) }),
    mutationCache: new MutationCache({ onError: (e) => onApiError(client)(e) }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Retry network blips and 5xx once or twice; a 4xx will not fix itself.
        retry: (failures, error) => (!error?.response || error.response.status >= 500) && failures < 2,
      },
    },
  });
  return client;
}
