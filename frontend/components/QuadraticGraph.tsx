"use client";

import dynamic from "next/dynamic";
import type { Data, Layout } from "plotly.js";

// Dynamically import Plotly to avoid SSR issues
const Plot = dynamic(() => import("react-plotly.js"), { ssr: false });

interface GraphData {
  traces: Data[];
  layout: Partial<Layout>;
}

interface QuadraticGraphProps {
  graphData: GraphData;
}

export default function QuadraticGraph({ graphData }: QuadraticGraphProps) {
  const { traces, layout } = graphData;

  const mergedLayout: Partial<Layout> = {
    ...layout,
    autosize: true,
    margin: { l: 50, r: 20, t: 50, b: 50 },
    paper_bgcolor: "#0f172a",
    plot_bgcolor: "#1e293b",
    font: { color: "#cbd5e1", family: "ui-monospace, monospace" },
    xaxis: {
      ...(layout?.xaxis as object),
      gridcolor: "#334155",
      zerolinecolor: "#475569",
      zerolinewidth: 1.5,
      color: "#94a3b8",
    },
    yaxis: {
      ...(layout?.yaxis as object),
      gridcolor: "#334155",
      zerolinecolor: "#475569",
      zerolinewidth: 1.5,
      color: "#94a3b8",
    },
    legend: {
      bgcolor: "rgba(15,23,42,0.85)",
      bordercolor: "#334155",
      borderwidth: 1,
      font: { color: "#cbd5e1" },
    },
  };

  return (
    <div className="mt-4 rounded-xl border border-slate-700 overflow-hidden shadow-2xl">
      <Plot
        data={traces as Data[]}
        layout={mergedLayout}
        config={{
          displayModeBar: true,
          modeBarButtonsToRemove: ["lasso2d", "select2d"],
          displaylogo: false,
          responsive: true,
        }}
        style={{ width: "100%", minHeight: 420 }}
        useResizeHandler
      />
    </div>
  );
}
