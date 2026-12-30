import { apiClient } from "@/features/auth/api/api-client";
import { apiBaseUrl } from "@/features/auth/api/auth-api";
import type {
  ChatSessionDetail,
  ChatSessionSummary,
  SendMessageInput,
  SendMessageResponse,
} from "../types/chat";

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

export async function sendChatMessageStream(
  input: SendMessageInput,
  accessToken: string,
  onToken: (token: string) => void,
): Promise<SendMessageResponse> {
  const response = await fetch(`${apiBaseUrl}/chat/stream`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    let message = "Unable to generate a chat response.";
    try {
      const body = await response.json();
      if (typeof body.error === "string") message = body.error;
    } catch {}
    throw new Error(message);
  }
  if (!response.body) throw new Error("Streaming is not supported by this browser.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";

    for (const event of events) {
      const lines = event.split("\n");
      let eventName = "message";
      let data = "";

      for (const line of lines) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        if (line.startsWith("data:")) data += line.slice(5).trim();
      }

      if (!data) continue;
      const payload = JSON.parse(data);
      if (eventName === "error") throw new Error(payload.error ?? "Unable to stream a response.");
      if (eventName === "done") return payload as SendMessageResponse;
      if (typeof payload.token === "string") onToken(payload.token);
    }
  }

  throw new Error("The chat stream ended before the response completed.");
}

export async function renameChatSession(conversationId: string, summary: string) {
  const response = await apiClient.patch<{ session: ChatSessionSummary }>(
    `/chat/sessions/${encodeURIComponent(conversationId)}`,
    { summary },
  );
  return response.data;
}

export async function deleteChatSession(conversationId: string) {
  await apiClient.delete(`/chat/sessions/${encodeURIComponent(conversationId)}`);
}

export async function addKnowledgeSource(input: { source: string; text: string }) {
  const response = await apiClient.post<{ source: string; chunks: number }>(
    "/chat/knowledge",
    input,
  );
  return response.data;
}

export async function uploadKnowledgeFile(file: File) {
  const body = new FormData();
  body.set("file", file);
  const response = await apiClient.post<{ source: string; chunks: number }>(
    "/chat/knowledge/upload",
    body,
  );
  return response.data;
}
