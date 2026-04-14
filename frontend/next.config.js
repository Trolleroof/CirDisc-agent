const path = require("path");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_BACKEND_URL: process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3001",
  },
  webpack: (config) => {
    // react-plotly.js expects `plotly.js/dist/plotly`; we ship the smaller plotly.js-dist-min bundle
    config.resolve.alias["plotly.js/dist/plotly"] = path.resolve(
      __dirname,
      "node_modules/plotly.js-dist-min/plotly.min.js"
    );
    return config;
  },
};

module.exports = nextConfig;
