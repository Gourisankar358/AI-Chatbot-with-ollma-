import { RefreshSessionModel, UserModel } from "./auth.model";
import { createLogger } from "../../lib/logger";

const logger = createLogger("auth.repository");

export function findUserByIdentifier(identifier: string) {
  logger.debug("Looking up account by normalized email or phone");
  return UserModel.findOne({
    $or: [{ email: identifier }, { phone: identifier }],
  })
    .select("+passwordHash")
    .exec();
}

export function findUserById(userId: string) {
  logger.debug({ userId }, "Loading account profile");
  return UserModel.findById(userId).select("name email phone").lean().exec();
}

export async function createUser(name: string, email: string, phone: string, passwordHash: string) {
  logger.debug("Creating account record");
  return new UserModel({ name, email, phone, passwordHash }).save();
}

export async function createRefreshSession(userId: string, tokenHash: string, expiresAt: Date) {
  logger.debug({ userId }, "Creating refresh session record");
  await RefreshSessionModel.create({ userId, tokenHash, expiresAt });
}

export function findActiveRefreshSession(userId: string, tokenHash: string) {
  logger.debug({ userId }, "Checking refresh session record");
  return RefreshSessionModel.findOne({
    userId,
    tokenHash,
    expiresAt: { $gt: new Date() },
  })
    .lean()
    .exec();
}

export async function rotateRefreshSession(
  userId: string,
  currentHash: string,
  nextHash: string,
  expiresAt: Date,
) {
  logger.debug({ userId }, "Rotating refresh session record");
  const updated = await RefreshSessionModel.findOneAndUpdate(
    { userId, tokenHash: currentHash, expiresAt: { $gt: new Date() } },
    { $set: { tokenHash: nextHash, expiresAt } },
    { new: true },
  ).exec();

  return updated !== null;
}

export async function deleteRefreshSession(userId: string, tokenHash: string) {
  logger.debug({ userId }, "Revoking refresh session record");
  await RefreshSessionModel.deleteOne({ userId, tokenHash }).exec();
}
