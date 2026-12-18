export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export type SendMessageInput = {
  conversationId: string;
  message: string;
};

export type SendMessageResponse = {
  conversationId: string;
  reply: string;
};

export type ChatSessionSummary = {
  conversationId: string;
  summary: string;
  updatedAt: string;
};

export type ChatSessionDetail = ChatSessionSummary & {
  messages: Array<Pick<ChatMessage, "role" | "content"> & { createdAt: string }>;
};
