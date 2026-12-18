export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
  createdAt: Date;
}

export interface SendChatRequest {
  conversationId: string;
  message: string;
}

export interface SendChatResponse {
  conversationId: string;
  reply: string;
}

export interface ChatSessionSummary {
  conversationId: string;
  summary: string;
  updatedAt: Date;
}
