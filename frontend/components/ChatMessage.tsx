"use client";

import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import QuadraticGraph from "./QuadraticGraph";

interface GraphData {
  traces: object[];
  layout: object;
}

interface ToolCall {
  id: string;
  name: string;
  input: unknown;
  output: unknown;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  graphDataList?: GraphData[];
  toolCalls?: ToolCall[];
  timestamp: Date;
}

interface ChatMessageProps {
  message: Message;
}

const TRACE_ARRAY_PREVIEW_MAX = 16;
const TRACE_HEAD = 4;
const TRACE_TAIL = 4;

/** Shorten huge Plotly x/y arrays in tool output — chart uses full graphDataList, not this panel. */
function compactTraceForToolPanel(trace: Record<string, unknown>): Record<string, unknown> {
  const out = { ...trace };
  for (const key of ["x", "y"] as const) {
    const arr = out[key];
    if (!Array.isArray(arr) || arr.length <= TRACE_ARRAY_PREVIEW_MAX) continue;
    out[key] = {
      _truncated: true,
      length: arr.length,
      head: arr.slice(0, TRACE_HEAD),
      tail: arr.slice(-TRACE_TAIL),
    };
  }
  return out;
}

function compactToolOutputForDisplay(toolName: string, value: unknown): unknown {
  if (toolName !== "graph_quadratics" || value == null || typeof value !== "object") {
    return value;
  }
  const v = value as Record<string, unknown>;
  const gd = v.graphData;
  if (!gd || typeof gd !== "object") return value;
  const traces = (gd as { traces?: unknown[] }).traces;
  if (!Array.isArray(traces)) return value;
  return {
    ...v,
    graphData: {
      ...(gd as object),
      traces: traces.map((tr) =>
        tr && typeof tr === "object" && !Array.isArray(tr)
          ? compactTraceForToolPanel(tr as Record<string, unknown>)
          : tr
      ),
    },
  };
}

export default function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";
  const formatToolPayload = (toolName: string, value: unknown) => {
    if (value == null) return "null";
    if (typeof value === "string") return value;
    const forDisplay = compactToolOutputForDisplay(toolName, value);
    try {
      return JSON.stringify(forDisplay, null, 2);
    } catch {
      return String(value);
    }
  };

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {/* Avatar */}
      <div
        className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
          isUser
            ? "bg-indigo-600 text-white"
            : "bg-emerald-600 text-white"
        }`}
      >
        {isUser ? "U" : "Q"}
      </div>

      {/* Bubble */}
      <div className={`flex flex-col gap-2 max-w-[85%] ${isUser ? "items-end" : "items-start"}`}>
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
            isUser
              ? "bg-indigo-600 text-white rounded-tr-sm"
              : "bg-slate-800 text-slate-100 rounded-tl-sm border border-slate-700"
          }`}
        >
          {isUser ? (
            <p>{message.content}</p>
          ) : (
            <div className="prose prose-invert prose-sm max-w-none">
              <ReactMarkdown
                remarkPlugins={[remarkMath]}
                rehypePlugins={[rehypeKatex]}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Graphs (one per graph_quadratics tool call) */}
        {!isUser && message.graphDataList && message.graphDataList.length > 0 && (
          <div className="w-full space-y-3">
            {message.graphDataList.map((gd, idx) => (
              <QuadraticGraph key={idx} graphData={gd as Parameters<typeof QuadraticGraph>[0]["graphData"]} />
            ))}
          </div>
        )}

        {!isUser && message.toolCalls && message.toolCalls.length > 0 && (
          <div className="w-full space-y-2">
            {message.toolCalls.map((toolCall, idx) => (
              <details
                key={toolCall.id ?? `${toolCall.name}-${idx}`}
                open
                className="rounded-2xl border border-slate-700 bg-slate-900/80 overflow-hidden"
              >
                <summary className="cursor-pointer list-none px-4 py-3 text-xs font-semibold tracking-wide text-cyan-300 uppercase flex items-center justify-between gap-3">
                  <span>{toolCall.name}</span>
                  <span className="text-slate-500 normal-case text-[11px]">Tool call #{idx + 1}</span>
                </summary>
                <div className="border-t border-slate-800 px-4 py-3 space-y-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                      Input
                    </div>
                    <pre className="text-xs text-slate-200 whitespace-pre-wrap break-words rounded-xl bg-slate-950 px-3 py-2 border border-slate-800">
                      {formatToolPayload(toolCall.name, toolCall.input)}
                    </pre>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                      Output
                    </div>
                    <pre className="text-xs text-slate-200 whitespace-pre-wrap break-words rounded-xl bg-slate-950 px-3 py-2 border border-slate-800">
                      {formatToolPayload(toolCall.name, toolCall.output)}
                    </pre>
                  </div>
                </div>
              </details>
            ))}
          </div>
        )}

        {/* Timestamp */}
        <span className="text-xs text-slate-500">
          {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>
    </div>
  );
}
