import { ConversationModel } from "./chat.model";
import { createLogger } from "../../lib/logger";
import type { ChatMessage, ChatSessionSummary } from "./chat.types";

const logger = createLogger("chat.repository");

export async function getRecentMessages(
  userId: string,
  conversationId: string,
  limit: number,
): Promise<ChatMessage[]> {
  logger.debug({ userId, conversationId, limit }, "Loading recent conversation messages");
  const conversation = await ConversationModel.findOne({
    userId,
    conversationId,
  })
    .select({ messages: 1, _id: 0 })
    .lean()
    .exec();

  return conversation?.messages.slice(-limit) ?? [];
}

export async function appendConversationTurn(
  userId: string,
  conversationId: string,
  userMessage: string,
  assistantMessage: string,
) {
  logger.debug({ userId, conversationId }, "Appending conversation turn");
  const summary = userMessage.replace(/\s+/g, " ").trim().slice(0, 140);
  await ConversationModel.updateOne(
    { userId, conversationId },
    {
      $setOnInsert: { userId, conversationId, summary },
      $push: {
        messages: {
          $each: [
            { role: "user", content: userMessage },
            { role: "assistant", content: assistantMessage },
          ],
          $slice: -40,
        },
      },
    },
    { upsert: true },
  ).exec();
}

export async function listUserSessions(userId: string): Promise<ChatSessionSummary[]> {
  logger.debug({ userId }, "Listing user chat sessions");
  return ConversationModel.find({ userId })
    .select({ conversationId: 1, summary: 1, updatedAt: 1, _id: 0 })
    .sort({ updatedAt: -1 })
    .lean()
    .exec();
}

export function getUserSession(userId: string, conversationId: string) {
  logger.debug({ userId, conversationId }, "Loading user chat session");
  return ConversationModel.findOne({ userId, conversationId })
    .select({
      conversationId: 1,
      summary: 1,
      updatedAt: 1,
      messages: 1,
      _id: 0,
    })
    .lean()
    .exec();
}

export async function renameUserSession(userId: string, conversationId: string, summary: string) {
  return ConversationModel.findOneAndUpdate(
    { userId, conversationId },
    { $set: { summary } },
    {
      new: true,
      runValidators: true,
      projection: { conversationId: 1, summary: 1, updatedAt: 1, _id: 0 },
    },
  )
    .lean()
    .exec();
}

export async function deleteUserSession(userId: string, conversationId: string) {
  return ConversationModel.findOneAndDelete({ userId, conversationId }).exec();
}
