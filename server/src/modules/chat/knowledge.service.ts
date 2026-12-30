import { OllamaEmbeddings } from "@langchain/ollama";
import { env } from "../../config/env";
import { KnowledgeChunkModel } from "./knowledge.model";
import { Types } from "mongoose";

const embeddings = new OllamaEmbeddings({
  baseUrl: env.OLLAMA_BASE_URL,
  model: env.OLLAMA_EMBEDDING_MODEL,
});

function splitIntoChunks(text: string) {
  const words = text.trim().split(/\s+/);
  const chunks: string[] = [];
  let current = "";
  for (const word of words) {
    if (current && `${current} ${word}`.length > 900) {
      chunks.push(current);
      current = current.slice(Math.max(0, current.length - 120));
    }
    current = current ? `${current} ${word}` : word;
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function addKnowledge(userId: string, source: string, text: string) {
  const chunks = splitIntoChunks(text);
  const vectors = await embeddings.embedDocuments(chunks);
  await KnowledgeChunkModel.insertMany(
    chunks.map((content, index) => ({
      userId,
      source,
      content,
      embedding: vectors[index],
      chunkIndex: index,
    })),
  );
  return { source, chunks: chunks.length };
}

export async function retrieveKnowledge(userId: string, query: string) {
  const vector = await embeddings.embedQuery(query);
  const matches = await KnowledgeChunkModel.aggregate<{
    source: string;
    content: string;
    score: number;
  }>([
    {
      $vectorSearch: {
        index: env.MONGODB_VECTOR_INDEX,
        path: "embedding",
        queryVector: vector,
        numCandidates: 100,
        limit: 4,
        filter: { userId: new Types.ObjectId(userId) },
      },
    },
    { $project: { _id: 0, source: 1, content: 1, score: { $meta: "vectorSearchScore" } } },
  ]).exec();
  if (matches.length) return matches;

  // Atlas can return no hits for very short questions. Score the user's
  // stored chunks locally as a fallback so those questions still get context.
  const candidates = await KnowledgeChunkModel.find({ userId })
    .select({ source: 1, content: 1, embedding: 1, _id: 0 })
    .lean()
    .exec();
  const queryTerms = new Set(query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);
  const fallback = candidates
    .map((item) => {
      let dot = 0;
      let queryNorm = 0;
      let itemNorm = 0;
      for (let index = 0; index < vector.length; index += 1) {
        dot += vector[index] * item.embedding[index];
        queryNorm += vector[index] ** 2;
        itemNorm += item.embedding[index] ** 2;
      }
      const semantic = dot / (Math.sqrt(queryNorm * itemNorm) || 1);
      const body = item.content.toLowerCase();
      const keywordHits = [...queryTerms].filter((term) => body.includes(term)).length;
      return { source: item.source, content: item.content, score: semantic + keywordHits * 0.15 };
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, 4);
  return fallback;
}
