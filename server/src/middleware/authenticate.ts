import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { createLogger } from "../lib/logger";
import { sendError } from "../lib/api-response";

const logger = createLogger("auth.middleware");

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const authorization = req.header("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    logger.warn({ requestId: req.id, path: req.path }, "Protected request missing access token");
    sendError(res, "Sign in to continue.", 401);
    return;
  }

  try {
    const payload = jwt.verify(token, env.ACCESS_TOKEN_SECRET);
    if (
      typeof payload === "string" ||
      payload.tokenUse !== "access" ||
      !payload.sub ||
      typeof payload.email !== "string"
    ) {
      logger.warn(
        { requestId: req.id, path: req.path },
        "Protected request has invalid access claims",
      );
      sendError(res, "Your access token is invalid.", 401);
      return;
    }

    req.auth = { userId: payload.sub, email: payload.email };
    next();
  } catch {
    logger.warn(
      { requestId: req.id, path: req.path },
      "Protected request has expired or invalid access token",
    );
    sendError(res, "Your access token has expired.", 401);
  }
}
