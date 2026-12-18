import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import { ChatOllama } from "@langchain/ollama";
import { env } from "../../config/env";
import { createLogger } from "../../lib/logger";
import { appendConversationTurn, getRecentMessages } from "./chat.repository";
import type { SendChatRequest, SendChatResponse } from "./chat.types";

const logger = createLogger("chat.service");

const chatModel = new ChatOllama({
  baseUrl: env.OLLAMA_BASE_URL,
  model: env.OLLAMA_MODEL,
  temperature: 0.4,
});

export async function respondToMessage({
  userId,
  conversationId,
  message,
  requestId,
}: SendChatRequest & {
  userId: string;
  requestId?: string;
}): Promise<SendChatResponse> {
  const history = (await getRecentMessages(userId, conversationId, 20)).map((item) =>
    item.role === "user" ? new HumanMessage(item.content) : new AIMessage(item.content),
  );

  const startedAt = Date.now();
  logger.info(
    { requestId, userId, conversationId, historyLength: history.length },
    "Ollama request started",
  );
  let result;
  try {
    result = await chatModel.invoke([
      new SystemMessage(
        "You are GS, a thoughtful and practical assistant. Be clear, warm, and concise.",
      ),
      ...history,
      new HumanMessage(message),
    ]);
  } catch (error) {
    logger.error({ err: error, requestId, userId, conversationId }, "Ollama request failed");
    throw error;
  }
  const reply =
    typeof result.content === "string" ? result.content : JSON.stringify(result.content);

  await appendConversationTurn(userId, conversationId, message, reply);
  logger.info(
    { requestId, userId, conversationId, durationMs: Date.now() - startedAt },
    "Chat response persisted",
  );

  return { conversationId, reply };
}
