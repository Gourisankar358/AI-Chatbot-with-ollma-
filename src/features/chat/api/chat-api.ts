import { apiClient } from "@/features/auth/api/api-client";
import type {
  ChatSessionDetail,
  ChatSessionSummary,
  SendMessageInput,
  SendMessageResponse,
} from "../types/chat";

export async function sendChatMessage(input: SendMessageInput): Promise<SendMessageResponse> {
  const response = await apiClient.post<SendMessageResponse>("/chat", input);
  return response.data;
}

export async function listChatSessions() {
  const response = await apiClient.get<{ sessions: ChatSessionSummary[] }>("/chat/sessions");
  return response.data;
}

export async function getChatSession(conversationId: string) {
  const response = await apiClient.get<{ session: ChatSessionDetail }>(
    `/chat/sessions/${encodeURIComponent(conversationId)}`,
  );
  return response.data;
}
