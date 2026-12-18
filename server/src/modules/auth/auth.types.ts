export interface AuthPrincipal {
  userId: string;
  email: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}
