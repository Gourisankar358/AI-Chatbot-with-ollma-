import pino from "pino";
import { env } from "../config/env";

const rootLogger = pino({
  level: env.LOG_LEVEL,
  base: { service: "gs-api" },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      "*.password",
      "*.passwordHash",
      "*.refreshToken",
      "*.accessToken",
      "req.headers.authorization",
      "req.headers.cookie",
      "headers.authorization",
      "headers.cookie",
    ],
    remove: true,
  },
});

export function createLogger(component: string) {
  return rootLogger.child({
    component,
    prefix: `[GS API][${component}]`,
  });
}
