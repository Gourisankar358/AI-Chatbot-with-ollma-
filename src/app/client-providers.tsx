"use client";

import { useEffect, useState } from "react";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { makeStore } from "@/store";
import type { AppStore } from "@/store";
import { restoreSession } from "@/store/auth-slice";
import { configureAuthInterceptors } from "@/features/auth/api/api-client";
import { ToastProvider, useToast } from "@/shared/ui/ToastProvider";
import type { PropsWithChildren } from "react";

function SessionBootstrap({ store }: { store: AppStore }) {
  const { notify } = useToast();

  useEffect(() => {
    const ejectInterceptors = configureAuthInterceptors(store, (message) =>
      notify(message, "error"),
    );
    void store.dispatch(restoreSession());
    return ejectInterceptors;
  }, [notify, store]);

  return null;
}

export function ClientProviders({ children }: PropsWithChildren) {
  const [store] = useState<AppStore>(() => makeStore());
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
          mutations: { retry: 0 },
        },
      }),
  );

  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <SessionBootstrap store={store} />
          {children}
        </ToastProvider>
      </QueryClientProvider>
    </Provider>
  );
}
