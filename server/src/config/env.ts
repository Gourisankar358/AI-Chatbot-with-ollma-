import "dotenv/config";
import { randomBytes } from "node:crypto";
import { z } from "zod";

const envSchema = z.object({
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
  MONGODB_URI: z
    .string()
    .min(1)
    .default(
      "mongodb+srv://gouriatlantistech_db_user:TkJFS2zghvV0CWyQ@cluster0.ifwebmx.mongodb.net/gs",
    ),
  OLLAMA_BASE_URL: z.string().url().default("http://127.0.0.1:11434"),
  OLLAMA_MODEL: z.string().min(1).default("llama3.2"),
  OLLAMA_EMBEDDING_MODEL: z.string().min(1).default("nomic-embed-text"),
  MONGODB_VECTOR_INDEX: z.string().min(1).default("knowledge_vector_index"),
  OLLAMA_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(600_000).default(120_000),
  ACCESS_TOKEN_SECRET: z.string().min(32).optional(),
  REFRESH_TOKEN_SECRET: z.string().min(32).optional(),
});

const parsedEnv = envSchema.parse(process.env);

function resolveTokenSecret(value: string | undefined, variableName: string) {
  if (value && !value.startsWith("replace-this-")) return value;
  if (parsedEnv.NODE_ENV === "production") {
    throw new Error(
      `[GS API][config] ${variableName} must be set to a unique secret of at least 32 characters in production.`,
    );
  }
  return randomBytes(48).toString("base64url");
}

export const env = {
  ...parsedEnv,
  ACCESS_TOKEN_SECRET: resolveTokenSecret(parsedEnv.ACCESS_TOKEN_SECRET, "ACCESS_TOKEN_SECRET"),
  REFRESH_TOKEN_SECRET: resolveTokenSecret(parsedEnv.REFRESH_TOKEN_SECRET, "REFRESH_TOKEN_SECRET"),
};
