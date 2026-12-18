import mongoose from "mongoose";
import { createLogger } from "../lib/logger";
import { env } from "./env";

const logger = createLogger("database");

export async function connectDatabase() {
  logger.info("Connecting to MongoDB");
  await mongoose.connect(env.MONGODB_URI);
  logger.info("MongoDB connection established");
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  logger.info("MongoDB connection closed");
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}
