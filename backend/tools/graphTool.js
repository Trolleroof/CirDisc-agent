export const graphQuadraticsTool = {
  name: "graph_quadratics",
  description:
    "Generate graph data for one or more quadratic curves y = ax^2 + bx + c. Always call this tool when the user wants to see a graph or plot.",
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      curves: {
        type: "array",
        description: "Array of quadratic curves to graph",
        minItems: 1,
        maxItems: 6,
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            a: { type: "number", description: "x^2 coefficient" },
            b: { type: "number", description: "x coefficient" },
            c: { type: "number", description: "constant term" },
            label: { type: ["string", "null"], description: "Legend label" },
            color: { type: ["string", "null"], description: "CSS color string" },
          },
          required: ["a", "b", "c"],
        },
      },
      xMin: { type: "number", description: "Minimum x value for the graph range", default: -10 },
      xMax: { type: "number", description: "Maximum x value for the graph range", default: 10 },
      points: {
        type: "number",
        description: "Number of sample points along x (capped at 100; default ~72 is enough for smooth curves)",
        default: 72,
      },
      showVertices: { type: "boolean", description: "Whether to highlight vertices", default: true },
      showRoots: { type: "boolean", description: "Whether to highlight real roots", default: true },
      showIntersections: { type: "boolean", description: "Whether to highlight intersections", default: false },
    },
    required: ["curves"],
  },
  async execute({
    curves,
    xMin = -10,
    xMax = 10,
    points: rawPoints = 72,
    showVertices = true,
    showRoots = true,
    showIntersections = false,
  }) {
    const points = Math.min(100, Math.max(2, Math.round(Number(rawPoints) || 72)));
    const defaultColors = ["#6366f1", "#f43f5e", "#10b981", "#f59e0b", "#06b6d4", "#8b5cf6"];
    const step = (xMax - xMin) / (points - 1);
    const traces = [];

    curves.forEach((curve, index) => {
      const { a, b, c } = curve;
      const label = curve.label ?? `y = ${a}x^2 ${b >= 0 ? "+" : ""}${b}x ${c >= 0 ? "+" : ""}${c}`;
      const color = curve.color ?? defaultColors[index % defaultColors.length];
      const xs = Array.from({ length: points }, (_, pointIndex) => +(xMin + pointIndex * step).toFixed(4));
      const ys = xs.map((x) => +(a * x * x + b * x + c).toFixed(4));

      traces.push({
        type: "scatter",
        mode: "lines",
        name: label,
        x: xs,
        y: ys,
        line: { color, width: 2.5 },
      });

      if (showVertices && a !== 0) {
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

      if (showRoots && a !== 0) {
        const discriminant = b * b - 4 * a * c;
        if (discriminant >= 0) {
          const sqrtD = Math.sqrt(discriminant);
          const roots =
            discriminant === 0
              ? [-b / (2 * a)]
              : [(-b + sqrtD) / (2 * a), (-b - sqrtD) / (2 * a)];
          const visibleRoots = roots.filter((x) => x >= xMin && x <= xMax);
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

    if (showIntersections && curves.length >= 2) {
      const { a: a1, b: b1, c: c1 } = curves[0];
      const { a: a2, b: b2, c: c2 } = curves[1];
      const A = a1 - a2;
      const B = b1 - b2;
      const C = c1 - c2;

      let intersections = [];
      if (Math.abs(A) < 1e-12) {
        if (Math.abs(B) >= 1e-12) {
          const x = -C / B;
          intersections = [{ x, y: a1 * x * x + b1 * x + c1 }];
        }
      } else {
        const discriminant = B * B - 4 * A * C;
        if (discriminant >= 0) {
          const sqrtD = Math.sqrt(discriminant);
          const xs =
            discriminant === 0
              ? [-B / (2 * A)]
              : [(-B + sqrtD) / (2 * A), (-B - sqrtD) / (2 * A)];
          intersections = xs.map((x) => ({ x, y: a1 * x * x + b1 * x + c1 }));
        }
      }

      const visibleIntersections = intersections.filter((point) => point.x >= xMin && point.x <= xMax);
      if (visibleIntersections.length > 0) {
        traces.push({
          type: "scatter",
          mode: "markers+text",
          name: "Intersections",
          x: visibleIntersections.map((point) => +point.x.toFixed(6)),
          y: visibleIntersections.map((point) => +point.y.toFixed(6)),
          text: visibleIntersections.map((point) => `(${point.x.toFixed(2)}, ${point.y.toFixed(2)})`),
          textposition: "top center",
          marker: { color: "#ffffff", size: 12, symbol: "star", line: { width: 2, color: "#facc15" } },
          showlegend: true,
        });
      }
    }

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
      summary: `Generated graph for ${curves.length} curve(s), x ∈ [${xMin}, ${xMax}], ${points} points/curve`,
    });
  },
};
