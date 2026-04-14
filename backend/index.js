import "dotenv/config";
import express from "express";
import cors from "cors";
import { createQuadraticAgent, runAgent } from "./agent.js";

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:3000" }));
app.use(express.json({ limit: "2mb" }));

// Validate required env vars on startup
const required = ["NVIDIA_API_KEY"];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`[startup] Missing required environment variables: ${missing.join(", ")}`);
  console.error("Set them in backend/.env before starting.");
  process.exit(1);
}

// Create the agent once at startup (reused across requests)
let agent;
try {
  agent = createQuadraticAgent();
  console.log("[startup] Quadratic agent initialized.");
  console.log(`[startup] Model: ${process.env.NVIDIA_MODEL ?? "moonshotai/kimi-k2.5"}`);
} catch (err) {
  console.error("[startup] Failed to create agent:", err.message);
  process.exit(1);
}

/**
 * POST /api/chat
 * Body: { message: string, sessionId?: string }
 * Response: { content: string, graphDataList: PlotlyData[], toolCalls: ToolCall[] }
 */
app.post("/api/chat", async (req, res) => {
  const { message, sessionId } = req.body;

  if (!message || typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "message is required and must be a non-empty string." });
  }

  const sid = sessionId ?? `session-${Date.now()}`;
  const start = Date.now();
  console.log(`[chat] session=${sid} message="${message.slice(0, 80)}..."`);

  try {
    const { content, graphDataList, toolCalls } = await runAgent(agent, message.trim(), sid);
    const elapsed = Date.now() - start;
    console.log(
      `[chat] session=${sid} done in ${elapsed}ms, graphs=${graphDataList.length}, tools=${toolCalls.length}`
    );
    return res.json({ content, graphDataList, toolCalls });
  } catch (err) {
    console.error(`[chat] session=${sid} error:`, err.message);
    let details = process.env.NODE_ENV !== "production" ? err.message : undefined;
    if (details && /404|model not found|page not found/i.test(String(details))) {
      details +=
        " — Confirm NVIDIA_MODEL matches a model your key can use (default: moonshotai/kimi-k2.5). List: GET https://integrate.api.nvidia.com/v1/models";
    }
    return res.status(500).json({
      error: "Agent error",
      details,
    });
  }
});

/**
 * GET /api/health
 */
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    model: process.env.NVIDIA_MODEL ?? "moonshotai/kimi-k2.5",
    timestamp: new Date().toISOString(),
  });
});

app.listen(PORT, () => {
  console.log(`[server] Backend running on http://localhost:${PORT}`);
});
