import cors from "cors";
import express from "express";
import { authRouter } from "./routes/auth.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { healthRouter } from "./routes/health.js";

export const app = express();

app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "32kb" }));
app.use("/health", healthRouter);
app.use("/auth", authRouter);

app.use(notFound);
app.use(errorHandler);
