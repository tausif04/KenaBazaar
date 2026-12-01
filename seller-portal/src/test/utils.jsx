import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { Toaster } from "react-hot-toast";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import { createQueryClient } from "../queryClient";
import { createStore } from "../store";

export function renderApp(route = "/") {
  const store = createStore();
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false, staleTime: 0 } });
  const utils = render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>
          <App />
          <Toaster />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
  return { store, queryClient, ...utils };
}

export const apiError = (status, data = {}, url = "/x/") => ({ response: { status, data }, config: { url }, isAxiosError: true });

export const SELLER = { shop_name: "Noor Shop", slug: "noor-shop", status: "approved" };
export const ME = (seller = null) => ({ id: 1, email: "noor@example.com", full_name: "Noor", seller });
