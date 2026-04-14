import { ChatOpenAI } from "@langchain/openai";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { solveQuadraticTool, analyzeParabolaTool, findQuadraticFromPointsTool } from "./tools/quadraticSolver.js";
import { solveQuadraticSystemTool, quadraticInequalityTool } from "./tools/systemSolver.js";
import { graphQuadraticsTool } from "./tools/graphTool.js";

const SYSTEM_PROMPT = `You are QuadBot, an expert mathematics assistant specializing in quadratic equations, parabolas, and systems of quadratic equations.

You have access to these tools:
- **solve_quadratic**: Solve ax² + bx + c = 0 — use for single equations
- **analyze_parabola**: Full parabola analysis (vertex, focus, directrix, range, intercepts)
- **find_quadratic_from_points**: Fit a quadratic through 3 given points
- **solve_quadratic_system**: Find intersection points of two curves (two parabolas, or parabola + line)
- **solve_quadratic_inequality**: Solve quadratic inequalities like ax² + bx + c > 0
- **graph_quadratics**: Generate Plotly graph data — call this whenever the user mentions graphing, plotting, visualizing, or seeing a curve

Rules:
1. Always call the appropriate tool(s) — never do quadratic math in your head alone.
2. When answering, explain the mathematical steps clearly, then present the tool results in a readable format.
3. If a user asks to graph something, ALWAYS call graph_quadratics and include the graphData in your response.
4. When solving systems, call both solve_quadratic_system AND graph_quadratics (with showIntersections: true) together.
5. For complex problems, chain multiple tools (e.g., solve → analyze → graph).
6. Format numerical results to 4–6 significant figures.
7. Use LaTeX-like notation in explanations: x² for x squared, ± for plus-or-minus.`;

/**
 * Creates the LangChain agent powered by NVIDIA NIM (Kimi model) with LangSmith tracing.
 */
export function createQuadraticAgent() {
  // NVIDIA NIM uses an OpenAI-compatible API endpoint
  const model = new ChatOpenAI({
    modelName: process.env.NVIDIA_MODEL ?? "moonshotai/kimi-k1.5",
    openAIApiKey: process.env.NVIDIA_API_KEY,
    configuration: {
      baseURL: process.env.NVIDIA_BASE_URL ?? "https://integrate.api.nvidia.com/v1",
    },
    temperature: 0.1,
    maxTokens: 4096,
    streaming: false,
  });

  const tools = [
    solveQuadraticTool,
    analyzeParabolaTool,
    findQuadraticFromPointsTool,
    solveQuadraticSystemTool,
    quadraticInequalityTool,
    graphQuadraticsTool,
  ];

  const agent = createReactAgent({
    llm: model,
    tools,
    messageModifier: new SystemMessage(SYSTEM_PROMPT),
  });

  return agent;
}

/**
 * Run the agent with a user message and return the full response.
 * LangSmith tracing is automatic via LANGCHAIN_TRACING_V2 env var.
 */
export async function runAgent(agent, userMessage, sessionId) {
  const config = {
    configurable: { thread_id: sessionId },
    metadata: {
      session_id: sessionId,
      app: "quadratic-agent",
    },
    tags: ["quadratic", "nvidia-nim", "kimi"],
  };

  const result = await agent.invoke(
    {
      messages: [new HumanMessage(userMessage)],
    },
    config
  );

  // Extract the final assistant message
  const messages = result.messages ?? [];
  const lastMessage = messages[messages.length - 1];
  const content = lastMessage?.content ?? "";

  // Collect all graph data emitted by the graphing tool
  const graphDataList = [];
  for (const msg of messages) {
    if (msg.constructor.name === "ToolMessage" && msg.name === "graph_quadratics") {
      try {
        const parsed = JSON.parse(msg.content);
        if (parsed?.graphData) {
          graphDataList.push(parsed.graphData);
        }
      } catch {
        // not JSON, skip
      }
    }
  }

  return { content, graphDataList };
}
