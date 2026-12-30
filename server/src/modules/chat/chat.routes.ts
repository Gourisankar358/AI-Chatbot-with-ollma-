import { Router } from "express";
import rateLimit from "express-rate-limit";
import multer from "multer";
import { asyncHandler } from "../../middleware/async-handler";
import { sendError } from "../../lib/api-response";
import {
  deleteSession,
  getSession,
  getSessions,
  postChat,
  postKnowledge,
  uploadKnowledge,
  postChatStream,
  renameSession,
} from "./chat.controller";

export const chatRouter = Router();
const knowledgeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

const chatGenerationLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  keyGenerator: (req) => req.auth?.userId ?? "missing-auth",
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(res, "Too many chat requests. Please wait a minute and try again.", 429);
  },
});

chatRouter.get("/sessions", asyncHandler(getSessions));
chatRouter.post("/knowledge", asyncHandler(postKnowledge));
chatRouter.post("/knowledge/upload", knowledgeUpload.single("file"), asyncHandler(uploadKnowledge));
chatRouter.get("/sessions/:conversationId", asyncHandler(getSession));
chatRouter.post("/stream", chatGenerationLimiter, asyncHandler(postChatStream));
chatRouter.post("/", chatGenerationLimiter, asyncHandler(postChat));
chatRouter.patch("/sessions/:conversationId", asyncHandler(renameSession));
chatRouter.delete("/sessions/:conversationId", asyncHandler(deleteSession));
