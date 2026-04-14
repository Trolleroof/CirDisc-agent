import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";

/**
 * Solves a system of two quadratic equations by finding their intersections.
 * Equation 1: y = a1x² + b1x + c1
 * Equation 2: y = a2x² + b2x + c2  (or y = mx + k for a line)
 *
 * Sets them equal: a1x² + b1x + c1 = a2x² + b2x + c2
 * => (a1-a2)x² + (b1-b2)x + (c1-c2) = 0
 */
export const solveQuadraticSystemTool = new DynamicStructuredTool({
  name: "solve_quadratic_system",
  description:
    "Find intersection points of two curves. Supports: " +
    "(1) Two parabolas: y = a1x²+b1x+c1 and y = a2x²+b2x+c2 " +
    "(2) Parabola and line: set a2=0, b2=slope, c2=y-intercept. " +
    "Returns the x and y coordinates of all intersection points and the number of intersections.",
  schema: z.object({
    a1: z.number().describe("x² coefficient of curve 1"),
    b1: z.number().describe("x coefficient of curve 1"),
    c1: z.number().describe("constant of curve 1"),
    a2: z.number().describe("x² coefficient of curve 2 (set to 0 for a line)"),
    b2: z.number().describe("x coefficient of curve 2 (slope if line)"),
    c2: z.number().describe("constant of curve 2 (y-intercept if line)"),
  }),
  func: async ({ a1, b1, c1, a2, b2, c2 }) => {
    // Reduce to: Ax² + Bx + C = 0
    const A = a1 - a2;
    const B = b1 - b2;
    const C = c1 - c2;

    let intersections = [];
    let description = "";

    if (Math.abs(A) < 1e-12) {
      // Degenerate: linear equation Bx + C = 0
      if (Math.abs(B) < 1e-12) {
        if (Math.abs(C) < 1e-12) {
          return JSON.stringify({
            result: "The two curves are identical (infinitely many intersections).",
            intersections: [],
          });
        } else {
          return JSON.stringify({
            result: "The two curves are parallel and do not intersect.",
            intersections: [],
          });
        }
      }
      const x = -C / B;
      const y = a1 * x * x + b1 * x + c1;
      intersections = [{ x: +x.toFixed(6), y: +y.toFixed(6) }];
      description = "1 intersection point (tangent or crossing at reduced linear case)";
    } else {
      const discriminant = B * B - 4 * A * C;

      if (discriminant < 0) {
        description = "No real intersections";
        intersections = [];
      } else if (Math.abs(discriminant) < 1e-10) {
        const x = -B / (2 * A);
        const y = a1 * x * x + b1 * x + c1;
        intersections = [{ x: +x.toFixed(6), y: +y.toFixed(6) }];
        description = "1 intersection point (curves are tangent to each other)";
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

    const curve1Label =
      a1 !== 0
        ? `y = ${a1}x² ${b1 >= 0 ? "+" : ""}${b1}x ${c1 >= 0 ? "+" : ""}${c1}`
        : `y = ${b1}x ${c1 >= 0 ? "+" : ""}${c1}`;

    const curve2Label =
      a2 !== 0
        ? `y = ${a2}x² ${b2 >= 0 ? "+" : ""}${b2}x ${c2 >= 0 ? "+" : ""}${c2}`
        : `y = ${b2}x ${c2 >= 0 ? "+" : ""}${c2}`;

    return JSON.stringify({
      curve1: curve1Label,
      curve2: curve2Label,
      reducedEquation: `${A}x² ${B >= 0 ? "+" : ""}${B}x ${C >= 0 ? "+" : ""}${C} = 0`,
      discriminant: A !== 0 ? +(B * B - 4 * A * C).toFixed(10) : "N/A (linear)",
      description,
      intersections,
    });
  },
});

/**
 * Solve a system of inequalities — finds where one parabola is above/below another.
 */
export const quadraticInequalityTool = new DynamicStructuredTool({
  name: "solve_quadratic_inequality",
  description:
    "Solve a quadratic inequality of the form ax² + bx + c > 0, < 0, ≥ 0, or ≤ 0. " +
    "Returns the solution as an interval or union of intervals.",
  schema: z.object({
    a: z.number().describe("Coefficient of x²"),
    b: z.number().describe("Coefficient of x"),
    c: z.number().describe("Constant term"),
    operator: z
      .enum([">", "<", ">=", "<="])
      .describe("The inequality operator"),
  }),
  func: async ({ a, b, c, operator }) => {
    if (a === 0) {
      return JSON.stringify({ error: "For a = 0 this is a linear inequality, not quadratic." });
    }

    const discriminant = b * b - 4 * a * c;
    const ineqStr = `${a}x² ${b >= 0 ? "+" : ""}${b}x ${c >= 0 ? "+" : ""}${c} ${operator} 0`;

    if (discriminant < 0) {
      // Parabola never crosses x-axis
      if (a > 0) {
        // Always positive
        const alwaysTrue = operator === ">" || operator === ">=";
        return JSON.stringify({
          inequality: ineqStr,
          discriminant: +discriminant.toFixed(10),
          solution: alwaysTrue ? "All real numbers: (-∞, +∞)" : "No solution: ∅",
          explanation: `Since discriminant < 0 and a > 0, the parabola is always above the x-axis (always positive).`,
        });
      } else {
        // Always negative
        const alwaysTrue = operator === "<" || operator === "<=";
        return JSON.stringify({
          inequality: ineqStr,
          discriminant: +discriminant.toFixed(10),
          solution: alwaysTrue ? "All real numbers: (-∞, +∞)" : "No solution: ∅",
          explanation: `Since discriminant < 0 and a < 0, the parabola is always below the x-axis (always negative).`,
        });
      }
    }

    const sqrtD = Math.sqrt(Math.max(0, discriminant));
    const x1 = (-b - sqrtD) / (2 * a); // smaller root
    const x2 = (-b + sqrtD) / (2 * a); // larger root
    const r1 = Math.min(x1, x2);
    const r2 = Math.max(x1, x2);

    let solution;
    const strict = operator === ">" || operator === "<";
    const inclusive = !strict;

    if (discriminant === 0) {
      const pt = +r1.toFixed(6);
      if (operator === ">" ) solution = `(-∞, ${pt}) ∪ (${pt}, +∞)`;
      else if (operator === "<") solution = "No solution (only equals zero at one point)";
      else if (operator === ">=") solution = "All real numbers: (-∞, +∞)";
      else solution = `{${pt}}`;
    } else if ((a > 0 && (operator === ">" || operator === ">=")) || (a < 0 && (operator === "<" || operator === "<="))) {
      // Outside the roots
      const lb = inclusive ? "]" : ")";
      const rb = inclusive ? "[" : "(";
      solution = `(-∞, ${r1.toFixed(6)}${lb === "]" ? "]" : ")"}) ∪ (${rb === "[" ? "(" : "("}${r2.toFixed(6)}, +∞)`;
      solution = `(-∞, ${r1.toFixed(6)}${inclusive ? "]" : ")"}) ∪ (${inclusive ? "[" : "("}${r2.toFixed(6)}, +∞)`;
    } else {
      // Between the roots
      solution = `${inclusive ? "[" : "("}${r1.toFixed(6)}, ${r2.toFixed(6)}${inclusive ? "]" : ")"}`;
    }

    return JSON.stringify({
      inequality: ineqStr,
      discriminant: +discriminant.toFixed(10),
      roots: { x1: +r1.toFixed(6), x2: +r2.toFixed(6) },
      solution,
      explanation: `The parabola crosses the x-axis at x = ${r1.toFixed(4)} and x = ${r2.toFixed(4)}.`,
    });
  },
});
