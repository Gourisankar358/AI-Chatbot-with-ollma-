import { Router } from "express";
import { getSession, getSessions, postChat } from "./chat.controller";

export const chatRouter = Router();

chatRouter.get("/sessions", getSessions);
chatRouter.get("/sessions/:conversationId", getSession);
chatRouter.post("/", postChat);
