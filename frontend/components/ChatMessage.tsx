"use client";

import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import QuadraticGraph from "./QuadraticGraph";

interface GraphData {
  traces: object[];
  layout: object;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  graphDataList?: GraphData[];
  timestamp: Date;
}

interface ChatMessageProps {
  message: Message;
}

export default function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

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

        {/* Timestamp */}
        <span className="text-xs text-slate-500">
          {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>
    </div>
  );
}
