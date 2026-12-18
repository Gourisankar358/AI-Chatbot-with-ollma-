import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import {
  getCurrentUser,
  postLogin,
  postLogout,
  postRefresh,
  postRegister,
} from "./auth.controller";

export const authRouter = Router();

authRouter.post("/register", postRegister);
authRouter.post("/login", postLogin);
authRouter.post("/refresh", postRefresh);
authRouter.post("/logout", postLogout);
authRouter.get("/me", authenticate, getCurrentUser);
