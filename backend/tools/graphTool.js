import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";

const curveSchema = z.object({
  a: z.number().describe("x² coefficient"),
  b: z.number().describe("x coefficient"),
  c: z.number().describe("constant term"),
  label: z.string().optional().describe("Label for this curve in the graph legend"),
  color: z.string().optional().describe("CSS color string for this curve"),
});

/**
 * Generates graph data (x/y arrays) for one or more quadratic curves.
 * The frontend reads this JSON and renders it via Plotly.
 */
export const graphQuadraticsTool = new DynamicStructuredTool({
  name: "graph_quadratics",
  description:
    "Generate graph data for one or more quadratic curves y = ax² + bx + c. " +
    "Returns arrays of x and y values that the frontend will render as a Plotly chart. " +
    "Always call this tool when the user wants to see a graph or plot. " +
    "You can pass multiple curves to compare them on the same graph.",
  schema: z.object({
    curves: z
      .array(curveSchema)
      .min(1)
      .max(6)
      .describe("Array of quadratic curves to graph"),
    xMin: z
      .number()
      .optional()
      .default(-10)
      .describe("Minimum x value for the graph range"),
    xMax: z
      .number()
      .optional()
      .default(10)
      .describe("Maximum x value for the graph range"),
    points: z
      .number()
      .optional()
      .default(300)
      .describe("Number of sample points (higher = smoother curve)"),
    showVertices: z
      .boolean()
      .optional()
      .default(true)
      .describe("Whether to highlight the vertex of each parabola"),
    showRoots: z
      .boolean()
      .optional()
      .default(true)
      .describe("Whether to highlight real roots (x-intercepts) on the graph"),
    showIntersections: z
      .boolean()
      .optional()
      .default(false)
      .describe("Whether to highlight intersection points between curves"),
  }),
  func: async ({
    curves,
    xMin = -10,
    xMax = 10,
    points = 300,
    showVertices = true,
    showRoots = true,
    showIntersections = false,
  }) => {
    const defaultColors = [
      "#6366f1", "#f43f5e", "#10b981", "#f59e0b", "#06b6d4", "#8b5cf6",
    ];

    const step = (xMax - xMin) / (points - 1);
    const traces = [];

    curves.forEach((curve, idx) => {
      const { a, b, c } = curve;
      const label = curve.label ?? `y = ${a}x² ${b >= 0 ? "+" : ""}${b}x ${c >= 0 ? "+" : ""}${c}`;
      const color = curve.color ?? defaultColors[idx % defaultColors.length];

      // Main curve
      const xs = Array.from({ length: points }, (_, i) => +(xMin + i * step).toFixed(6));
      const ys = xs.map((x) => +(a * x * x + b * x + c).toFixed(6));

      traces.push({
        type: "scatter",
        mode: "lines",
        name: label,
        x: xs,
        y: ys,
        line: { color, width: 2.5 },
      });

      if (showVertices) {
        const vx = -b / (2 * a);
        const vy = c - (b * b) / (4 * a);
        if (vx >= xMin && vx <= xMax) {
          traces.push({
            type: "scatter",
            mode: "markers+text",
            name: `Vertex (${vx.toFixed(3)}, ${vy.toFixed(3)})`,
            x: [+vx.toFixed(6)],
            y: [+vy.toFixed(6)],
            text: [`V(${vx.toFixed(2)}, ${vy.toFixed(2)})`],
            textposition: "top center",
            marker: { color, size: 10, symbol: "diamond" },
            showlegend: true,
          });
        }
      }

      if (showRoots) {
        const disc = b * b - 4 * a * c;
        if (disc >= 0) {
          const sqrtD = Math.sqrt(disc);
          const rootXs = disc === 0
            ? [-b / (2 * a)]
            : [(-b + sqrtD) / (2 * a), (-b - sqrtD) / (2 * a)];
          const visibleRoots = rootXs.filter((x) => x >= xMin && x <= xMax);
          if (visibleRoots.length > 0) {
            traces.push({
              type: "scatter",
              mode: "markers+text",
              name: `Roots of ${label}`,
              x: visibleRoots.map((x) => +x.toFixed(6)),
              y: visibleRoots.map(() => 0),
              text: visibleRoots.map((x) => `(${x.toFixed(2)}, 0)`),
              textposition: "top center",
              marker: { color, size: 8, symbol: "circle-open", line: { width: 2, color } },
              showlegend: true,
            });
          }
        }
      }
    });

    // Intersection points between first two curves if requested
    if (showIntersections && curves.length >= 2) {
      const { a: a1, b: b1, c: c1 } = curves[0];
      const { a: a2, b: b2, c: c2 } = curves[1];
      const A = a1 - a2, B = b1 - b2, C = c1 - c2;

      let ixs = [];
      if (Math.abs(A) < 1e-12) {
        if (Math.abs(B) >= 1e-12) {
          const x = -C / B;
          ixs = [{ x, y: a1 * x * x + b1 * x + c1 }];
        }
      } else {
        const disc = B * B - 4 * A * C;
        if (disc >= 0) {
          const sqrtD = Math.sqrt(disc);
          const xs = disc === 0
            ? [-B / (2 * A)]
            : [(-B + sqrtD) / (2 * A), (-B - sqrtD) / (2 * A)];
          ixs = xs.map((x) => ({ x, y: a1 * x * x + b1 * x + c1 }));
        }
      }

      const visibleIx = ixs.filter((p) => p.x >= xMin && p.x <= xMax);
      if (visibleIx.length > 0) {
        traces.push({
          type: "scatter",
          mode: "markers+text",
          name: "Intersections",
          x: visibleIx.map((p) => +p.x.toFixed(6)),
          y: visibleIx.map((p) => +p.y.toFixed(6)),
          text: visibleIx.map((p) => `(${p.x.toFixed(2)}, ${p.y.toFixed(2)})`),
          textposition: "top center",
          marker: { color: "#ffffff", size: 12, symbol: "star", line: { width: 2, color: "#facc15" } },
          showlegend: true,
        });
      }
    }

    // Add x-axis reference line
    traces.push({
      type: "scatter",
      mode: "lines",
      name: "x-axis",
      x: [xMin, xMax],
      y: [0, 0],
      line: { color: "rgba(255,255,255,0.2)", width: 1, dash: "dot" },
      showlegend: false,
    });

    const layout = {
      title: { text: "Quadratic Graph", font: { color: "#e2e8f0" } },
      paper_bgcolor: "#0f172a",
      plot_bgcolor: "#1e293b",
      font: { color: "#cbd5e1" },
      xaxis: {
        title: "x",
        gridcolor: "#334155",
        zerolinecolor: "#64748b",
        color: "#94a3b8",
        range: [xMin, xMax],
      },
      yaxis: {
        title: "y",
        gridcolor: "#334155",
        zerolinecolor: "#64748b",
        color: "#94a3b8",
      },
      legend: { bgcolor: "rgba(15,23,42,0.8)", bordercolor: "#334155", borderwidth: 1 },
      margin: { l: 50, r: 20, t: 50, b: 50 },
    };

    return JSON.stringify({
      graphData: { traces, layout },
      summary: `Generated graph for ${curves.length} curve(s) over x ∈ [${xMin}, ${xMax}]`,
    });
  },
});
