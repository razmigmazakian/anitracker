import { Prisma } from "@prisma/client";

export function sendError(res, status, message, details) {
  return res.status(status).json({ error: { message, details } });
}

export function notFound(_req, res) {
  return sendError(res, 404, "Route not found");
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);

  if (error.type === "entity.parse.failed") {
    return sendError(res, 400, "Invalid JSON body");
  }
  if (error.type === "entity.too.large") {
    return sendError(res, 413, "Request body too large");
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return sendError(res, 409, "Record already exists");
    if (error.code === "P2025") return sendError(res, 404, "Record not found");
  }
  return sendError(res, 500, "Internal server error");
}
