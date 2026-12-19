import axios, { type InternalAxiosRequestConfig } from "axios";
import { sessionCleared, sessionUpdated } from "@/store/auth-slice";
import type { AppStore } from "@/store";
import { apiBaseUrl, refreshRequest } from "./auth-api";
import { toast } from "@/shared/ui/ToastProvider";

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };
type ApiErrorNotifier = (message: string) => void;

function getResponseErrorMessage(error: unknown): string | null {
  if (typeof error === "string") return error.trim() || null;
  if (!axios.isAxiosError(error)) {
    return error instanceof Error && error.message.trim() ? error.message : null;
  }

  const responseData = error.response?.data;

  function findMessage(value: unknown): string | null {
    if (typeof value === "string") return value.trim() || null;
    if (Array.isArray(value)) {
      for (const item of value) {
        const message = findMessage(item);
        if (message) return message;
      }
      return null;
    }
    if (!value || typeof value !== "object") return null;

    const data = value as Record<string, unknown>;
    for (const key of ["error", "message", "detail", "description", "title", "data"]) {
      const message = findMessage(data[key]);
      if (message) return message;
    }

    if (Array.isArray(data.errors)) {
      return findMessage(data.errors);
    }

    return null;
  }

  return findMessage(responseData);
}

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
});

let refreshPromise: ReturnType<typeof refreshRequest> | null = null;

export function configureAuthInterceptors(store: AppStore, onError?: ApiErrorNotifier) {
  const notifyError = (message: string) => {
    toast.error(message);
    onError?.(message);
  };

  const requestInterceptor = apiClient.interceptors.request.use((config) => {
    const accessToken = store.getState().auth.accessToken;
    if (accessToken) {
      config.headers.set("Authorization", `Bearer ${accessToken}`);
    }
    return config;
  });

  const responseInterceptor = apiClient.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
      if (!axios.isAxiosError(error)) return Promise.reject(error);

      const config = error.config as RetryConfig | undefined;
      if (error.response?.status !== 401 || !config || config._retry) {
        const message =
          getResponseErrorMessage(error) ??
          error.message ??
          "The request failed. Please try again.";
        const isMissingChatSession =
          error.response?.status === 404 &&
          typeof config?.url === "string" &&
          /\/chat\/sessions\/[^/]+/.test(config.url);
        if (!isMissingChatSession) notifyError(message);
        error.message = message;
        return Promise.reject(error);
      }

      config._retry = true;
      refreshPromise ??= refreshRequest().finally(() => {
        refreshPromise = null;
      });

      let session: Awaited<ReturnType<typeof refreshRequest>>;
      try {
        session = await refreshPromise;
      } catch (refreshError) {
        store.dispatch(sessionCleared());
        const message =
          getResponseErrorMessage(refreshError) ??
          getResponseErrorMessage(error) ??
          "Your session has expired. Please sign in again.";
        notifyError(message);
        return Promise.reject(refreshError);
      }

      if (!session) {
        store.dispatch(sessionCleared());
        const message =
          getResponseErrorMessage(error) ?? "Your session has expired. Please sign in again.";
        notifyError(message);
        error.message = message;
        return Promise.reject(error);
      }

      store.dispatch(sessionUpdated(session));
      config.headers.set("Authorization", `Bearer ${session.accessToken}`);
      return apiClient(config);
    },
  );

  return () => {
    apiClient.interceptors.request.eject(requestInterceptor);
    apiClient.interceptors.response.eject(responseInterceptor);
  };
}
