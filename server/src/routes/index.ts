import { Router } from "express";
import { isDatabaseReady } from "../config/database";
import { authenticate } from "../middleware/authenticate";
import { authRouter } from "../modules/auth/auth.routes";
import { chatRouter } from "../modules/chat/chat.routes";

export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  const connected = isDatabaseReady();
  res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "unavailable",
    database: connected ? "connected" : "disconnected",
  });
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/chat", authenticate, chatRouter);
