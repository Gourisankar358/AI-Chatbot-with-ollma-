import type { NextFunction, Request, Response } from "express";
import { env } from "../../config/env";
import {
  AuthError,
  login,
  logout,
  refreshSession,
  register,
  REFRESH_TOKEN_TTL_MS,
} from "./auth.service";
import { loginSchema, registerSchema } from "./auth.validation";
import { createLogger } from "../../lib/logger";

const logger = createLogger("auth.controller");

const refreshCookieName = "gs_refresh";
const refreshCookieBaseOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/api/auth",
};
const refreshCookieOptions = {
  ...refreshCookieBaseOptions,
  maxAge: REFRESH_TOKEN_TTL_MS,
};

function sendAuthResponse(
  res: Response,
  statusCode: number,
  result: Awaited<ReturnType<typeof register>>,
) {
  const { refreshToken, ...response } = result;
  res.cookie(refreshCookieName, refreshToken, refreshCookieOptions);
  res.status(statusCode).json(response);
}

function validationError(res: Response) {
  res.status(400).json({ error: "Enter valid account details." });
}

export async function postRegister(req: Request, res: Response, next: NextFunction) {
  logger.info({ requestId: req.id }, "Registration request received");
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    logger.warn({ requestId: req.id }, "Registration request failed validation");
    validationError(res);
    return;
  }

  try {
    sendAuthResponse(
      res,
      201,
      await register(parsed.data.name, parsed.data.email, parsed.data.phone, parsed.data.password),
    );
  } catch (error) {
    next(error);
  }
}

export async function postLogin(req: Request, res: Response, next: NextFunction) {
  logger.info({ requestId: req.id }, "Login request received");
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    logger.warn({ requestId: req.id }, "Login request failed validation");
    validationError(res);
    return;
  }

  try {
    sendAuthResponse(res, 200, await login(parsed.data.identifier, parsed.data.password));
  } catch (error) {
    next(error);
  }
}

export async function postRefresh(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[refreshCookieName] as string | undefined;
  if (!token) {
    logger.warn({ requestId: req.id }, "Refresh requested without a cookie");
    res.status(401).json({ error: "Sign in to continue." });
    return;
  }

  try {
    sendAuthResponse(res, 200, await refreshSession(token));
  } catch (error) {
    if (error instanceof AuthError && error.statusCode === 401) {
      res.clearCookie(refreshCookieName, refreshCookieBaseOptions);
    }
    next(error);
  }
}

export async function postLogout(req: Request, res: Response) {
  const token = req.cookies?.[refreshCookieName] as string | undefined;
  await logout(token);
  logger.info({ requestId: req.id }, "Logout completed");
  res.clearCookie(refreshCookieName, refreshCookieBaseOptions);
  res.status(204).end();
}

export function getCurrentUser(req: Request, res: Response) {
  if (!req.auth) throw new AuthError(401, "Sign in to continue.");
  res.json({ user: { id: req.auth.userId, email: req.auth.email } });
}
