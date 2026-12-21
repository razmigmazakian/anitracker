import { z } from "zod";
import { sendError } from "./errors.js";

export function validate(schema) {
  return async (req, res, next) => {
    const result = await schema.safeParseAsync(req.body);
    if (!result.success) {
      return sendError(res, 400, "Invalid request body", z.flattenError(result.error));
    }

    req.body = result.data;
    next();
  };
}
