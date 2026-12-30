import { Router } from "express";
import { isDatabaseReady } from "../config/database";
import { authenticate } from "../middleware/authenticate";
import { authRouter } from "../modules/auth/auth.routes";
import { chatRouter } from "../modules/chat/chat.routes";
import { sendSuccess } from "../lib/api-response";

export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  const connected = isDatabaseReady();
  sendSuccess(
    res,
    {
      status: connected ? "ok" : "unavailable",
      database: connected ? "connected" : "disconnected",
    },
    connected ? 200 : 503,
  );
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/chat", authenticate, chatRouter);
