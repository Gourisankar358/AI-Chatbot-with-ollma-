import type { NextFunction, Request, Response } from "express";
import { getUserSession, listUserSessions } from "./chat.repository";
import { respondToMessage } from "./chat.service";
import { sendChatSchema } from "./chat.validation";
import { createLogger } from "../../lib/logger";

const logger = createLogger("chat.controller");

export async function getSessions(req: Request, res: Response, next: NextFunction) {
  try {
    const sessions = await listUserSessions(req.auth!.userId);
    logger.info(
      { requestId: req.id, userId: req.auth!.userId, count: sessions.length },
      "Chat sessions listed",
    );
    res.json({ sessions });
  } catch (error) {
    next(error);
  }
}

export async function getSession(req: Request, res: Response, next: NextFunction) {
  const { conversationId } = req.params;
  if (typeof conversationId !== "string") {
    res.status(400).json({ error: "Invalid chat session ID." });
    return;
  }

  try {
    const session = await getUserSession(req.auth!.userId, conversationId);
    if (!session) {
      logger.warn(
        { requestId: req.id, userId: req.auth!.userId, conversationId },
        "Chat session not found for user",
      );
      res.status(404).json({ error: "Chat session not found." });
      return;
    }
    logger.info(
      { requestId: req.id, userId: req.auth!.userId, conversationId },
      "Chat session loaded",
    );
    res.json({ session });
  } catch (error) {
    next(error);
  }
}

export async function postChat(req: Request, res: Response, next: NextFunction) {
  const parsed = sendChatSchema.safeParse(req.body);
  if (!parsed.success) {
    logger.warn({ requestId: req.id, userId: req.auth!.userId }, "Chat request failed validation");
    res.status(400).json({
      error: "Provide a valid conversationId and a message up to 8000 characters.",
    });
    return;
  }

  try {
    logger.info(
      {
        requestId: req.id,
        userId: req.auth!.userId,
        conversationId: parsed.data.conversationId,
      },
      "Chat request accepted",
    );
    const result = await respondToMessage({
      ...parsed.data,
      userId: req.auth!.userId,
      requestId: String(req.id),
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}
