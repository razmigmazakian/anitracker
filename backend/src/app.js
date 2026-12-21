import cors from "cors";
import express from "express";
import { healthRouter } from "./routes/health.js";

export const app = express();

app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "32kb" }));
app.use("/health", healthRouter);
