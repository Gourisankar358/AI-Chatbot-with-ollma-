import { randomUUID } from "node:crypto";
import pinoHttp from "pino-http";
import { createLogger } from "../lib/logger";

export const requestLogger = pinoHttp({
  logger: createLogger("http"),
  genReqId(req, res) {
    const headerId = req.headers["x-request-id"];
    const requestId =
      typeof headerId === "string" && headerId.length <= 100 ? headerId : randomUUID();
    res.setHeader("x-request-id", requestId);
    return requestId;
  },
  customLogLevel(_req, res, error) {
    if (error || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },
  serializers: {
    req(req) {
      return {
        id: req.id,
        method: req.method,
        url: req.url.split("?")[0],
        remoteAddress: req.remoteAddress,
      };
    },
    res(res) {
      return { statusCode: res.statusCode };
    },
  },
});
