import bcrypt from "bcryptjs";
import { createHash, randomUUID } from "node:crypto";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "../../config/env";
import { createLogger } from "../../lib/logger";
import {
  createRefreshSession,
  createUser,
  deleteRefreshSession,
  findActiveRefreshSession,
  findUserByIdentifier,
  findUserById,
  rotateRefreshSession,
} from "./auth.repository";
import type { AuthResponse, AuthUser } from "./auth.types";

const logger = createLogger("auth.service");

export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds

export class AuthError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function createAccessToken(user: AuthUser) {
  return jwt.sign({ email: user.email, tokenUse: "access" }, env.ACCESS_TOKEN_SECRET, {
    subject: user.id,
    expiresIn: "15m",
  });
}

function createRefreshToken(userId: string) {
  return jwt.sign({ tokenUse: "refresh" }, env.REFRESH_TOKEN_SECRET, {
    subject: userId,
    jwtid: randomUUID(),
    expiresIn: "7d",
  });
}

function authResponse(user: AuthUser): AuthResponse {
  return { accessToken: createAccessToken(user), user };
}

async function createSession(user: AuthUser) {
  const refreshToken = createRefreshToken(user.id);
  await createRefreshSession(
    user.id,
    hashToken(refreshToken),
    new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  );

  return { ...authResponse(user), refreshToken };
}

function refreshTokenClaims(token: string): JwtPayload {
  try {
    const payload = jwt.verify(token, env.REFRESH_TOKEN_SECRET);
    if (typeof payload === "string" || payload.tokenUse !== "refresh" || !payload.sub) {
      throw new AuthError(401, "Invalid refresh token.");
    }
    return payload;
  } catch {
    throw new AuthError(401, "Your session has expired. Please sign in again.");
  }
}

function isDuplicateEmailError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export async function register(name: string, email: string, phone: string, password: string) {
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await createUser(name, email, phone, passwordHash);
    const authUser = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
    };
    const session = await createSession(authUser);
    logger.info({ userId: authUser.id }, "Account registered");
    return session;
  } catch (error) {
    if (isDuplicateEmailError(error)) {
      logger.warn("Registration rejected for an existing account");
      throw new AuthError(409, "An account with this email or phone already exists.");
    }
    throw error;
  }
}

export async function login(identifier: string, password: string) {
  const user = await findUserByIdentifier(identifier);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    logger.warn("Login rejected for invalid credentials");
    throw new AuthError(401, "Email or phone, or password is incorrect.");
  }

  const authUser = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
  };
  const session = await createSession(authUser);
  logger.info({ userId: authUser.id }, "Account signed in");
  return session;
}

export async function refreshSession(token: string) {
  const claims = refreshTokenClaims(token);
  const userId = claims.sub as string;
  const currentHash = hashToken(token);
  const session = await findActiveRefreshSession(userId, currentHash);
  const userRecord = await findUserById(userId);

  if (!session || !userRecord) {
    throw new AuthError(401, "Your session has expired. Please sign in again.");
  }

  const user = {
    id: userRecord._id.toString(),
    name: userRecord.name,
    email: userRecord.email,
    phone: userRecord.phone,
  };
  const refreshToken = createRefreshToken(user.id);
  const rotated = await rotateRefreshSession(
    user.id,
    currentHash,
    hashToken(refreshToken),
    new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  );

  if (!rotated) {
    logger.warn({ userId }, "Refresh rotation rejected for inactive session");
    throw new AuthError(401, "Your session has expired. Please sign in again.");
  }

  logger.debug({ userId }, "Refresh token rotated");
  return { ...authResponse(user), refreshToken };
}

export async function logout(token: string | undefined) {
  if (!token) return;
  try {
    const claims = refreshTokenClaims(token);
    const userId = claims.sub as string;
    await deleteRefreshSession(userId, hashToken(token));
    logger.debug({ userId }, "Refresh session revoked");
  } catch {
    logger.debug("Logout completed without an active refresh session");
    // Logout remains successful if the cookie is missing, invalid, or expired.
  }
}
