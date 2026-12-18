import { z } from "zod";

export const sendChatSchema = z.object({
  conversationId: z.string().uuid(),
  message: z.string().trim().min(1).max(8000),
});
