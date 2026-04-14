"use client";

const SUGGESTIONS = [
  "Solve x² - 5x + 6 = 0 and graph it",
  "Find intersections of y = x² and y = 2x + 3",
  "Analyze the parabola y = -2x² + 4x + 1",
  "Solve x² - 4 > 0",
  "Find quadratic through (0,1), (1,3), (2,9)",
  "Graph y = x² - 4 and y = -x² + 4 with intersections",
];

interface SuggestionChipsProps {
  onSelect: (text: string) => void;
}

export default function SuggestionChips({ onSelect }: SuggestionChipsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {SUGGESTIONS.map((s) => (
        <button
          key={s}
          onClick={() => onSelect(s)}
          className="px-3 py-1.5 rounded-full text-xs bg-slate-800 border border-slate-700 text-slate-300 hover:bg-indigo-900 hover:border-indigo-600 hover:text-indigo-200 transition-colors cursor-pointer"
        >
          {s}
        </button>
      ))}
    </div>
  );
}
