import type { Request, RequestHandler, Response } from "express";

type AsyncController = (req: Request, res: Response) => Promise<void>;

export function asyncHandler(handler: AsyncController): RequestHandler {
  return (req, res, next) => {
    Promise.resolve()
      .then(() => handler(req, res))
      .catch(next);
  };
}
