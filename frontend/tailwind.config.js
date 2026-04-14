/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      typography: {
        invert: {
          css: {
            "--tw-prose-body": "#cbd5e1",
            "--tw-prose-headings": "#f1f5f9",
            "--tw-prose-code": "#a5b4fc",
            "--tw-prose-pre-bg": "#0f172a",
          },
        },
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
};
