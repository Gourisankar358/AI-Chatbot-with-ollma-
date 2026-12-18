export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
};

export type AuthSession = {
  accessToken: string;
  user: AuthUser;
};

export type AuthCredentials = {
  identifier: string;
  password: string;
};

export type RegistrationDetails = {
  name: string;
  email: string;
  phone: string;
  password: string;
};
