import type { Response } from "express";

export function sendSuccess<T>(res: Response, data: T, statusCode = 200): void {
  res.status(statusCode).json(data);
}

export function sendError(res: Response, message: string, statusCode: number): void {
  res.status(statusCode).json({ error: message });
}

export function sendNoContent(res: Response): void {
  res.status(204).end();
}
