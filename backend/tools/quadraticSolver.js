/**
 * Solves ax^2 + bx + c = 0 using the quadratic formula.
 * Returns real and complex roots, discriminant, vertex, axis of symmetry, intercepts.
 */
export const solveQuadraticTool = {
  name: "solve_quadratic",
  description:
    "Solve a quadratic equation of the form ax^2 + bx + c = 0. Returns the discriminant, roots, vertex, axis of symmetry, y-intercept, and direction of opening.",
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      a: { type: "number", description: "Coefficient of x^2 (must not be 0)" },
      b: { type: "number", description: "Coefficient of x" },
      c: { type: "number", description: "Constant term" },
    },
    required: ["a", "b", "c"],
  },
  async execute({ a, b, c }) {
    if (a === 0) {
      return JSON.stringify({ error: "Coefficient 'a' cannot be 0 for a quadratic equation. Use a linear solver instead." });
    }

    const discriminant = b * b - 4 * a * c;
    const vertexX = -b / (2 * a);
    const vertexY = c - (b * b) / (4 * a);
    const axisOfSymmetry = vertexX;
    const yIntercept = c;
    const direction = a > 0 ? "upward (minimum at vertex)" : "downward (maximum at vertex)";

    let roots;
    let rootType;

    if (discriminant > 0) {
      rootType = "two distinct real roots";
      const sqrtD = Math.sqrt(discriminant);
      roots = [
        { real: (-b + sqrtD) / (2 * a), imaginary: 0 },
        { real: (-b - sqrtD) / (2 * a), imaginary: 0 },
      ];
    } else if (discriminant === 0) {
      rootType = "one repeated real root (double root)";
      roots = [{ real: -b / (2 * a), imaginary: 0 }];
    } else {
      rootType = "two complex conjugate roots (no real roots)";
      const realPart = -b / (2 * a);
      const imagPart = Math.sqrt(-discriminant) / (2 * a);
      roots = [
        { real: realPart, imaginary: imagPart },
        { real: realPart, imaginary: -imagPart },
      ];
    }

    const formatRoot = (root) =>
      root.imaginary === 0
        ? `x = ${root.real.toFixed(6)}`
        : `x = ${root.real.toFixed(6)} ${root.imaginary >= 0 ? "+" : "-"} ${Math.abs(root.imaginary).toFixed(6)}i`;

    return JSON.stringify({
      equation: `${a}x^2 ${b >= 0 ? "+" : ""}${b}x ${c >= 0 ? "+" : ""}${c} = 0`,
      discriminant: +discriminant.toFixed(10),
      rootType,
      roots: roots.map(formatRoot),
      rootValues: roots,
      vertex: { x: +vertexX.toFixed(6), y: +vertexY.toFixed(6) },
      axisOfSymmetry: `x = ${axisOfSymmetry.toFixed(6)}`,
      yIntercept: `(0, ${yIntercept})`,
      direction,
      factoredForm:
        discriminant >= 0
          ? `${a}(x - ${roots[0].real.toFixed(4)})(x - ${(roots[1] ?? roots[0]).real.toFixed(4)})`
          : "Cannot be factored over the reals",
    });
  },
};

export const analyzeParabolaTool = {
  name: "analyze_parabola",
  description:
    "Fully analyze a parabola y = ax^2 + bx + c. Returns vertex, axis of symmetry, focus, directrix, x-intercepts, y-intercept, domain, range, and end behavior.",
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      a: { type: "number", description: "Coefficient of x^2" },
      b: { type: "number", description: "Coefficient of x" },
      c: { type: "number", description: "Constant term" },
    },
    required: ["a", "b", "c"],
  },
  async execute({ a, b, c }) {
    if (a === 0) {
      return JSON.stringify({ error: "Coefficient 'a' cannot be 0. This is a linear function, not a parabola." });
    }

    const h = -b / (2 * a);
    const k = c - (b * b) / (4 * a);
    const discriminant = b * b - 4 * a * c;
    const p = 1 / (4 * a);

    const xIntercepts =
      discriminant >= 0
        ? [
            { x: +(((-b + Math.sqrt(discriminant)) / (2 * a)).toFixed(6)), y: 0 },
            { x: +(((-b - Math.sqrt(discriminant)) / (2 * a)).toFixed(6)), y: 0 },
          ]
        : "None (parabola does not cross x-axis)";

    const range = a > 0 ? `[${k.toFixed(4)}, +∞)` : `(-∞, ${k.toFixed(4)}]`;
    const endBehavior = a > 0 ? "As x -> ±∞, y -> +∞" : "As x -> ±∞, y -> -∞";

    return JSON.stringify({
      equation: `y = ${a}x^2 ${b >= 0 ? "+" : ""}${b}x ${c >= 0 ? "+" : ""}${c}`,
      vertex: { x: +h.toFixed(6), y: +k.toFixed(6) },
      axisOfSymmetry: `x = ${h.toFixed(6)}`,
      focus: { x: +h.toFixed(6), y: +(k + p).toFixed(6) },
      directrix: `y = ${(k - p).toFixed(6)}`,
      opensDirection: a > 0 ? "upward" : "downward",
      xIntercepts,
      yIntercept: { x: 0, y: c },
      domain: "(-∞, +∞)",
      range,
      endBehavior,
      discriminant: +discriminant.toFixed(10),
      vertexForm: `y = ${a}(x ${h >= 0 ? "-" : "+"}${Math.abs(h).toFixed(4)})^2 ${k >= 0 ? "+" : ""}${k.toFixed(4)}`,
    });
  },
};

export const findQuadraticFromPointsTool = {
  name: "find_quadratic_from_points",
  description:
    "Find the quadratic equation y = ax^2 + bx + c that passes through exactly three given points.",
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      x1: { type: "number" },
      y1: { type: "number" },
      x2: { type: "number" },
      y2: { type: "number" },
      x3: { type: "number" },
      y3: { type: "number" },
    },
    required: ["x1", "y1", "x2", "y2", "x3", "y3"],
  },
  async execute({ x1, y1, x2, y2, x3, y3 }) {
    const matrix = [
      [x1 * x1, x1, 1, y1],
      [x2 * x2, x2, 1, y2],
      [x3 * x3, x3, 1, y3],
    ];

    for (let col = 0; col < 3; col += 1) {
      let maxRow = col;
      for (let row = col + 1; row < 3; row += 1) {
        if (Math.abs(matrix[row][col]) > Math.abs(matrix[maxRow][col])) {
          maxRow = row;
        }
      }

      [matrix[col], matrix[maxRow]] = [matrix[maxRow], matrix[col]];

      if (Math.abs(matrix[col][col]) < 1e-10) {
        return JSON.stringify({ error: "The three points are collinear or have duplicate x-values; no unique quadratic exists." });
      }

      for (let row = col + 1; row < 3; row += 1) {
        const factor = matrix[row][col] / matrix[col][col];
        for (let index = col; index <= 3; index += 1) {
          matrix[row][index] -= factor * matrix[col][index];
        }
      }
    }

    const coeffs = [0, 0, 0];
    for (let row = 2; row >= 0; row -= 1) {
      coeffs[row] = matrix[row][3];
      for (let col = row + 1; col < 3; col += 1) {
        coeffs[row] -= matrix[row][col] * coeffs[col];
      }
      coeffs[row] /= matrix[row][row];
    }

    const [a, b, c] = coeffs.map((value) => +value.toFixed(8));

    return JSON.stringify({
      points: [{ x: x1, y: y1 }, { x: x2, y: y2 }, { x: x3, y: y3 }],
      a,
      b,
      c,
      equation: `y = ${a}x^2 ${b >= 0 ? "+" : ""}${b}x ${c >= 0 ? "+" : ""}${c}`,
      vertexForm: (() => {
        const h = -b / (2 * a);
        const k = c - (b * b) / (4 * a);
        return `y = ${a}(x ${h >= 0 ? "-" : "+"}${Math.abs(h).toFixed(4)})^2 ${k >= 0 ? "+" : ""}${k.toFixed(4)}`;
      })(),
    });
  },
};
