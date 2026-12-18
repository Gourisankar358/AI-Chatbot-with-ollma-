import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  signIn as signInThunk,
  signOut as signOutThunk,
  signUp as signUpThunk,
} from "@/store/auth-slice";
import type { AuthCredentials, RegistrationDetails } from "../types/auth";

export function useAuth() {
  const dispatch = useAppDispatch();
  const { accessToken, user, status } = useAppSelector((state) => state.auth);

  return {
    accessToken,
    user,
    isLoading: status === "idle" || status === "loading",
    signIn: (credentials: AuthCredentials) => dispatch(signInThunk(credentials)).unwrap(),
    signUp: (credentials: RegistrationDetails) => dispatch(signUpThunk(credentials)).unwrap(),
    signOut: () => dispatch(signOutThunk()).unwrap(),
  };
}
