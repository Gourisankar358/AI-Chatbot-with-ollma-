import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import {
  loginRequest,
  logoutRequest,
  refreshRequest,
  registerRequest,
} from "@/features/auth/api/auth-api";
import type {
  AuthCredentials,
  AuthSession,
  AuthUser,
  RegistrationDetails,
} from "@/features/auth/types/auth";
import { toast } from "@/shared/ui/ToastProvider";

export type AuthStatus = "idle" | "loading" | "authenticated" | "unauthenticated";

export type AuthState = {
  accessToken: string | null;
  user: AuthUser | null;
  status: AuthStatus;
};

const initialState: AuthState = {
  accessToken: null,
  user: null,
  status: "idle",
};

export const restoreSession = createAsyncThunk(
  "auth/restoreSession",
  async () => refreshRequest(),
  {
    condition: (_, { getState }) => {
      const state = getState() as { auth: AuthState };
      return state.auth.status === "idle";
    },
  },
);

export const signIn = createAsyncThunk<AuthSession, AuthCredentials, { rejectValue: string }>(
  "auth/signIn",
  async (credentials, { rejectWithValue }) => {
    try {
      return await loginRequest(credentials);
    } catch (error) {
      const message = getAuthErrorMessage(error);
      toast.error(message);
      return rejectWithValue(message);
    }
  },
);

export const signUp = createAsyncThunk<AuthSession, RegistrationDetails, { rejectValue: string }>(
  "auth/signUp",
  async (credentials, { rejectWithValue }) => {
    try {
      return await registerRequest(credentials);
    } catch (error) {
      const message = getAuthErrorMessage(error);
      toast.error(message);
      return rejectWithValue(message);
    }
  },
);

export const signOut = createAsyncThunk<void, void, { rejectValue: string }>(
  "auth/signOut",
  async (_, { rejectWithValue }) => {
    try {
      await logoutRequest();
    } catch (error) {
      const message = getAuthErrorMessage(error, "Unable to sign out. Please try again.");
      toast.error(message);
      return rejectWithValue(message);
    }
  },
);

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    sessionUpdated(state, action: PayloadAction<AuthSession>) {
      state.accessToken = action.payload.accessToken;
      state.user = action.payload.user;
      state.status = "authenticated";
    },
    sessionCleared(state) {
      state.accessToken = null;
      state.user = null;
      state.status = "unauthenticated";
    },
  },
  extraReducers(builder) {
    builder
      .addCase(restoreSession.pending, (state) => {
        state.status = "loading";
      })
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.accessToken = action.payload?.accessToken ?? null;
        state.user = action.payload?.user ?? null;
        state.status = action.payload ? "authenticated" : "unauthenticated";
      })
      .addCase(restoreSession.rejected, (state) => {
        state.accessToken = null;
        state.user = null;
        state.status = "unauthenticated";
      })
      .addCase(signIn.fulfilled, (state, action) => {
        state.accessToken = action.payload.accessToken;
        state.user = action.payload.user;
        state.status = "authenticated";
      })
      .addCase(signUp.fulfilled, (state, action) => {
        state.accessToken = action.payload.accessToken;
        state.user = action.payload.user;
        state.status = "authenticated";
      })
      .addCase(signOut.fulfilled, () => ({
        ...initialState,
        status: "unauthenticated",
      }))
      .addCase(signOut.rejected, () => ({
        ...initialState,
        status: "unauthenticated",
      }));
  },
});

export const { sessionUpdated, sessionCleared } = authSlice.actions;
export default authSlice.reducer;

const authFallbackMessage = "Unable to authenticate. Please try again.";

function getAuthErrorMessage(error: unknown, fallback = authFallbackMessage) {
  if (typeof error === "string" && error.trim()) return error;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}
