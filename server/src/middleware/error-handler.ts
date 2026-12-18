import type { ErrorRequestHandler } from "express";
import { createLogger } from "../lib/logger";

const logger = createLogger("error-handler");

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  void _next;
  const statusCode =
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof error.statusCode === "number"
      ? error.statusCode
      : 500;

  const context = {
    requestId: req.id,
    method: req.method,
    path: req.path,
    statusCode,
  };
  if (statusCode >= 500) {
    logger.error({ ...context, err: error }, "Unhandled request error");
  } else {
    logger.warn(context, "Request rejected");
  }
  res.status(statusCode).json({
    error:
      statusCode < 500 && error instanceof Error
        ? error.message
        : "The service encountered an internal error.",
  });
};
