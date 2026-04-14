import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "QuadBot — Quadratic Equation Agent",
  description: "AI-powered quadratic equation solver and grapher using NVIDIA NIM Kimi + LangSmith",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css"
          crossOrigin="anonymous"
        />
      </head>
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
