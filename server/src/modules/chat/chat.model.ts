import { model, Schema, Types } from "mongoose";
import type { ChatMessage, ChatRole } from "./chat.types";

interface ConversationDocument {
  userId: Types.ObjectId;
  conversationId: string;
  summary: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<ChatMessage>(
  {
    role: {
      type: String,
      enum: ["user", "assistant"] satisfies ChatRole[],
      required: true,
    },
    content: { type: String, required: true, maxlength: 8000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const conversationSchema = new Schema<ConversationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    conversationId: { type: String, required: true },
    summary: { type: String, required: true, maxlength: 140 },
    messages: { type: [messageSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

conversationSchema.index({ userId: 1, conversationId: 1 }, { unique: true });
conversationSchema.index({ userId: 1, updatedAt: -1 });

export const ConversationModel = model<ConversationDocument>("Conversation", conversationSchema);
