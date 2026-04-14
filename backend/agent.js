/**
 * QuadBot agent: NVIDIA Integrate /v1/chat/completions via axios (streaming + Kimi thinking), same shape as NVIDIA samples.
 * Tools run locally; results are sent back as tool messages.
 */
import axios from "axios";
import { solveQuadraticTool, analyzeParabolaTool, findQuadraticFromPointsTool } from "./tools/quadraticSolver.js";
import { solveQuadraticSystemTool, quadraticInequalityTool } from "./tools/systemSolver.js";
import { graphQuadraticsTool } from "./tools/graphTool.js";

const SYSTEM_PROMPT = `You are QuadBot, an expert mathematics assistant specializing in quadratic equations, parabolas, and systems of quadratic equations.

You have access to these tools:
- solve_quadratic: Solve ax^2 + bx + c = 0
- analyze_parabola: Analyze y = ax^2 + bx + c
- find_quadratic_from_points: Find a quadratic that passes through three points
- solve_quadratic_system: Find intersection points of two curves
- solve_quadratic_inequality: Solve quadratic inequalities
- graph_quadratics: Generate graph data

Rules:
1. Always call the appropriate tool instead of solving quadratic problems from memory.
2. If the user asks to graph, plot, visualize, or see a curve, call graph_quadratics.
3. If the user asks for intersections of curves, call solve_quadratic_system and graph_quadratics together.
4. Explain the math clearly and format numerical results to 4-6 significant figures.
5. Mention the tool results clearly in the final answer.`;

const toolRegistry = [
  solveQuadraticTool,
  analyzeParabolaTool,
  findQuadraticFromPointsTool,
  solveQuadraticSystemTool,
  quadraticInequalityTool,
  graphQuadraticsTool,
];

const toolsByName = new Map(toolRegistry.map((tool) => [tool.name, tool]));

function extractTextContent(content) {
  if (typeof content === "string") {
    return content;
  }

  if (!Array.isArray(content)) {
    return "";
  }

  return content
    .map((part) => {
      if (typeof part === "string") {
        return part;
      }
      if (part?.type === "text" && typeof part.text === "string") {
        return part.text;
      }
      return "";
    })
    .filter(Boolean)
    .join("\n");
}

function safeParseJson(value) {
  if (typeof value !== "string") {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function nvidiaChatCompletionsUrl() {
  const base = (process.env.NVIDIA_BASE_URL ?? "https://integrate.api.nvidia.com/v1").replace(/\/$/, "");
  return `${base}/chat/completions`;
}

/** Kimi on Integrate expects `chat_template_kwargs.thinking` (NVIDIA samples). */
function kimiThinkingKwargs(model) {
  if (process.env.NVIDIA_KIMI_THINKING === "false") {
    return undefined;
  }
  const id = (model || "").toLowerCase();
  if (!id.includes("kimi")) {
    return undefined;
  }
  return { thinking: true };
}

function streamToString(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (c) => chunks.push(c));
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    stream.on("error", reject);
  });
}

function httpErrorDetail(status, body) {
  let detail = (body || "").trim();
  try {
    const parsed = JSON.parse(body);
    detail =
      parsed?.error?.message ??
      parsed?.message ??
      (typeof parsed?.error === "string" ? parsed.error : null) ??
      detail;
  } catch {
    /* raw */
  }
  return `${status} ${detail}`.trim();
}

/** Reassemble OpenAI-style SSE into a single completion object (for tool_calls + content). */
function consumeSseStream(stream) {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const acc = { content: "", tool_calls: {} };

    function processLine(line) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(":")) return;
      if (!trimmed.startsWith("data:")) return;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") return;
      let json;
      try {
        json = JSON.parse(data);
      } catch {
        return;
      }
      const delta = json.choices?.[0]?.delta;
      if (!delta) return;
      if (typeof delta.content === "string") acc.content += delta.content;
      if (Array.isArray(delta.tool_calls)) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index ?? 0;
          if (!acc.tool_calls[idx]) {
            acc.tool_calls[idx] = {
              id: tc.id || "",
              type: tc.type || "function",
              function: { name: "", arguments: "" },
            };
          }
          if (tc.id) acc.tool_calls[idx].id = tc.id;
          if (tc.function?.name) acc.tool_calls[idx].function.name += tc.function.name;
          if (tc.function?.arguments) acc.tool_calls[idx].function.arguments += tc.function.arguments;
        }
      }
    }

    stream.on("data", (chunk) => {
      buffer += chunk.toString();
      let nl;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        processLine(line);
      }
    });
    stream.on("end", () => {
      if (buffer.trim()) processLine(buffer);
      const sorted = Object.keys(acc.tool_calls)
        .map(Number)
        .sort((a, b) => a - b)
        .map((i) => acc.tool_calls[i])
        .filter((tc) => tc.function?.name);
      resolve({
        choices: [
          {
            message: {
              role: "assistant",
              content: acc.content.length ? acc.content : null,
              ...(sorted.length ? { tool_calls: sorted } : {}),
            },
          },
        ],
      });
    });
    stream.on("error", reject);
  });
}

async function callNvidiaChat(messages, tools) {
  const model = process.env.NVIDIA_MODEL ?? "moonshotai/kimi-k2.5";
  const stream = process.env.NVIDIA_STREAM !== "false";
  const thinking = kimiThinkingKwargs(model);

  const payload = {
    model,
    messages,
    tools,
    tool_choice: "auto",
    temperature: Number(process.env.NVIDIA_TEMPERATURE ?? 1),
    top_p: Number(process.env.NVIDIA_TOP_P ?? 1),
    max_tokens: Number(process.env.NVIDIA_MAX_TOKENS ?? 16384),
    stream,
  };

  if (thinking) {
    payload.chat_template_kwargs = thinking;
  }

  const url = nvidiaChatCompletionsUrl();
  const apiKey = process.env.NVIDIA_API_KEY;

  if (!stream) {
    const response = await axios.post(url, payload, {
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      validateStatus: () => true,
    });
    if (response.status >= 400) {
      throw new Error(httpErrorDetail(response.status, typeof response.data === "string" ? response.data : JSON.stringify(response.data)));
    }
    return response.data;
  }

  const response = await axios.post(url, payload, {
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      Authorization: `Bearer ${apiKey}`,
    },
    responseType: "stream",
    validateStatus: () => true,
  });

  if (response.status >= 400) {
    const errBody = await streamToString(response.data);
    throw new Error(httpErrorDetail(response.status, errBody));
  }

  return consumeSseStream(response.data);
}

function buildToolDefinitions() {
  return toolRegistry.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
}

export function createQuadraticAgent() {
  return {
    tools: buildToolDefinitions(),
  };
}

export async function runAgent(agent, userMessage, _sessionId) {
  const conversation = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: userMessage },
  ];

  const toolCalls = [];
  const graphDataList = [];

  for (let step = 0; step < 6; step += 1) {
    const completion = await callNvidiaChat(conversation, agent.tools);
    const message = completion?.choices?.[0]?.message;

    if (!message) {
      throw new Error("NVIDIA NIM returned an empty response.");
    }

    const normalizedAssistantMessage = {
      role: "assistant",
      content: message.content ?? "",
    };

    if (Array.isArray(message.tool_calls) && message.tool_calls.length > 0) {
      normalizedAssistantMessage.tool_calls = message.tool_calls.map((toolCall) => ({
        id: toolCall.id,
        type: toolCall.type ?? "function",
        function: {
          name: toolCall.function?.name,
          arguments: toolCall.function?.arguments ?? "{}",
        },
      }));
    }

    conversation.push(normalizedAssistantMessage);

    if (!Array.isArray(message.tool_calls) || message.tool_calls.length === 0) {
      return {
        content: extractTextContent(message.content),
        graphDataList,
        toolCalls,
      };
    }

    for (const modelToolCall of message.tool_calls) {
      const toolName = modelToolCall.function?.name;
      const tool = toolsByName.get(toolName);

      if (!tool) {
        throw new Error(`Unknown tool requested by model: ${toolName}`);
      }

      const rawArgs = modelToolCall.function?.arguments ?? "{}";
      let parsedArgs;
      try {
        parsedArgs = JSON.parse(rawArgs);
      } catch {
        throw new Error(`Invalid tool arguments for ${toolName}: ${rawArgs}`);
      }

      const rawOutput = await tool.execute(parsedArgs);
      const parsedOutput = safeParseJson(rawOutput);

      toolCalls.push({
        id: modelToolCall.id,
        name: toolName,
        input: parsedArgs,
        output: parsedOutput ?? rawOutput,
      });

      if (toolName === "graph_quadratics" && parsedOutput?.graphData) {
        graphDataList.push(parsedOutput.graphData);
      }

      conversation.push({
        role: "tool",
        tool_call_id: modelToolCall.id,
        content: typeof rawOutput === "string" ? rawOutput : JSON.stringify(rawOutput),
      });
    }
  }

  throw new Error("NVIDIA NIM did not produce a final answer after the tool loop.");
}
