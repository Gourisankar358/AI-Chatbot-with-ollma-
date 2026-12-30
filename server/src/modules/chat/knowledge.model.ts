import { model, Schema, Types } from "mongoose";

interface KnowledgeChunk {
  userId: Types.ObjectId;
  source: string;
  content: string;
  embedding: number[];
  chunkIndex: number;
  createdAt: Date;
}

const knowledgeSchema = new Schema<KnowledgeChunk>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    source: { type: String, required: true, maxlength: 160 },
    content: { type: String, required: true, maxlength: 1200 },
    embedding: { type: [Number], required: true },
    chunkIndex: { type: Number, required: true },
  },
  { timestamps: true, versionKey: false },
);

knowledgeSchema.index({ userId: 1, createdAt: -1 });

export const KnowledgeChunkModel = model<KnowledgeChunk>("KnowledgeChunk", knowledgeSchema);
