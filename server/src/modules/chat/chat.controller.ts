import type { Request, Response } from "express";
import {
  deleteUserSession,
  getUserSession,
  listUserSessions,
  renameUserSession,
} from "./chat.repository";
import { ChatServiceError, respondToMessage, streamResponseToMessage } from "./chat.service";
import { renameChatSchema, sendChatSchema } from "./chat.validation";
import { createLogger } from "../../lib/logger";
import { sendError, sendNoContent, sendSuccess } from "../../lib/api-response";
import { addKnowledge } from "./knowledge.service";
import mammoth from "mammoth";
import { parseOffice } from "officeparser";
import { createWorker } from "tesseract.js";

const logger = createLogger("chat.controller");

export async function postKnowledge(req: Request, res: Response) {
  const source = typeof req.body?.source === "string" ? req.body.source.trim() : "";
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!source || source.length > 160 || text.length < 20 || text.length > 100_000) {
    sendError(res, "Provide a source name and 20 to 100000 characters of text.", 400);
    return;
  }
  const result = await addKnowledge(req.auth!.userId, source, text);
  sendSuccess(res, result, 201);
}

export async function uploadKnowledge(req: Request, res: Response) {
  const file = req.file;
  if (!file) {
    sendError(res, "Choose a PDF, TXT, or DOCX file.", 400);
    return;
  }
  const name = file.originalname;
  const extension = name.split(".").pop()?.toLowerCase();
  let text = "";
  try {
    if (extension === "txt") text = file.buffer.toString("utf8");
    else if (
      ["docx", "pptx", "xlsx", "ppt", "xls", "odt", "ods", "odp"].includes(extension ?? "")
    ) {
      if (extension !== "docx") {
        const document = await parseOffice(file.buffer);
        text = (await document.to("text")).value;
      } else {
        try {
          const result = await mammoth.extractRawText({ buffer: file.buffer });
          text = result.value;
        } catch (error) {
          logger.warn(
            { err: error, requestId: req.id, extension },
            "DOCX extraction failed with Mammoth; trying OfficeParser",
          );
          const document = await parseOffice(file.buffer, { fileType: "docx" });
          text = (await document.to("text")).value;
        }
      }
    } else if (extension === "pdf") {
      const document = await parseOffice(file.buffer, { fileType: "pdf" });
      text = (await document.to("text")).value;
      if (text.replace(/\s/g, "").length < 20) {
        const scannedPdf = await parseOffice(file.buffer, {
          fileType: "pdf",
          extractAttachments: true,
          ocr: true,
          ocrConfig: { language: "eng" },
        });
        text = (await scannedPdf.to("text")).value;
      }
    } else if (["png", "jpg", "jpeg", "webp", "bmp", "tif", "tiff"].includes(extension ?? "")) {
      const worker = await createWorker("eng");
      try {
        const result = await worker.recognize(file.buffer);
        text = result.data.text;
      } finally {
        await worker.terminate();
      }
    } else {
      sendError(
        res,
        "Supported files: PDF, TXT, DOCX, PPTX, XLSX, ODT, ODS, ODP, and common image formats.",
        415,
      );
      return;
    }
  } catch (error) {
    logger.warn(
      { err: error, requestId: req.id, extension },
      "Knowledge document extraction failed",
    );
    sendError(
      res,
      "Could not read this document. Try exporting it as a PDF, DOCX, or TXT file.",
      422,
    );
    return;
  }
  const extracted = text.replace(/\0/g, "").trim();
  if (extracted.length < 20) {
    sendError(res, "No usable text was found in this file.", 400);
    return;
  }
  const result = await addKnowledge(req.auth!.userId, name.slice(0, 160), extracted);
  sendSuccess(res, { ...result, characters: extracted.length }, 201);
}

export async function getSessions(req: Request, res: Response) {
  const sessions = await listUserSessions(req.auth!.userId);
  logger.info(
    { requestId: req.id, userId: req.auth!.userId, count: sessions.length },
    "Chat sessions listed",
  );
  sendSuccess(res, { sessions });
}

export async function getSession(req: Request, res: Response) {
  const { conversationId } = req.params;
  if (typeof conversationId !== "string") {
    sendError(res, "Invalid chat session ID.", 400);
    return;
  }

  const session = await getUserSession(req.auth!.userId, conversationId);
  if (!session) {
    logger.warn(
      { requestId: req.id, userId: req.auth!.userId, conversationId },
      "Chat session not found for user",
    );
    sendError(res, "Chat session not found.", 404);
    return;
  }
  logger.info(
    { requestId: req.id, userId: req.auth!.userId, conversationId },
    "Chat session loaded",
  );
  sendSuccess(res, { session });
}

export async function postChat(req: Request, res: Response) {
  const parsed = sendChatSchema.safeParse(req.body);
  if (!parsed.success) {
    logger.warn({ requestId: req.id, userId: req.auth!.userId }, "Chat request failed validation");
    sendError(res, "Provide a valid conversationId and a message up to 8000 characters.", 400);
    return;
  }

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
  sendSuccess(res, result);
}

export async function postChatStream(req: Request, res: Response) {
  const parsed = sendChatSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, "Provide a valid conversationId and a message up to 8000 characters.", 400);
    return;
  }

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  try {
    const result = await streamResponseToMessage({
      ...parsed.data,
      userId: req.auth!.userId,
      requestId: String(req.id),
      onToken: (token) => {
        res.write(`data: ${JSON.stringify({ token })}\n\n`);
      },
    });

    res.write(`event: done\ndata: ${JSON.stringify(result)}\n\n`);
    res.end();
  } catch (error) {
    logger.error({ err: error, requestId: req.id, userId: req.auth!.userId }, "Chat stream failed");
    res.write(
      `event: error\ndata: ${JSON.stringify({
        error:
          error instanceof ChatServiceError
            ? error.message
            : "The AI service could not complete your request. Please try again.",
      })}\n\n`,
    );
    res.end();
  }
}

export async function renameSession(req: Request, res: Response) {
  const conversationId = req.params.conversationId;
  const parsed = renameChatSchema.safeParse(req.body);
  if (typeof conversationId !== "string" || !parsed.success) {
    sendError(res, "Provide a valid conversation ID and title.", 400);
    return;
  }

  const session = await renameUserSession(req.auth!.userId, conversationId, parsed.data.summary);
  if (!session) {
    sendError(res, "Chat session not found.", 404);
    return;
  }
  sendSuccess(res, { session });
}

export async function deleteSession(req: Request, res: Response) {
  const conversationId = req.params.conversationId;
  if (typeof conversationId !== "string") {
    sendError(res, "Invalid chat session ID.", 400);
    return;
  }

  const session = await deleteUserSession(req.auth!.userId, conversationId);
  if (!session) {
    sendError(res, "Chat session not found.", 404);
    return;
  }
  sendNoContent(res);
}
