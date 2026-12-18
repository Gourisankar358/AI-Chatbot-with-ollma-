import type { AuthCredentials, AuthSession, RegistrationDetails } from "../types/auth";
import axios from "axios";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

const authClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

function responseError(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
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
      for (const key of ["error", "message", "detail", "description", "title", "data", "errors"]) {
        const message = findMessage(data[key]);
        if (message) return message;
      }
      return null;
    }

    const message = findMessage(error.response?.data);
    if (message) return new Error(message);
  }

  if (error instanceof Error && error.message.trim()) {
    return new Error(error.message);
  }

  return new Error(fallback);
}

async function postCredentials(path: string, credentials: AuthCredentials | RegistrationDetails) {
  try {
    const response = await authClient.post<AuthSession>(`/auth/${path}`, credentials);
    return response.data;
  } catch (error) {
    throw responseError(error, "The authentication service is unavailable.");
  }
}

export function loginRequest(credentials: AuthCredentials) {
  return postCredentials("login", credentials);
}

export function registerRequest(credentials: RegistrationDetails) {
  return postCredentials("register", credentials);
}

export async function refreshRequest(): Promise<AuthSession | null> {
  try {
    const response = await authClient.post<AuthSession>("/auth/refresh");
    return response.data;
  } catch (error) {
    throw responseError(error, "The authentication service is unavailable.");
  }
}

export async function logoutRequest() {
  try {
    await authClient.post("/auth/logout");
  } catch (error) {
    throw responseError(error, "Unable to sign out. Please try again.");
  }
}

export { apiBaseUrl };
