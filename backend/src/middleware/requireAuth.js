import { verifyToken } from "../lib/token.js";
import { sendError } from "./errors.js";

export function requireAuth(req, res, next) {
  const match = /^Bearer +([^\s]+)$/i.exec(req.get("Authorization") ?? "");
  const userId = match && verifyToken(match[1]);
  if (!userId) return sendError(res, 401, "Authentication required");

  req.userId = userId;
  next();
}
