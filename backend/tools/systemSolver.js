export const solveQuadraticSystemTool = {
  name: "solve_quadratic_system",
  description:
    "Find intersection points of two curves. Supports two parabolas or a parabola and a line.",
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      a1: { type: "number", description: "x^2 coefficient of curve 1" },
      b1: { type: "number", description: "x coefficient of curve 1" },
      c1: { type: "number", description: "constant of curve 1" },
      a2: { type: "number", description: "x^2 coefficient of curve 2 (0 for a line)" },
      b2: { type: "number", description: "x coefficient of curve 2" },
      c2: { type: "number", description: "constant of curve 2" },
    },
    required: ["a1", "b1", "c1", "a2", "b2", "c2"],
  },
  async execute({ a1, b1, c1, a2, b2, c2 }) {
    const A = a1 - a2;
    const B = b1 - b2;
    const C = c1 - c2;

    let intersections = [];
    let description = "";

    if (Math.abs(A) < 1e-12) {
      if (Math.abs(B) < 1e-12) {
        if (Math.abs(C) < 1e-12) {
          return JSON.stringify({
            result: "The two curves are identical (infinitely many intersections).",
            intersections: [],
          });
        }
        return JSON.stringify({
          result: "The two curves are parallel and do not intersect.",
          intersections: [],
        });
      }

      const x = -C / B;
      const y = a1 * x * x + b1 * x + c1;
      intersections = [{ x: +x.toFixed(6), y: +y.toFixed(6) }];
      description = "1 intersection point (reduced linear case)";
    } else {
      const discriminant = B * B - 4 * A * C;

      if (discriminant < 0) {
        description = "No real intersections";
      } else if (Math.abs(discriminant) < 1e-10) {
        const x = -B / (2 * A);
        const y = a1 * x * x + b1 * x + c1;
        intersections = [{ x: +x.toFixed(6), y: +y.toFixed(6) }];
        description = "1 intersection point (curves are tangent)";
      } else {
        const sqrtD = Math.sqrt(discriminant);
        const x1 = (-B + sqrtD) / (2 * A);
        const x2 = (-B - sqrtD) / (2 * A);
        const y1 = a1 * x1 * x1 + b1 * x1 + c1;
        const y2 = a1 * x2 * x2 + b1 * x2 + c1;
        intersections = [
          { x: +x1.toFixed(6), y: +y1.toFixed(6) },
          { x: +x2.toFixed(6), y: +y2.toFixed(6) },
        ];
        description = "2 intersection points";
      }
    }

    const curve1 =
      a1 !== 0
        ? `y = ${a1}x^2 ${b1 >= 0 ? "+" : ""}${b1}x ${c1 >= 0 ? "+" : ""}${c1}`
        : `y = ${b1}x ${c1 >= 0 ? "+" : ""}${c1}`;
    const curve2 =
      a2 !== 0
        ? `y = ${a2}x^2 ${b2 >= 0 ? "+" : ""}${b2}x ${c2 >= 0 ? "+" : ""}${c2}`
        : `y = ${b2}x ${c2 >= 0 ? "+" : ""}${c2}`;

    return JSON.stringify({
      curve1,
      curve2,
      reducedEquation: `${A}x^2 ${B >= 0 ? "+" : ""}${B}x ${C >= 0 ? "+" : ""}${C} = 0`,
      discriminant: A !== 0 ? +(B * B - 4 * A * C).toFixed(10) : "N/A (linear)",
      description,
      intersections,
    });
  },
};

export const quadraticInequalityTool = {
  name: "solve_quadratic_inequality",
  description:
    "Solve a quadratic inequality of the form ax^2 + bx + c > 0, < 0, >= 0, or <= 0.",
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      a: { type: "number", description: "Coefficient of x^2" },
      b: { type: "number", description: "Coefficient of x" },
      c: { type: "number", description: "Constant term" },
      operator: {
        type: "string",
        enum: [">", "<", ">=", "<="],
        description: "The inequality operator",
      },
    },
    required: ["a", "b", "c", "operator"],
  },
  async execute({ a, b, c, operator }) {
    if (a === 0) {
      return JSON.stringify({ error: "For a = 0 this is a linear inequality, not quadratic." });
    }

    const discriminant = b * b - 4 * a * c;
    const inequality = `${a}x^2 ${b >= 0 ? "+" : ""}${b}x ${c >= 0 ? "+" : ""}${c} ${operator} 0`;

    if (discriminant < 0) {
      if (a > 0) {
        const alwaysTrue = operator === ">" || operator === ">=";
        return JSON.stringify({
          inequality,
          discriminant: +discriminant.toFixed(10),
          solution: alwaysTrue ? "All real numbers: (-∞, +∞)" : "No solution: ∅",
          explanation: "Since discriminant < 0 and a > 0, the parabola is always above the x-axis.",
        });
      }

      const alwaysTrue = operator === "<" || operator === "<=";
      return JSON.stringify({
        inequality,
        discriminant: +discriminant.toFixed(10),
        solution: alwaysTrue ? "All real numbers: (-∞, +∞)" : "No solution: ∅",
        explanation: "Since discriminant < 0 and a < 0, the parabola is always below the x-axis.",
      });
    }

    const sqrtD = Math.sqrt(Math.max(0, discriminant));
    const x1 = (-b - sqrtD) / (2 * a);
    const x2 = (-b + sqrtD) / (2 * a);
    const r1 = Math.min(x1, x2);
    const r2 = Math.max(x1, x2);

    let solution;
    const inclusive = operator === ">=" || operator === "<=";

    if (discriminant === 0) {
      const point = +r1.toFixed(6);
      if (operator === ">") {
        solution = `(-∞, ${point}) ∪ (${point}, +∞)`;
      } else if (operator === "<") {
        solution = "No solution (only equals zero at one point)";
      } else if (operator === ">=") {
        solution = "All real numbers: (-∞, +∞)";
      } else {
        solution = `{${point}}`;
      }
    } else if (
      (a > 0 && (operator === ">" || operator === ">=")) ||
      (a < 0 && (operator === "<" || operator === "<="))
    ) {
      solution = `(-∞, ${r1.toFixed(6)}${inclusive ? "]" : ")"}) ∪ (${inclusive ? "[" : "("}${r2.toFixed(6)}, +∞)`;
    } else {
      solution = `${inclusive ? "[" : "("}${r1.toFixed(6)}, ${r2.toFixed(6)}${inclusive ? "]" : ")"}`;
    }

    return JSON.stringify({
      inequality,
      discriminant: +discriminant.toFixed(10),
      roots: { x1: +r1.toFixed(6), x2: +r2.toFixed(6) },
      solution,
      explanation: `The parabola crosses the x-axis at x = ${r1.toFixed(4)} and x = ${r2.toFixed(4)}.`,
    });
  },
};
