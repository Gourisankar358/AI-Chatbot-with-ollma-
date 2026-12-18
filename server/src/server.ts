import { app } from "./app";
import { connectDatabase, disconnectDatabase } from "./config/database";
import { env } from "./config/env";
import { createLogger } from "./lib/logger";

const logger = createLogger("server");

async function startServer() {
  await connectDatabase();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, environment: env.NODE_ENV }, "GS API listening");
  });

  async function shutdown() {
    logger.info("Graceful shutdown started");
    server.close(async (error) => {
      if (error) {
        logger.error({ err: error }, "HTTP server close failed");
        process.exitCode = 1;
      }
      await disconnectDatabase();
      logger.info("Graceful shutdown complete");
    });
  }

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

startServer().catch((error: unknown) => {
  logger.fatal({ err: error }, "API startup failed");
  process.exitCode = 1;
});
