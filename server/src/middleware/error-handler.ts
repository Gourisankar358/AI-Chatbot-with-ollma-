import type { ErrorRequestHandler } from "express";
import { createLogger } from "../lib/logger";
import { sendError } from "../lib/api-response";

const logger = createLogger("error-handler");

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  void _next;
  const isMulterError = error instanceof Error && error.name === "MulterError";
  const multerCode =
    isMulterError && "code" in error && typeof error.code === "string" ? error.code : "";
  const statusCode = isMulterError
    ? multerCode === "LIMIT_FILE_SIZE"
      ? 413
      : 400
    : typeof error === "object" &&
        error !== null &&
        "statusCode" in error &&
        typeof error.statusCode === "number"
      ? error.statusCode
      : 500;
  const multerMessage =
    multerCode === "LIMIT_FILE_SIZE"
      ? "The uploaded file is too large. Maximum file size is 10 MB."
      : "The upload could not be processed. Choose one supported file and try again.";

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
  const exposeMessage =
    error instanceof Error &&
    typeof error === "object" &&
    "expose" in error &&
    error.expose === true;
  sendError(
    res,
    isMulterError
      ? multerMessage
      : (statusCode < 500 || exposeMessage) && error instanceof Error
        ? error.message
        : "The service encountered an internal error.",
    statusCode,
  );
};
